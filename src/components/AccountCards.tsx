import { changeMyPassword, manageAccount } from "@/app/settings/actions";
import { MIN_PASSWORD, listAccounts } from "@/server/auth/accounts";
import { getBundle } from "@/server/db/client";
import { listInvites } from "@/server/invites";
import { IconMail, IconUser } from "./Icons";
import { InviteActions, MemberToolbar, RemoveMember, RoleSelect } from "./MemberControls";
import { PasswordFields } from "./PasswordFields";

type Session = { email: string; admin: boolean; csrf: string };

const MESSAGES: Record<string, { ok: boolean; text: string }> = {
  changed: { ok: true, text: "Password changed." },
  saved: { ok: true, text: "Saved." },
  wrong: { ok: false, text: "Your current password is not correct." },
  short: { ok: false, text: `Use a password of at least ${MIN_PASSWORD} characters.` },
  invited: { ok: true, text: "Invite sent. They choose their own password when they accept." },
  exists: { ok: false, text: "That email already has an account." },
  bademail: { ok: false, text: "Enter a valid email address." },
  lastadmin: { ok: false, text: "There must be at least one admin. Make someone else an admin first." },
  mailok: { ok: true, text: "Zoho mail connected. Invites will be sent from this mailbox." },
  maildone: { ok: true, text: "Mailbox disconnected." },
  mailbad: { ok: false, text: "Enter your Zoho email address and the app password." },
  urlbad: { ok: false, text: "The invite link address must start with http:// or https://." },
  mismatch: { ok: false, text: "The new passwords do not match." },
};

export function Notice({ status, link, detail }: { status?: string; link?: string; detail?: string }) {
  if (status === "nomail" && link) {
    return (
      <div role="status" className="type-body mb-4 rounded-xl bg-warning-bg p-3 text-warning">
        <p>The invite was made, but no email could be sent (connect your Zoho mail under Settings, then Email). Send this link to them yourself. It works once and expires in 7 days:</p>
        <p className="mt-2 break-all rounded-lg bg-white p-3 font-mono text-sm text-ink">{link}</p>
      </div>
    );
  }
  let m = status ? MESSAGES[status] : undefined;
  if (status === "mailfail") m = { ok: false, text: detail || "Could not connect." };
  if (status === "mailtest") m = { ok: true, text: `Test email sent to ${detail ?? "you"}. Check that inbox.` };
  if (!m) return null;
  return <p role="status" className={`type-body mb-4 rounded-xl p-3 ${m.ok ? "bg-success-bg text-success" : "bg-danger-bg text-danger"}`}>{m.text}</p>;
}

const nameOf = (email: string) => {
  const n = email.split("@")[0] ?? email;
  return n.charAt(0).toUpperCase() + n.slice(1);
};

