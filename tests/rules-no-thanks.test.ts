import { describe, expect, it } from "vitest";
import { classifyByRules } from "../src/server/ai/rules";

describe("polite refusals are Not at this time", () => {
  it.each(["No thanks", "No, thanks", "No thank you. Not at this time", "We're good for now, thanks", "We are ok for now thank you"])("%s", (t) => {
    expect(classifyByRules(t)?.category).toBe("not_now");
  });
  it("still treats a real refusal to be contacted as negative", () => {
    expect(classifyByRules("Please stop messaging me")?.category).toBe("negative");
  });
});

describe("wanting to know more is positive", () => {
  it("reads \"I'd like to learn more\"", () => {
    expect(classifyByRules("Hi,\nThanks for reaching out. I'd like to learn more.")?.category).toBe("warm");
    expect(classifyByRules("Happy to hear more")?.category).toBe("warm");
  });
});

describe("willing to talk at a named time is a hot lead", () => {
  const now = new Date("2026-12-09T12:00:00Z");
  it("reads \"We should talk, but it will have to be January\"", () => {
    const r = classifyByRules("We should talk, but it will have to be January. You are welcome to follow up with me then if you like.", now);
    expect(r?.category).toBe("hot");
    expect(r?.follow_up_date?.slice(0, 7)).toBe("2027-01");
  });
  it("keeps a plain \"in January\" brush-off as Not at this time", () => {
    expect(classifyByRules("Not right now, maybe in January", now)?.category).toBe("not_now");
  });
});
