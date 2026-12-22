import crypto from "node:crypto";
import { eq, like } from "drizzle-orm";
import type { Db } from "./db/client";
import { settings } from "./db/schema";
import { addMember, getAccount, type AccountRow } from "./auth/accounts";

/*
 * Invites live in the settings table under "invite:<sha256 of token>". The token itself is only in the emailed link,
 * so a copy of the database cannot be used to accept an invite. An invite is valid for 7 days and works once.
 */

const PREFIX = "invite:";
export const INVITE_DAYS = 7;

export type Invite = { email: string; admin: boolean; invitedBy: string; createdAt: string; expiresAt: string };
export type InviteRow = Invite & { id: string };

const hash = (token: string) => crypto.createHash("sha256").update(token).digest("hex");

async function removeFor(db: Db, email: string) {
  for (const i of await listInvites(db)) if (i.email === email) await db.delete(settings).where(eq(settings.key, PREFIX + i.id));
}

export async function listInvites(db: Db): Promise<InviteRow[]> {
  const rows = await db.select().from(settings).where(like(settings.key, `${PREFIX}%`));
  return rows
    .map((r) => ({ ...(r.value as Invite), id: r.key.slice(PREFIX.length) }))
    .sort((a, b) => a.email.localeCompare(b.email));
}

/** Makes a fresh invite and returns the token for the link. Any earlier invite for the same email is replaced. */
export async function createInvite(db: Db, email: string, admin: boolean, invitedBy: string, now = new Date()): Promise<{ token: string } | "exists"> {
  if (await getAccount(db, email)) return "exists";
  await removeFor(db, email);
  const token = crypto.randomBytes(32).toString("base64url");
  const value: Invite = { email, admin, invitedBy, createdAt: now.toISOString(), expiresAt: new Date(now.getTime() + INVITE_DAYS * 86_400_000).toISOString() };
  await db.insert(settings).values({ key: PREFIX + hash(token), value });
  return { token };
}

export async function getInvite(db: Db, token: string, now = new Date()): Promise<Invite | null> {
  if (!/^[\w-]{20,100}$/.test(token)) return null;
  const row = (await db.select().from(settings).where(eq(settings.key, PREFIX + hash(token))).limit(1))[0];
  const invite = row?.value as Invite | undefined;
  return invite && new Date(invite.expiresAt) > now ? invite : null;
}

export async function revokeInvite(db: Db, email: string) {
  await removeFor(db, email);
}

/** The person chose their own password. Creates the active account and uses up the invite. */
export async function acceptInvite(db: Db, token: string, password: string, now = new Date()): Promise<AccountRow | null> {
  const invite = await getInvite(db, token, now);
  if (!invite) return null;
  if ((await addMember(db, invite.email, password, invite.admin)) !== "ok") return null;
  await db.delete(settings).where(eq(settings.key, PREFIX + hash(token)));
  return getAccount(db, invite.email);
}
