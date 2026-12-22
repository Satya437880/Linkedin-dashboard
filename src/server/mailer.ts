import { eq } from "drizzle-orm";
import nodemailer from "nodemailer";
import type { Db } from "./db/client";
import { settings } from "./db/schema";
import { open, seal } from "./secretbox";

/*
 * One sending mailbox, connected on Settings > Email. The app password is stored encrypted in the settings table.
 * SMTP_* in .env.local still works as a fallback when nothing has been connected on the page.
 */

const KEY = "mail";

// Business mailboxes on a custom domain use smtppro.*, free and personal ones use smtp.*. Both are tried.
export const ZOHO_REGIONS = [
  { key: "com", label: "United States (zoho.com)", domain: "zoho.com" },
  { key: "ca", label: "Canada (zohocloud.ca)", domain: "zohocloud.ca" },
  { key: "eu", label: "Europe (zoho.eu)", domain: "zoho.eu" },
  { key: "in", label: "India (zoho.in)", domain: "zoho.in" },
  { key: "au", label: "Australia (zoho.com.au)", domain: "zoho.com.au" },
  { key: "jp", label: "Japan (zoho.jp)", domain: "zoho.jp" },
] as const;
export const zohoHosts = (domain: string) => [`smtppro.${domain}`, `smtp.${domain}`];

/** Tries the chosen region first, then the others, with both host styles. Returns the first login that works. */
export async function findZohoLogin(user: string, pass: string, preferred: string): Promise<{ ok: true; host: string; region: string } | { ok: false; error: string }> {
  const order = [...ZOHO_REGIONS.filter((r) => r.key === preferred), ...ZOHO_REGIONS.filter((r) => r.key !== preferred)];
  let last = "";
  let reachedZoho = false;
  for (const r of order) {
    for (const host of zohoHosts(r.domain)) {
      const res = await verifyMail({ host, port: 465, user, pass, from: user, appUrl: "", source: "page" });
      if (res.ok) return { ok: true, host, region: r.key };
      if (res.reachable) reachedZoho = true;
      last = res.error;
    }
  }
  return { ok: false, error: reachedZoho ? last : "Could not reach Zoho. Check your internet connection." };
}

export type MailConfig = { host: string; port: number; user: string; pass: string; from: string; appUrl: string; region?: string; source: "page" | "env" };
type Stored = { host: string; port: number; user: string; passSealed: string; from: string; appUrl: string; region?: string };

export async function getMailConfig(db: Db): Promise<MailConfig | null> {
  const row = (await db.select().from(settings).where(eq(settings.key, KEY)).limit(1))[0];
  const v = row?.value as Stored | undefined;
  const pass = v ? open(v.passSealed) : null;
  if (v && pass) return { host: v.host, port: v.port, user: v.user, pass, from: v.from, appUrl: v.appUrl, region: v.region, source: "page" };
  const e = process.env;
  if (e.SMTP_HOST && e.SMTP_USER && e.SMTP_PASS) {
    return { host: e.SMTP_HOST, port: Number(e.SMTP_PORT ?? 465), user: e.SMTP_USER, pass: e.SMTP_PASS, from: e.SMTP_FROM || e.SMTP_USER, appUrl: e.APP_URL ?? "", source: "env" };
  }
  return null;
}

export async function saveMailConfig(db: Db, c: Omit<MailConfig, "source">) {
  const value: Stored = { host: c.host, port: c.port, user: c.user, passSealed: seal(c.pass), from: c.from, appUrl: c.appUrl, region: c.region };
  await db.insert(settings).values({ key: KEY, value }).onConflictDoUpdate({ target: settings.key, set: { value } });
}

export async function clearMailConfig(db: Db) {
  await db.delete(settings).where(eq(settings.key, KEY));
}

const transport = (c: MailConfig) =>
  nodemailer.createTransport({ host: c.host, port: c.port, secure: c.port === 465, auth: { user: c.user, pass: c.pass }, connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 15_000 });

