import { describe, expect, it } from "vitest";
import { findFollowUpDate } from "../src/lib/followUpDate";
import { reminderStage } from "../src/lib/reminders";

const said = new Date("2026-12-10T15:00:00Z");
const at = (t: string) => findFollowUpDate(t, said, "America/Toronto")?.toISOString() ?? null;

describe("dates people ask for", () => {
  it("reads a named day with its time", () => {
    expect(at("I can do a virtual coffee on December 21st at 11:30 AM")).toBe("2026-12-21T16:30:00.000Z");
    expect(at("Let's talk 15 January")).toBe("2027-01-15T14:00:00.000Z");
  });
  it("reads a bare day, next month and next week", () => {
    expect(at("Can we connect on 23?")).toBe("2026-12-23T14:00:00.000Z");
    expect(at("Call me on the 5th")).toBe("2027-01-05T14:00:00.000Z");
    expect(at("This month is not good, can we connect next month?")).toBe("2027-01-01T14:00:00.000Z");
    expect(at("Let's chat next week")).toBe("2026-12-14T14:00:00.000Z");
  });
  it("ignores dates that are not a request to talk", () => {
    expect(at("We launched on March 3")).toBeNull();
    expect(at("Thanks")).toBeNull();
  });
  it("reminds one week before, two days before and on the day", () => {
    const due = new Date("2026-12-21T16:30:00Z");
    const on = (d: string) => reminderStage(due, new Date(d));
    expect(on("2026-12-11T15:00:00Z")).toBeNull();
    expect(on("2026-12-14T15:00:00Z")).toBe("7d");
    expect(on("2026-12-19T15:00:00Z")).toBe("2d");
    expect(on("2026-12-21T12:00:00Z")).toBe("due");
  });
});

describe("times given without a day number", () => {
  it("reads a week or part of a month", () => {
    expect(at("Can we swing back around the second week of January to schedule a virtual chat?")).toBe("2027-01-11T14:00:00.000Z");
    expect(at("We should talk, but it will have to be January.")).toBe("2027-01-01T14:00:00.000Z");
    expect(at("I would rather start this conversation early next year")).toBe("2027-01-05T14:00:00.000Z");
  });
  it("reads a confirmed day and time", () => {
    expect(findFollowUpDate("17th 12 pm would be great", new Date("2026-12-11T14:00:00Z"), "America/Toronto")?.toISOString()).toBe("2026-12-17T17:00:00.000Z");
  });
});
