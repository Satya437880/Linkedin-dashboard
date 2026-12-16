import { describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { openMemoryDb } from "../src/server/db/testDb";
import { activities, messages, prospects } from "../src/server/db/schema";
import { ingestEvent } from "../src/server/ingest/ingestEvent";
import { archiveProspect, deleteProspect, restoreProspect } from "../src/server/prospects/remove";

async function seed() {
  const b = await openMemoryDb();
  for (const [n, id] of [["Sam Carter", "a"], ["Kim Lee", "b"]] as const) {
    await ingestEvent(b, {
      source: "extension", eventType: "message.new", externalMessageId: `dom:${id}:1`, externalThreadId: id, inbox: "classic",
      direction: "inbound", text: "Can you send a quote?", sentAt: "2026-12-01T10:00:00Z", sender: { providerUserId: id, fullName: n },
    });
  }
  const [sam] = await b.db.select().from(prospects).where(eq(prospects.fullName, "Sam Carter"));
  return { b, sam };
}

describe("archive and delete", () => {
  it("archives and restores without losing anything", async () => {
    const { b, sam } = await seed();
    await archiveProspect(b, sam.id);
    expect((await b.db.select().from(prospects).where(eq(prospects.id, sam.id)))[0].archivedAt).not.toBeNull();
    await restoreProspect(b, sam.id);
    expect((await b.db.select().from(prospects).where(eq(prospects.id, sam.id)))[0].archivedAt).toBeNull();
    expect((await b.db.select().from(messages).where(eq(messages.prospectId, sam.id))).length).toBeGreaterThan(0);
  });

  it("deletes one person and everything about them, and leaves the others", async () => {
    const { b, sam } = await seed();
    await deleteProspect(b, sam.id);
    expect((await b.db.select().from(prospects)).map((p) => p.fullName)).toEqual(["Kim Lee"]);
    expect(await b.db.select().from(messages).where(eq(messages.prospectId, sam.id))).toHaveLength(0);
    expect(await b.db.select().from(activities).where(eq(activities.prospectId, sam.id))).toHaveLength(0);
    expect((await b.db.select().from(messages)).length).toBeGreaterThan(0);
  });

  it("puts the database guards back after a delete", async () => {
    const { b, sam } = await seed();
    await deleteProspect(b, sam.id);
    const [kim] = await b.db.select().from(prospects);
    await expect(b.db.delete(prospects).where(eq(prospects.id, kim.id))).rejects.toThrow();
  });
});
