"use client";
import { useCallback, useEffect, useState } from "react";
import { useFormStatus } from "react-dom";
import { addExistingUser, changeRole, inviteUser, manageAccount, manageInvite } from "@/app/settings/actions";
import { IconChevronDown, IconClose, IconMail, IconPlus, IconTrash, IconUserPlus } from "./Icons";

/** Admin or Member dropdown. Saves as soon as it changes. */
export function RoleSelect({ csrf, email, admin, disabled }: { csrf: string; email: string; admin: boolean; disabled?: boolean }) {
  return (
    <form action={changeRole} className="relative w-full">
      <input type="hidden" name="csrf" value={csrf} />
      <input type="hidden" name="email" value={email} />
      <label htmlFor={`role-${email}`} className="sr-only">Role for {email}</label>
      <select id={`role-${email}`} name="role" defaultValue={admin ? "admin" : "member"} disabled={disabled} onChange={(e) => e.currentTarget.form?.requestSubmit()}
        className="w-full cursor-pointer appearance-none bg-transparent py-3 pr-8 text-[1rem]">
        <option value="admin">Admin</option>
        <option value="member">Member</option>
      </select>
      <IconChevronDown className="pointer-events-none absolute right-0 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-brand" />
    </form>
  );
}

/** Trash icon that asks before removing someone. */
export function RemoveMember({ csrf, email, self }: { csrf: string; email: string; self?: boolean }) {
  return (
    <form action={manageAccount} onSubmit={(e) => { if (!window.confirm(self ? "Remove yourself? You will be signed out and lose access." : `Remove ${email}? They will be signed out and lose access.`)) e.preventDefault(); }}>
      <input type="hidden" name="csrf" value={csrf} />
      <input type="hidden" name="email" value={email} />
      <button name="do" value="remove" aria-label={`Remove ${email}`} title="Remove" className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-brand hover:bg-cream hover:text-danger"><IconTrash /></button>
    </form>
  );
}

/** Revoke or resend a pending invite. */
export function InviteActions({ csrf, email }: { csrf: string; email: string }) {
  return (
    <form action={manageInvite} className="flex gap-2">
      <input type="hidden" name="csrf" value={csrf} />
      <input type="hidden" name="email" value={email} />
      <button name="do" value="resend" className="rounded-lg px-2 py-1 text-[1rem] font-medium text-wine hover:bg-cream">Resend</button>
      <button name="do" value="revoke" className="rounded-lg px-2 py-1 text-[1rem] font-medium hover:bg-cream">Cancel</button>
    </form>
  );
}

const ROLE_NOTE = {
  member: ["Member:", "see and edit every prospect, reminders and the DNC list."],
  admin: ["Admin:", "everything a Member can do, plus manage users and notification settings."],
} as const;