/** Workspace members: name, email, role dropdown and remove, with pending requests below. */
export async function UsersRoles({ session }: { session: Session }) {
  const accounts = await listAccounts(getBundle().db);
  const members = accounts.filter((a) => a.status === "active");
  const pending = accounts.filter((a) => a.status === "pending");
  const invites = await listInvites(getBundle().db);
  const th = "h-[2.875rem] px-[1.25rem] text-left text-[0.9375rem] font-medium leading-none text-slate-brand";
  return (
    <div className="flex flex-col gap-[1.3rem]">
      <section aria-label="Workspace members">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-[1.5rem] font-semibold leading-tight">Workspace members</h2>
            <p className="mt-[0.3rem] text-[1rem] leading-6 text-slate-brand">Manage your existing team and change roles/permissions.</p>
          </div>
          {session.admin && <MemberToolbar csrf={session.csrf} pendingEmails={pending.map((p) => p.email)} />}
        </div>
        <div className="card mt-[1.25rem] overflow-x-auto">
          <table className="w-full min-w-[40rem] table-fixed border-collapse">
            <caption className="sr-only">Workspace members</caption>
            <thead className="border-b border-line">
              <tr>
                <th scope="col" className={`${th} w-[32%]`}>Name</th>
                <th scope="col" className={`${th} w-[32%] border-l border-line`}>Email</th>
                <th scope="col" className={`${th} border-l border-line`}>Role</th>
                <th scope="col" className={`${th} w-[6%] border-l border-line`}><span className="sr-only">Remove</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {members.map((a) => {
                const me = a.email === session.email;
                return (
                  <tr key={a.email} className="h-[3.9375rem]">
                    <td className="px-[1.25rem]">
                      <span className="flex items-center gap-[0.875rem]">
                        <span className="flex h-[2.125rem] w-[2.125rem] shrink-0 items-center justify-center rounded-lg border border-line text-ink"><IconUser className="h-[1.1rem] w-[1.1rem]" /></span>
                        <span className="text-[1rem] font-semibold">{nameOf(a.email)}{me && <span className="font-normal text-slate-brand"> (you)</span>}</span>
                      </span>
                    </td>
                    <td className="break-all border-l border-line px-[1.25rem] text-[1rem] text-slate-brand">{a.email}</td>
                    <td className="border-l border-line px-[1.25rem]">
                      {session.admin ? <RoleSelect csrf={session.csrf} email={a.email} admin={a.admin} /> : <span className="text-[1rem]">{a.admin ? "Admin" : "Member"}</span>}
                    </td>
                    <td className="border-l border-line px-2">{session.admin && <RemoveMember csrf={session.csrf} email={a.email} self={me} />}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section id="pending" aria-label="Pending invitations" className="card scroll-mt-6 overflow-hidden">
        <h2 className="flex h-[3rem] items-center border-b border-line px-[1.25rem] text-[1rem] font-semibold">Pending invitations</h2>
        {pending.length === 0 && invites.length === 0 ? (
          <p className="flex h-[3.9375rem] items-center px-[1.25rem] text-[1rem] text-slate-brand">No pending invitations.</p>
        ) : (
          <ul className="divide-y divide-line">
            {invites.map((i) => (
              <li key={i.id} className="flex min-h-[3.9375rem] flex-wrap items-center gap-x-[0.95rem] gap-y-2 px-[1.25rem] py-2">
                <IconMail className="h-[1.1rem] w-[1.1rem] shrink-0 text-slate-brand" />
                <span className="min-w-0 flex-1 break-all text-[1rem]">{i.email}</span>
                <span className="text-[1rem] text-slate-brand">{i.admin ? "Admin" : "Member"}</span>
                <span className="text-[1rem] text-slate-brand">expires {new Date(i.expiresAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: process.env.APP_TIMEZONE ?? "America/Toronto" })}</span>
                {session.admin && <InviteActions csrf={session.csrf} email={i.email} />}
              </li>
            ))}
            {pending.map((a) => (
              <li key={a.email} className="flex min-h-[3.9375rem] flex-wrap items-center gap-x-[0.95rem] gap-y-2 px-[1.25rem] py-2">
                <IconMail className="h-[1.1rem] w-[1.1rem] shrink-0 text-slate-brand" />
                <span className="min-w-0 flex-1 break-all text-[1rem]">{a.email}</span>
                <span className="text-[1rem] text-slate-brand">asked for an account</span>
                {session.admin && (
                  <form action={manageAccount} className="flex gap-2">
                    <input type="hidden" name="csrf" value={session.csrf} />
                    <input type="hidden" name="email" value={a.email} />
                    <button name="do" value="approve" className="rounded-lg px-2 py-1 text-[1rem] font-medium text-wine hover:bg-cream">Approve</button>
                    <button name="do" value="remove" className="rounded-lg px-2 py-1 text-[1rem] font-medium hover:bg-cream">Decline</button>
                  </form>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <p className="flex flex-wrap gap-x-[5.5rem] gap-y-2 text-[0.9375rem] text-slate-brand">
        <span><strong className="text-ink">Member:</strong> see and edit every prospect, reminders and the DNC list</span>
        <span><strong className="text-ink">Admin:</strong> everything, including users and email settings</span>
      </p>
    </div>
  );
}

/** Change your own password. */
export function MyAccount({ session, status }: { session: Session; status?: string }) {
  return (
    <section aria-label="My account" className="max-w-xl">
      <h2 className="type-h4">Change password</h2>
      <p className="type-body mt-1 text-slate-brand">Choose a new password for your own login. Other devices you are signed in on will be signed out.</p>
      <p className="type-caption mt-1 break-all text-slate-brand">Signed in as {session.email}</p>
      <div className="card mt-4 p-4 md:p-6">
        <Notice status={status} />
        <form action={changeMyPassword} className="flex flex-col gap-4">
          <input type="hidden" name="csrf" value={session.csrf} />
          <PasswordFields minLength={MIN_PASSWORD} />
        </form>
        <p className="type-caption mt-4 text-slate-brand">Forgot your current password? Log out and use &quot;Forgot password?&quot; on the login page.</p>
      </div>
    </section>
  );
}
