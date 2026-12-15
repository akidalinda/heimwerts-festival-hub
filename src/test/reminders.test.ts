import { describe, expect, it } from "vitest";
import { currentOccurrence, occurrence, urgency } from "@/lib/reminders";

describe("repeating reminders", () => {
  it("a yearly reminder (e.g. membership fee) comes back on the same day each year", () => {
    expect(occurrence("2026-03-01", "yearly", 1)).toBe("2027-03-01");
    expect(occurrence("2026-01-31", "monthly", 1)).toBe("2026-02-28");
  });

  it("stays open as overdue until the person ticks it off", () => {
    expect(currentOccurrence("2026-03-01", "yearly", "2026-12-15", new Set())).toEqual({
      date: "2026-03-01",
      done: false,
    });
  });

  it("moves on to the next year once this year's is ticked off", () => {
    expect(currentOccurrence("2026-03-01", "yearly", "2026-12-15", new Set(["2026-03-01"]))).toEqual({
      date: "2027-03-01",
      done: false,
    });
  });

  it("a one-off reminder stays done", () => {
    expect(currentOccurrence("2026-03-01", "none", "2026-12-15", new Set(["2026-03-01"])).done).toBe(true);
  });

  it("marks reminders as overdue, due today or due soon (within 14 days)", () => {
    expect(urgency("2026-12-14", false, "2026-12-15")).toBe("overdue");
    expect(urgency("2026-12-15", false, "2026-12-15")).toBe("today");
    expect(urgency("2026-12-29", false, "2026-12-15")).toBe("soon");
    expect(urgency("2026-12-30", false, "2026-12-15")).toBe("later");
    expect(urgency("2026-12-14", true, "2026-12-15")).toBe("done");
  });
});
