import Link from "next/link";
import { and, count, desc, eq, inArray, isNull } from "drizzle-orm";
import { MyAccount, Notice, UsersRoles } from "@/components/AccountCards";
import { NotifyToggle } from "@/components/NotifyToggle";
import { DncTable } from "@/components/DncTable";
import { fmtDate } from "@/lib/format";
import { PasswordInput } from "@/components/PasswordInput";
import { SubmitButton } from "@/components/SubmitButton";
import { ZOHO_REGIONS, getMailConfig } from "@/server/mailer";
import { getNotifyPrefs } from "@/server/notifications";
import { connectMail, disconnectMail, addToDnc, removeFromDnc, saveNotifications, testMail } from "./actions";
import { Shell } from "@/components/Shell";
import { IconSettings } from "@/components/Icons";
import { requireSession } from "@/server/auth/auth";
import { getBundle } from "@/server/db/client";
import { lastCaptureAt } from "@/server/ingest/ingestEvent";
import { companies, conversations, jobs, messages, prospects } from "@/server/db/schema";

export const dynamic = "force-dynamic";

async function ollamaStatus() {
  const url = process.env.OLLAMA_URL ?? "http://localhost:11434";
  const model = process.env.OLLAMA_MODEL ?? "qwen2.5:7b-instruct";
  try {
    const r = await fetch(`${url}/api/tags`, { signal: AbortSignal.timeout(1500), cache: "no-store" });
    const j = (await r.json()) as { models?: { name: string }[] };
    const has = (j.models ?? []).some((m) => m.name === model || m.name.startsWith(model + ":"));
    return { reachable: true, has, model };
  } catch {
    return { reachable: false, has: false, model };
  }
}

function Card({ title, badge, className = "", children }: { title: string; badge?: React.ReactNode; className?: string; children: React.ReactNode }) {
  return (
    <section aria-label={title} className={`card min-w-0 p-4 md:p-6 ${className}`}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="type-h4">{title}</h2>
        {badge}
      </div>
      {children}
    </section>
  );
}

const Row = ({ k, v }: { k: string; v: React.ReactNode }) => (
  <div className="grid grid-cols-1 gap-1 py-3 sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-4">
    <dt className="type-caption font-semibold text-slate-brand">{k}</dt>
    <dd className="type-body min-w-0 break-words">{v}</dd>
  </div>
);

const Badge = ({ ok, children }: { ok: boolean; children: React.ReactNode }) => (
  <span className={`inline-flex items-center rounded-full px-3 py-1 text-sm font-medium ${ok ? "bg-success-bg text-success" : "bg-warning-bg text-warning"}`}>{children}</span>
);

const TABS = [
  { key: "users", label: "Users & Roles" },
  { key: "dnc", label: "DNC list" },
  { key: "notifications", label: "Notifications" },
  { key: "account", label: "My account" },
  { key: "api", label: "API" },
  { key: "email", label: "Email" },
] as const;

async function Dnc({ csrf }: { csrf: string }) {
  const db = getBundle().db;
  const rows = await db
    .select({ p: prospects, company: companies.name })
    .from(prospects)
    .leftJoin(companies, eq(prospects.companyId, companies.id))
    .where(and(eq(prospects.doNotContact, true), isNull(prospects.archivedAt)))
    .orderBy(desc(prospects.lastActivityAt));
  // Where each person was captured: LinkedIn inbox or Sales Navigator.
  const inboxes = rows.length
    ? await db.select({ prospectId: conversations.prospectId, inbox: conversations.inbox }).from(conversations).where(inArray(conversations.prospectId, rows.map((r) => r.p.id)))
    : [];
  const sourceOf = (id: number) => {
    const mine = inboxes.filter((c) => c.prospectId === id).map((c) => c.inbox);
    if (mine.includes("sales_navigator")) return "Sales Navigator";
    if (mine.includes("classic")) return "LinkedIn";
    return "Manual";
  };
  const people = await db
    .select({ id: prospects.id, name: prospects.fullName, company: companies.name })
    .from(prospects)
    .leftJoin(companies, eq(prospects.companyId, companies.id))
    .where(and(eq(prospects.doNotContact, false), isNull(prospects.archivedAt)))
    .orderBy(prospects.fullName)
    .limit(1000);
  return (
    <DncTable
      csrf={csrf}
      removeAction={removeFromDnc}
      addAction={addToDnc}
      candidates={people.map((x) => ({ id: x.id, label: x.company ? `${x.name} - ${x.company}` : x.name }))}
      rows={rows.map(({ p, company }) => ({ id: p.id, name: p.fullName, company: company ?? "-", added: fmtDate(p.lastInboundAt ?? p.lastActivityAt ?? p.createdAt), source: sourceOf(p.id) }))}
    />
  );
}