type Result = { ok: true } | { ok: false; error: string; reachable?: boolean };

/** Logs in to the mailbox without sending anything. */
export async function verifyMail(c: MailConfig): Promise<Result> {
  try {
    await transport(c).verify();
    return { ok: true };
  } catch (e) {
    return { ok: false, error: friendly(e), reachable: !isNetwork(e) };
  }
}

const isNetwork = (e: unknown) => /ENOTFOUND|ECONNREFUSED|ETIMEDOUT|ECONNRESET|timeout/i.test(`${(e as { code?: string })?.code ?? ""} ${e instanceof Error ? e.message : ""}`);

function friendly(e: unknown): string {
  const x = e as { responseCode?: number; response?: string; message?: string };
  const said = x?.response ? ` Zoho said: ${x.response.slice(0, 80)}` : "";
  if (x?.responseCode === 535 || /auth/i.test(x?.message ?? "")) return `Zoho refused this email and app password on every Zoho server.${said}`;
  if (isNetwork(e)) return "Could not reach Zoho. Check your internet connection.";
  return (x?.message ?? "Could not connect").slice(0, 160);
}

export async function sendMail(c: MailConfig, to: string, subject: string, text: string, html: string): Promise<Result> {
  try {
    await transport(c).sendMail({ from: c.from, to, subject, text, html });
    return { ok: true };
  } catch (e) {
    return { ok: false, error: friendly(e) };
  }
}

const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const nameFrom = (email: string) => {
  const n = email.split("@")[0] ?? email;
  return n.charAt(0).toUpperCase() + n.slice(1);
};

/** The invitation email: who invited, the role, one button, and how long the link lasts. */
export function inviteEmail(link: string, invitedBy: string, admin: boolean, days: number) {
  const who = nameFrom(invitedBy);
  const role = admin ? "Admin" : "Member";
  const subject = `${who} invited you to LinkedIn Dashboard`;
  const text = `${who} invited you to join LinkedIn Dashboard as ${role}.\n\nAccept invitation: ${link}\n\nThe link works for ${days} days. If you were not expecting this, you can ignore this email.`;
  // Plain paragraphs and a shaded link, sized in pt like Outlook's own 11pt Calibri. Outlook ignores most box styling and
  // repaints links in its own colour, so the colour is set on the link, on a span inside it, and in a style rule.
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>a,a:link,a:visited,a:hover{color:#ffffff !important;text-decoration:none !important;}</style></head>
<body style="margin:0;padding:0;font-family:Calibri,'Segoe UI',Arial,sans-serif;font-size:11pt;color:#111827;">
<p style="margin:0 0 16pt 0;font-size:11pt;">${esc(who)} invited you to join <b>LinkedIn Dashboard</b> as <b>${role}</b>.</p>
<p style="margin:0 0 16pt 0;font-size:11pt;"><a href="${esc(link)}" style="background-color:#6B2737;color:#ffffff;font-weight:bold;font-size:11pt;text-decoration:none;"><span style="color:#ffffff;font-weight:bold;font-size:11pt;text-decoration:none;">Accept invitation</span></a></p>
<p style="margin:0;font-size:11pt;color:#687073;">The link works for ${days} days. If you were not expecting this, you can ignore this email.</p>
</body></html>`;
  return { subject, text, html, fromName: who };
}

export async function sendInviteEmail(db: Db, to: string, link: string, invitedBy: string, days: number, admin: boolean): Promise<Result> {
  const c = await getMailConfig(db);
  if (!c) return { ok: false, error: "Email is not connected" };
  const m = inviteEmail(link, invitedBy, admin, days);
  // The sender shows as the person who invited, from the connected mailbox.
  return sendMail({ ...c, from: `"${m.fromName.replace(/"/g, "")}" <${c.from}>` }, to, m.subject, m.text, m.html);
}
