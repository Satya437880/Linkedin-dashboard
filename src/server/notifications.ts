import { eq } from "drizzle-orm";
import type { Db } from "./db/client";
import { settings } from "./db/schema";

const KEY = "notifications";

/** Which in-app notices are shown. On until switched off. */
export type NotifyPrefs = { newReplies: boolean };
export const DEFAULT_NOTIFY: NotifyPrefs = { newReplies: true };

export async function getNotifyPrefs(db: Db): Promise<NotifyPrefs> {
  const row = (await db.select().from(settings).where(eq(settings.key, KEY)).limit(1))[0];
  return { ...DEFAULT_NOTIFY, ...((row?.value as Partial<NotifyPrefs> | undefined) ?? {}) };
}

export async function setNotifyPrefs(db: Db, prefs: NotifyPrefs) {
  await db.insert(settings).values({ key: KEY, value: prefs }).onConflictDoUpdate({ target: settings.key, set: { value: prefs } });
}