async function Notifications({ admin, csrf, status }: { admin: boolean; csrf: string; status?: string }) {
  const prefs = await getNotifyPrefs(getBundle().db);
  return (
    <section aria-label="Notifications" className="flex flex-col gap-[1.3rem]">
      <div>
        <h2 className="text-[1.5rem] font-semibold leading-tight">Notifications</h2>
        <p className="mt-1 text-[1rem] text-slate-brand">Get alerted when things need your attention.{!admin && " Only admins can change these."}</p>
      </div>
      <form action={saveNotifications} className="card divide-y divide-line overflow-hidden">
        <Notice status={status} />
        <input type="hidden" name="csrf" value={csrf} />
        <NotifyToggle name="newReplies" label="New reply in LinkedIn" note="Shows a banner at the top of every page when someone replies." on={prefs.newReplies} disabled={!admin} />
      </form>
    </section>
  );
}

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ tab?: string; account?: string; link?: string; detail?: string }> }) {
  const session = await requireSession();
  const { tab: t, account, link, detail } = await searchParams;
  const tab = TABS.some((x) => x.key === t) ? t! : "users";
  const tabCls = (on: boolean) =>
    `inline-flex shrink-0 items-center border-b-2 px-[0.25rem] pb-[0.625rem] text-[0.875rem] font-medium ${on ? "border-wine text-[#571e2c]" : "border-transparent text-[#636b7d] hover:text-black"}`;

  return (
    <Shell>
      <header className="mb-[0.6rem] flex items-center gap-[0.75rem]">
        <span className="flex h-[2.375rem] w-[2.375rem] items-center justify-center rounded-[0.6rem] bg-wine/10 text-wine"><IconSettings /></span>
        <h1 className="text-[1.5rem] font-semibold leading-tight">Settings</h1>
      </header>
      <nav aria-label="Settings sections" className="-mx-4 mb-[2rem] flex gap-[1.9rem] overflow-x-auto border-b border-line px-4 pt-[0.5rem] md:mx-0 md:px-0">
        {TABS.map((x) => (
          <Link key={x.key} href={`/settings?tab=${x.key}`} aria-current={tab === x.key ? "page" : undefined} className={tabCls(tab === x.key)}>{x.label}</Link>
        ))}
      </nav>
      {tab === "users" && <><Notice status={account} link={link} /><UsersRoles session={session} /></>}
      {tab === "dnc" && <Dnc csrf={session.csrf} />}
      {tab === "notifications" && <Notifications admin={session.admin} csrf={session.csrf} status={account} />}
      {tab === "account" && <MyAccount session={session} status={account} />}
      {tab === "api" && <Api />}
      {tab === "email" && <EmailTab session={session} status={account} detail={detail} />}
    </Shell>
  );
}

/** Log in the Zoho mailbox that sends invites. */
async function EmailTab({ session, status, detail }: { session: { admin: boolean; csrf: string }; status?: string; detail?: string }) {
  const cfg = await getMailConfig(getBundle().db);
  const region = ZOHO_REGIONS.find((r) => r.key === cfg?.region);
  return (
    <section aria-label="Email" className="max-w-xl">
      <div className="flex items-center justify-between gap-3">
        <h2 className="type-h4">Zoho mail</h2>
        <Badge ok={!!cfg}>{cfg ? "Connected" : "Not connected"}</Badge>
      </div>
      <p className="type-body-lg mt-1 text-slate-brand">Log in the mailbox that sends invites. People get an email with a link, and choose their own password.</p>
      <div className="card mt-4 flex flex-col gap-5 p-4 md:p-6">
        <Notice status={status} detail={detail} />
        {cfg && (
          <dl className="divide-y divide-line">
            <Row k="Sends from" v={<span className="font-mono text-sm">{cfg.from}</span>} />
            <Row k="Zoho server" v={`${cfg.host}${region ? ` (${region.label})` : ""}`} />
            <Row k="Invite link" v={<span className="font-mono text-sm break-all">{cfg.appUrl || "the address you open this page from"}</span>} />
            <Row k="Saved in" v={cfg.source === "page" ? "This page (password stored encrypted)" : "The .env.local file"} />
          </dl>
        )}
        {cfg && session.admin && (
          <div className="flex flex-wrap gap-2">
            <form action={testMail}><input type="hidden" name="csrf" value={session.csrf} /><SubmitButton pendingLabel="Sending..." className="btn btn-secondary btn-sm">Send test email to me</SubmitButton></form>
            {cfg.source === "page" && <form action={disconnectMail}><input type="hidden" name="csrf" value={session.csrf} /><button type="submit" className="btn btn-tertiary btn-sm text-danger">Disconnect</button></form>}
          </div>
        )}
        {session.admin ? (
          <form action={connectMail} className={`flex flex-col gap-4 ${cfg ? "border-t border-line pt-5" : ""}`}>
            <input type="hidden" name="csrf" value={session.csrf} />
            <h3 className="type-body-lg font-semibold">{cfg ? "Change mailbox" : "Log in to Zoho mail"}</h3>
            <div className="field"><label htmlFor="user" className="type-body font-semibold">Zoho email address</label><input id="user" name="user" type="email" required autoComplete="off" placeholder="you@yourdomain.com" className="input" /></div>
            <div className="field"><label htmlFor="pass" className="type-body font-semibold">App password</label><PasswordInput id="pass" autoComplete="new-password" />
              <p className="type-caption mt-1 text-slate-brand">Not your normal password. In Zoho: Accounts, then Security, then App Passwords, then Generate. Two-factor sign-in must be on, and IMAP/SMTP access must be enabled in Zoho Mail settings.</p></div>
            <div className="field"><label htmlFor="region" className="type-body font-semibold">Zoho region</label>
              <select id="region" name="region" defaultValue={cfg?.region ?? "com"} className="input">{ZOHO_REGIONS.map((r) => <option key={r.key} value={r.key}>{r.label}</option>)}</select>
              <p className="type-caption mt-1 text-slate-brand">Start with the ending of the address you open Zoho Mail with. If the login is refused, the app also tries the other regions and server types by itself.</p></div>
            <div className="field"><label htmlFor="appUrl" className="type-body font-semibold">Invite link address <span className="font-normal text-slate-brand">(optional)</span></label><input id="appUrl" name="appUrl" type="url" defaultValue={cfg?.appUrl ?? ""} placeholder="https://your-dashboard.vercel.app" className="input" />
              <p className="type-caption mt-1 text-slate-brand">What people open from the invite. Leave empty to use this computer, which only works for you.</p></div>
            <SubmitButton pendingLabel="Checking the login..." className="btn btn-primary w-fit">{cfg ? "Save and check login" : "Connect Zoho mail"}</SubmitButton>
          </form>
        ) : <p className="type-body text-slate-brand">Only admins can connect the mailbox.</p>}
      </div>
    </section>
  );
}

