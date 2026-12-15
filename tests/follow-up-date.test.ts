import { describe, expect, it } from "vitest";
import { classifyByRules } from "../src/server/ai/rules";

const now = new Date("2026-12-09T15:00:00Z");
const due = (t: string) => classifyByRules(t, now)?.follow_up_date?.slice(0, 10);

describe("not-now follow-up dates", () => {
  it("uses a named month, rolling to next year when it has passed", () => {
    expect(due("Please reach out in January")).toBe("2027-01-01");
    expect(due("Try me again in March 2027")).toBe("2027-03-01");
    expect(due("Reach out after June 15")).toBe("2027-06-15");
    expect(due("Let's talk in mid February")).toBe("2027-02-15");
  });
  it("handles weeks and next year", () => {
    expect(due("Contact me in two weeks")).toBe("2026-12-23");
    expect(due("Maybe next year")).toBe("2027-01-05");
  });
  it("does not treat the verb 'may' as a month", () => {
    expect(classifyByRules("We may need parts, send a brochure", now)?.category).not.toBe("not_now");
  });
});

describe("buying signals without the old keywords", () => {
  const cat = (t: string) => classifyByRules(t, now)?.category;
  it("reads booked calls and intro calls as hot", () => {
    expect(cat("Thanks Prrithive! I've booked that time on Calendly")).toBe("hot");
    expect(cat("Sure. I'd be open to an intro call with you")).toBe("hot");
    expect(cat("Great send me your email and some time slots")).toBe("hot");
  });
  it("reads willing-to-talk with a later date as hot, with the date", () => {
    expect(cat("We should talk, but it will have to be January.")).toBe("hot");
    expect(due("We should talk, but it will have to be January.")).toBe("2027-01-01");
  });
  it("reads people who left, or who pass, as cold", () => {
    expect(cat("I'm not longer with PCC, so I'll pass on the opportunity.")).toBe("cold");
  });
  it("leaves a bare thanks unclassified", () => {
    expect(cat("Thanks")).toBeUndefined();
  });
});
