import { describe, expect, it } from "vitest";
import { fromLocalInput, toLocalInput } from "@/lib/dates";

describe("event times are entered in Berlin time, whatever the device's time zone", () => {
  it("winter: 18:00 in Berlin is 17:00 UTC", () => {
    expect(fromLocalInput("2026-12-15T18:00")).toBe("2026-12-15T17:00:00.000Z");
  });
  it("summer: 18:00 in Berlin is 16:00 UTC", () => {
    expect(fromLocalInput("2026-09-05T18:00")).toBe("2026-09-05T16:00:00.000Z");
  });
  it("opening and saving an event keeps its time", () => {
    const iso = "2026-09-05T16:00:00.000Z";
    expect(fromLocalInput(toLocalInput(iso))).toBe(iso);
  });
});
