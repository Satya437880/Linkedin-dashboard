"use server";
import { eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { MIN_PASSWORD, approveAccount, getAccount, listAccounts, checkPassword, normalizeEmail, removeAccount, setPassword, setRole, validEmail } from "@/server/auth/accounts";
import { startSession, verifyCsrf } from "@/server/auth/auth";
import { getBundle } from "@/server/db/client";
import { prospects } from "@/server/db/schema";
import { INVITE_DAYS, acceptInvite, createInvite, listInvites, revokeInvite } from "@/server/invites";
import { clearMailConfig, findZohoLogin, getMailConfig, saveMailConfig, sendInviteEmail, sendMail } from "@/server/mailer";
import { setNotifyPrefs } from "@/server/notifications";

export async function changeMyPassword(form: FormData) {
  const s = await verifyCsrf(form);
  const password = String(form.get("password") ?? "");
  const back = (status: string) => redirect(`/settings?tab=account&account=${status}`);
  if (!(await checkPassword(getBundle().db, s.email, String(form.get("current") ?? "")))) back("wrong");
  if (password.length < MIN_PASSWORD || password.length > 200) back("short");
  if (password !== String(form.get("confirm") ?? "")) back("mismatch");
  const version = await setPassword(getBundle().db, s.email, password);
  await startSession(s.email, version);
  back("changed");
}

const otherAdmin = async (email: string) => (await listAccounts(getBundle().db)).some((a) => a.email !== email && a.admin && a.status === "active");

/** Admin only: approve a pending account, or remove one. Removing yourself needs another admin to remain. */
export async function manageAccount(form: FormData) {
  const s = await verifyCsrf(form);
  if (!s.admin) throw new Error("Admins only");
  const email = normalizeEmail(String(form.get("email") ?? ""));
  const db = getBundle().db;
  if (form.get("do") === "approve") await approveAccount(db, email);
  else if (email === s.email) {
    // Removing yourself is allowed only while another admin remains.
    if (!(await otherAdmin(email))) redirect("/settings?tab=users&account=lastadmin");
    await removeAccount(db, email);
    redirect("/login");
  } else await removeAccount(db, email);
  redirect("/settings?tab=users&account=saved");
}

/** Takes a person off the do-not-contact list so replies and reminders work for them again. */
export async function removeFromDnc(form: FormData) {
  await verifyCsrf(form);
  const ids = form.getAll("prospectId").map(Number).filter((n) => Number.isInteger(n) && n > 0);
  if (ids.length === 0) return;
  await getBundle().db.update(prospects).set({ doNotContact: false }).where(inArray(prospects.id, ids));
  revalidatePath("/", "layout");
  redirect("/settings?tab=dnc");
}

/** Puts one person on the do-not-contact list: no reminders, no follow-ups. */
export async function addToDnc(form: FormData) {
  await verifyCsrf(form);
  const id = Number(form.get("prospectId"));
  if (!Number.isInteger(id) || id <= 0) return;
  await getBundle().db.update(prospects).set({ doNotContact: true, nextFollowUpAt: null }).where(eq(prospects.id, id));
  revalidatePath("/", "layout");
  redirect("/settings?tab=dnc");
}

/** Admin only: which notices the app shows. */
export async function saveNotifications(form: FormData) {
  const s = await verifyCsrf(form);
  if (!s.admin) throw new Error("Admins only");
  await setNotifyPrefs(getBundle().db, { newReplies: form.get("newReplies") === "on" });
  revalidatePath("/", "layout");
  redirect("/settings?tab=notifications&account=saved");
}

async function baseUrl() {
  const fixed = ((await getMailConfig(getBundle().db))?.appUrl || process.env.APP_URL || "").trim().replace(/\/+$/, "");
  if (fixed) return fixed;
  const h = await headers();
  return `${h.get("x-forwarded-proto") ?? "http"}://${h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000"}`;
}

/** Makes the invite and emails it. With no email set up, the link is shown to the admin to pass on. */
async function sendInvite(email: string, admin: boolean, by: string) {
  const r = await createInvite(getBundle().db, email, admin, by);
  if (r === "exists") redirect("/settings?tab=users&account=exists");
  const link = `${await baseUrl()}/invite/${r.token}`;
  const sent = await sendInviteEmail(getBundle().db, email, link, by, INVITE_DAYS, admin);
  redirect(sent.ok ? "/settings?tab=users&account=invited" : `/settings?tab=users&account=nomail&link=${encodeURIComponent(link)}`);
}

/** Admin only: invite someone by email. They choose their own password when they accept. */
export async function inviteUser(form: FormData) {
  const s = await verifyCsrf(form);
  if (!s.admin) throw new Error("Admins only");
  const email = normalizeEmail(String(form.get("email") ?? ""));
  if (!validEmail(email)) redirect("/settings?tab=users&account=bademail");
  await sendInvite(email, form.get("role") === "admin", s.email);
}

/** Admin only: send a pending invite again (a new link; the old one stops working), or cancel it. */
export async function manageInvite(form: FormData) {
  const s = await verifyCsrf(form);
  if (!s.admin) throw new Error("Admins only");
  const email = normalizeEmail(String(form.get("email") ?? ""));
  if (form.get("do") === "revoke") {
    await revokeInvite(getBundle().db, email);
    redirect("/settings?tab=users&account=saved");
  }
  const old = (await listInvites(getBundle().db)).find((i) => i.email === email);
  await sendInvite(email, old?.admin ?? false, s.email);
}

/** Public: the invited person sets a password and is signed in. */
export async function acceptInviteAction(form: FormData) {
  const token = String(form.get("token") ?? "");
  const password = String(form.get("password") ?? "");
  const back = (e: string) => redirect(`/invite/${encodeURIComponent(token)}?error=${e}`);
  if (password.length < MIN_PASSWORD || password.length > 200) back("short");
  if (password !== String(form.get("confirm") ?? "")) back("mismatch");
  const account = await acceptInvite(getBundle().db, token, password);
  if (!account) redirect("/login?error=invite");
  await startSession(account.email, account.version);
  redirect("/dashboard");
}

/** Admin only: let in someone who already asked for an account, with the role chosen. */
export async function addExistingUser(form: FormData) {
  const s = await verifyCsrf(form);
  if (!s.admin) throw new Error("Admins only");
  const email = normalizeEmail(String(form.get("email") ?? ""));
  const account = await getAccount(getBundle().db, email);
  if (account?.status === "pending") {
    await approveAccount(getBundle().db, email);
    await setRole(getBundle().db, email, form.get("role") === "admin");
  }
  redirect("/settings?tab=users&account=saved");
}

/** Admin only: make someone an Admin or a Member. Demoting yourself needs another admin to remain. */
export async function changeRole(form: FormData) {
  const s = await verifyCsrf(form);
  if (!s.admin) throw new Error("Admins only");
  const email = normalizeEmail(String(form.get("email") ?? ""));
  const admin = form.get("role") === "admin";
  if (email === s.email && !admin && !(await otherAdmin(email))) redirect("/settings?tab=users&account=lastadmin");
  await setRole(getBundle().db, email, admin);
  redirect("/settings?tab=users&account=saved");
}

const mailBack = (status: string, detail?: string) => redirect(`/settings?tab=email&account=${status}${detail ? `&detail=${encodeURIComponent(detail)}` : ""}`);

/** Admin only: log in the Zoho mailbox that sends invites. The login is checked before it is saved. */
export async function connectMail(form: FormData) {
  const s = await verifyCsrf(form);
  if (!s.admin) throw new Error("Admins only");
  const user = normalizeEmail(String(form.get("user") ?? ""));
  const pass = String(form.get("pass") ?? "").replace(/\s+/g, "");
  const preferred = String(form.get("region") ?? "com");
  const appUrl = String(form.get("appUrl") ?? "").trim().replace(/\/+$/, "");
  if (!validEmail(user) || !pass) mailBack("mailbad");
  if (appUrl && !/^https?:\/\/[^\s]+$/.test(appUrl)) mailBack("urlbad");
  const found = await findZohoLogin(user, pass, preferred);
  if (!found.ok) mailBack("mailfail", found.error);
  await saveMailConfig(getBundle().db, { host: found.ok ? found.host : "", port: 465, user, pass, from: user, appUrl, region: found.ok ? found.region : preferred });
  mailBack("mailok");
}

/** Admin only: forget the saved mailbox. */
export async function disconnectMail(form: FormData) {
  const s = await verifyCsrf(form);
  if (!s.admin) throw new Error("Admins only");
  await clearMailConfig(getBundle().db);
  mailBack("maildone");
}

/** Admin only: send a test email to yourself. */
export async function testMail(form: FormData) {
  const s = await verifyCsrf(form);
  if (!s.admin) throw new Error("Admins only");
  const c = await getMailConfig(getBundle().db);
  if (!c) mailBack("mailfail", "Email is not connected");
  const r = await sendMail(c!, s.email, "Test from the Maple MPSS LinkedIn Dashboard", "This is a test. Invites will be sent from this mailbox.", "<p>This is a test. Invites will be sent from this mailbox.</p>");
  mailBack(r.ok ? "mailtest" : "mailfail", r.ok ? s.email : r.error);
}
