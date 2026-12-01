import { describe, expect, it } from "vitest";
import { openMemoryDb } from "../src/server/db/testDb";
import { activities, messages } from "../src/server/db/schema";
import { ingestEvent } from "../src/server/ingest/ingestEvent";

const ev = (externalMessageId: string, text: string, sentAt = "2026-11-27T14:44:00Z") => ({
  source: "extension", eventType: "message.new", externalMessageId, externalThreadId: "t1", inbox: "classic",
  direction: "outbound", text, sentAt, sender: { providerUserId: "p1", fullName: "Sam Carter" },
});
// The same message as LinkedIn's data holds it, and as it reads from the visible page.
const fromData = ev("urn:li:msg_message:1", "Hi Sam,\n\nHappy to have a call.\n\nBest regards", "2026-11-27T14:44:31Z");
const fromPage = ev("dom:t1:abc", "Hi Sam,Happy to have a call.Best regards");

describe("one message read two ways", () => {
  for (const [name, first, second] of [["data first", fromData, fromPage], ["page first", fromPage, fromData]] as const) {
    it(`is stored once (${name})`, async () => {
      const b = await openMemoryDb();
      expect((await ingestEvent(b, first)).status).toBe("processed");
      expect((await ingestEvent(b, second)).status).toBe("duplicate");
      expect(await b.db.select().from(messages)).toHaveLength(1);
      expect((await b.db.select().from(activities)).filter((a) => a.action === "Message Sent")).toHaveLength(1);
    });
  }

  it("keeps two real messages with the same words", async () => {
    const b = await openMemoryDb();
    await ingestEvent(b, ev("dom:t1:a", "ok"));
    await ingestEvent(b, ev("dom:t1:a:2", "ok"));
    await ingestEvent(b, ev("urn:li:msg_message:9", "ok", "2026-11-27T15:10:00Z"));
    expect(await b.db.select().from(messages)).toHaveLength(3);
  });
});
