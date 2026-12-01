import { afterEach, describe, expect, it, vi } from "vitest";
import type Anthropic from "@anthropic-ai/sdk";
import { classifyByRules } from "../src/server/ai/rules";
import { draftWithSkill, skillDraftingOn } from "../src/server/ai/skillDraft";

const input = { name: "Sam Carter", title: null, company: null, today: "Nov 27, 2026", thread: [{ from: "them" as const, date: "Nov 27, 2026", text: "Are you a manufacturer?" }] };
const clientReturning = (res: unknown) => {
  const create = vi.fn(async () => res);
  return { create, client: { beta: { messages: { create } } } as unknown as Anthropic };
};

describe("drafting from the skill", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("stays off without an API key", () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    expect(skillDraftingOn()).toBe(false);
  });

  it("sends the skill as instructions with the thread, and returns the text", async () => {
    const { create, client } = clientReturning({ stop_reason: "end_turn", content: [{ type: "text", text: "Hi Sam,\n\nYes, we are." }] });
    expect(await draftWithSkill(input, client)).toBe("Hi Sam,\n\nYes, we are.");
    const req = (create.mock.calls[0] as unknown as [{ system: string; messages: { content: string }[] }])[0];
    expect(req.system).toContain("Prospect Reply Drafter");
    expect(req.messages[0].content).toContain("Are you a manufacturer?");
  });

  it("rejects a refusal or a cut-off answer", async () => {
    for (const stop_reason of ["refusal", "max_tokens"]) {
      await expect(draftWithSkill(input, clientReturning({ stop_reason, content: [{ type: "text", text: "Hi" }] }).client)).rejects.toThrow("No usable draft");
    }
  });

  it("treats a request to be taken off the list as stop contact", () => {
    expect(classifyByRules("We're ok thanks.Take us off your list")?.stop_contact).toBe(true);
  });
});
