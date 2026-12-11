import { describe, expect, it } from "vitest";
import { isAcceptNote } from "../src/lib/clean";
import { openMemoryDb } from "../src/server/db/testDb";
import { alerts, prospects } from "../src/server/db/schema";
import { ingestEvent } from "../src/server/ingest/ingestEvent";

describe("accepting a connection is not a reply", () => {
  it.each(["I'm happy to connect, Prrithive", "I’m happy to connect", "Thanks Prrithive, I’m happy to connect!", "Thanks for connecting Prithvi"])("%s", (t) => {
    expect(isAcceptNote(t)).toBe(true);
  });
  it.each([
    "Sure. Let’s connect after 1 today.",
    "Happy to connect Tuesday",
    "Thank you for connecting- i forwarded your message to our engineering manager.",
    "Hello Prrithive, thanks for connecting but we're fine for now. All the best",
  ])("keeps %s as a reply", (t) => expect(isAcceptNote(t)).toBe(false));

  it("saves the message without counting a reply", async () => {
    const b = await openMemoryDb();
    await ingestEvent(b, {
      source: "extension", eventType: "message.new", externalMessageId: "dom:t:1", externalThreadId: "t", inbox: "classic",
      direction: "inbound", text: "I'm happy to connect, Prrithive", sentAt: "2026-12-01T10:00:00Z", sender: { providerUserId: "p", fullName: "Sam Carter" },
    });
    const [p] = await b.db.select().from(prospects);
    expect([p.lastInboundAt, p.lastOutboundAt]).toEqual([null, null]);
    expect(await b.db.select().from(alerts)).toHaveLength(0);
  });
});
