import { describe, expect, it } from "vitest";
import { classifyWithClaude } from "../src/server/ai/classify";

const label = {
  category: "hot", confidence: 0.9, sentiment: "positive", reason: "Offers a time to talk.",
  evidence_quote: "virtual coffee", follow_up_date: "2026-12-21", stop_contact: false,
};
const client = (stop_reason: string, text: string) =>
  ({ beta: { messages: { create: async () => ({ stop_reason, content: [{ type: "text", text }] }) } } }) as never;
const replies = [{ date: "2026-12-10", text: "I can do a virtual coffee on December 21st" }];

describe("Claude labelling", () => {
  it("returns the label with the follow-up date", async () => {
    const r = await classifyWithClaude(replies, client("end_turn", JSON.stringify(label)));
    expect(r.category).toBe("hot");
    expect(r.follow_up_date).toBe("2026-12-21T12:00:00.000Z");
  });
  it("throws on a refusal or a bad answer, so the rules take over", async () => {
    await expect(classifyWithClaude(replies, client("refusal", ""))).rejects.toThrow();
    await expect(classifyWithClaude(replies, client("end_turn", "{}"))).rejects.toThrow();
  });
});