/** Connection details, local AI and data on this computer. */
async function Api() {
  const b = getBundle();
  const last = await lastCaptureAt(b);
  const nP = (await b.db.select({ n: count() }).from(prospects))[0]?.n ?? 0;
  const nM = (await b.db.select({ n: count() }).from(messages))[0]?.n ?? 0;
  const nJ = (await b.db.select({ n: count() }).from(jobs))[0]?.n ?? 0;
  const ol = await ollamaStatus();
  const tz = process.env.APP_TIMEZONE ?? "America/Toronto";
  const fmt = (d: Date) => new Intl.DateTimeFormat("en-CA", { dateStyle: "medium", timeStyle: "short", timeZone: tz }).format(d);
  return (
    <div className="grid grid-cols-4 gap-4 md:grid-cols-8 md:gap-6 lg:grid-cols-12">
        <Card title="Chrome extension" badge={<Badge ok={!!last}>{last ? "Capturing" : "No capture yet"}</Badge>} className="col-span-4 md:col-span-8 lg:col-span-6">
          <dl className="divide-y divide-line">
            <Row k="App URL" v={<span className="font-mono text-sm">http://localhost:3000</span>} />
            <Row k="Last capture" v={last ? fmt(last) : "None yet"} />
          </dl>
          <details className="mt-4">
            <summary className="btn btn-secondary btn-sm w-fit list-none">Show ingest token</summary>
            <p className="mt-4 break-all rounded-xl bg-cream p-4 font-mono text-sm">{process.env.INGEST_TOKEN ?? "(not set in .env.local)"}</p>
            <p className="type-caption mt-2 text-slate-brand">Paste this into the extension Options page. Keep it private.</p>
          </details>
        </Card>

        <Card title="Local AI (Ollama)" badge={<Badge ok={ol.reachable && ol.has}>{ol.reachable ? (ol.has ? "Ready" : "Model missing") : "Rules only"}</Badge>} className="col-span-4 md:col-span-8 lg:col-span-6">
          <dl className="divide-y divide-line">
            <Row k="Status" v={ol.reachable ? "Running" : "Not running. Keyword rules are used instead."} />
            <Row k="Model" v={<span className="font-mono text-sm">{ol.model}</span>} />
            <Row k="Model pulled" v={ol.reachable ? (ol.has ? "Yes" : "No") : "-"} />
          </dl>
          {(!ol.reachable || !ol.has) && (
            <div className="mt-4">
              <p className="type-caption text-slate-brand">{ol.reachable ? "Run this in a terminal:" : "Install Ollama from ollama.com, then run:"}</p>
              <code className="mt-2 block overflow-x-auto rounded-xl bg-cream p-4 font-mono text-sm">ollama pull {ol.model}</code>
            </div>
          )}
        </Card>

        <Card title="Data" className="col-span-4 md:col-span-8 lg:col-span-6">
          <dl className="divide-y divide-line">
            <Row k="Prospects" v={nP} />
            <Row k="Messages" v={nM} />
            <Row k="Queued jobs" v={nJ} />
            <Row k="Database" v={<span className="font-mono text-sm">Supabase Postgres</span>} />
            <Row k="Timezone" v={tz} />
          </dl>
        </Card>

    </div>
  );
}
