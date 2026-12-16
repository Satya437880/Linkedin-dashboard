import { eq, sql } from "drizzle-orm";
import type { DbBundle } from "../db/client";
import { activities, aiInsights, alerts, attachments, conversations, messages, notes, prospectAudit, prospects, prospectTags, stageHistory } from "../db/schema";

/** Hides a person everywhere without losing anything. Can be undone with restoreProspect. */
export async function archiveProspect(b: DbBundle, id: number) {
  await b.db.update(prospects).set({ archivedAt: new Date() }).where(eq(prospects.id, id));
}

export async function restoreProspect(b: DbBundle, id: number) {
  await b.db.update(prospects).set({ archivedAt: null }).where(eq(prospects.id, id));
}

/**
 * Permanently deletes a person and everything stored about them. This cannot be undone.
 * The database refuses deletes on these tables (a safety net), so the guards are lifted for this one
 * transaction only. If anything fails the whole thing rolls back and the guards stay in place.
 */
export async function deleteProspect(b: DbBundle, id: number) {
  const guards = [
    ["activities", "activities_no_delete"],
    ["stage_history", "stage_history_no_delete"],
    ["messages", "messages_no_delete"],
    ["prospects", "prospects_no_delete"],
  ] as const;
  await b.db.transaction(async (tx) => {
    for (const [table, trigger] of guards) await tx.execute(sql.raw(`ALTER TABLE ${table} DISABLE TRIGGER ${trigger}`));
    await tx.delete(alerts).where(eq(alerts.prospectId, id));
    await tx.delete(activities).where(eq(activities.prospectId, id));
    await tx.delete(stageHistory).where(eq(stageHistory.prospectId, id));
    await tx.delete(notes).where(eq(notes.prospectId, id));
    await tx.delete(prospectTags).where(eq(prospectTags.prospectId, id));
    await tx.delete(attachments).where(eq(attachments.prospectId, id));
    await tx.delete(prospectAudit).where(eq(prospectAudit.prospectId, id));
    await tx.delete(aiInsights).where(eq(aiInsights.prospectId, id));
    await tx.delete(messages).where(eq(messages.prospectId, id));
    await tx.delete(conversations).where(eq(conversations.prospectId, id));
    await tx.delete(prospects).where(eq(prospects.id, id));
    for (const [table, trigger] of guards) await tx.execute(sql.raw(`ALTER TABLE ${table} ENABLE TRIGGER ${trigger}`));
  });
}