/** Centered dialog: closes on Escape, on the X, on Cancel and on a click outside. */
function Modal({ title, text, onClose, children }: { title: string; text: string; onClose: () => void; children: React.ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-labelledby="modal-title" className="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-xl">
        <div className="flex items-start gap-4 border-b border-line p-5 md:p-6">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-line"><IconUserPlus /></span>
          <div className="min-w-0 flex-1">
            <h2 id="modal-title" className="text-[1.25rem] font-semibold leading-tight">{title}</h2>
            <p className="type-body mt-1 text-slate-brand">{text}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-brand hover:bg-cream"><IconClose /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

function RoleField({ id }: { id: string }) {
  const [role, setRole] = useState<"member" | "admin">("member");
  return (
    <div className="field">
      <label htmlFor={id} className="text-[0.9375rem] font-medium">Role</label>
      <div className="relative">
        <select id={id} name="role" value={role} onChange={(e) => setRole(e.target.value as "member" | "admin")} className="input w-full appearance-none !pr-10">
          <option value="member">Member</option>
          <option value="admin">Admin</option>
        </select>
        <IconChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-brand" />
      </div>
      <p className="type-body mt-2"><strong>{ROLE_NOTE[role][0]}</strong> <span className="text-slate-brand">{ROLE_NOTE[role][1]}</span></p>
    </div>
  );
}

function Footer({ onClose, label, disabled }: { onClose: () => void; label: string; disabled: boolean }) {
  const { pending } = useFormStatus();
  return (
    <div className="flex justify-end gap-3 bg-cream/60 px-5 py-4 md:px-6">
      <button type="button" onClick={onClose} className="btn btn-secondary">Cancel</button>
      <button type="submit" disabled={disabled || pending} className="btn btn-primary">{pending ? "Working..." : label}</button>
    </div>
  );
}

function AddNew({ csrf, onClose }: { csrf: string; onClose: () => void }) {
  const [email, setEmail] = useState("");
  const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  return (
    <Modal title="Add new user" text="Grant a new user access to your workspace. We email them an invitation, and they choose their own password." onClose={onClose}>
      <form action={inviteUser}>
        <div className="flex flex-col gap-5 p-5 md:p-6">
          <input type="hidden" name="csrf" value={csrf} />
          <div className="field">
            <label htmlFor="new-email" className="text-[0.9375rem] font-medium">User email</label>
            <div className="relative">
              <IconMail className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-brand" />
              <input id="new-email" name="email" type="email" required autoFocus autoComplete="off" placeholder="user@domain.com" value={email} onChange={(e) => setEmail(e.target.value)} className="input w-full !pl-11" />
            </div>
          </div>
          <RoleField id="new-role" />
        </div>
        <Footer onClose={onClose} label="Invite to workspace" disabled={!valid} />
      </form>
    </Modal>
  );
}

function AddExisting({ csrf, people, onClose }: { csrf: string; people: string[]; onClose: () => void }) {
  const [who, setWho] = useState("");
  return (
    <Modal title="Add existing user" text="People who already asked for an account, and are waiting for you to let them in." onClose={onClose}>
      <form action={addExistingUser}>
        <div className="flex flex-col gap-5 p-5 md:p-6">
          <input type="hidden" name="csrf" value={csrf} />
          <div className="field">
            <label htmlFor="existing-user" className="text-[0.9375rem] font-medium">Select user</label>
            <div className="relative">
              <select id="existing-user" name="email" value={who} onChange={(e) => setWho(e.target.value)} disabled={people.length === 0} className="input w-full appearance-none !pr-10 disabled:bg-cream disabled:text-slate-brand">
                {people.length === 0 ? <option value="">No users to add</option> : <><option value="">Choose a person</option>{people.map((e) => <option key={e} value={e}>{e}</option>)}</>}
              </select>
              <IconChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-brand" />
            </div>
            <p className="type-body mt-2 text-slate-brand">
              {people.length === 0 ? <>Everyone who asked for an account is already here. To bring in someone new, use <strong className="text-ink">Add new user</strong> and we email them an invitation.</> : "They can log in as soon as you add them."}
            </p>
          </div>
          <RoleField id="existing-role" />
        </div>
        <Footer onClose={onClose} label="Add user to workspace" disabled={!who} />
      </form>
    </Modal>
  );
}

/** The two buttons at the top right, and the dialogs they open. */
export function MemberToolbar({ csrf, pendingEmails }: { csrf: string; pendingEmails: string[] }) {
  const [open, setOpen] = useState<"existing" | "new" | null>(null);
  const close = useCallback(() => setOpen(null), []);
  return (
    <>
      <div className="flex flex-wrap gap-[0.7rem]">
        <button type="button" onClick={() => setOpen("existing")} className="btn btn-secondary !px-[1rem] !font-medium"><IconPlus /> Add existing users</button>
        <button type="button" onClick={() => setOpen("new")} className="btn btn-primary !px-[1rem] !font-semibold"><IconUserPlus /> Add new user</button>
      </div>
      {open === "new" && <AddNew csrf={csrf} onClose={close} />}
      {open === "existing" && <AddExisting csrf={csrf} people={pendingEmails} onClose={close} />}
    </>
  );
}
