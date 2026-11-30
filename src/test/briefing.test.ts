import { describe, expect, it } from "vitest";
import { ugandaBriefingWindow } from "@/lib/briefing";

describe("Daily briefing window", () => {
  it("uses the previous Uganda calendar day at the 7:00 AM run time", () => {
    const result = ugandaBriefingWindow(new Date("2026-12-01T04:00:00.000Z"));

    expect(result).toEqual({
      briefingDate: "2026-11-30",
      start: "2026-11-29T21:00:00.000Z",
      end: "2026-11-30T21:00:00.000Z",
    });
  });

  it("crosses a month boundary using Uganda time", () => {
    const result = ugandaBriefingWindow(new Date("2026-11-01T04:00:00.000Z"));

    expect(result.briefingDate).toBe("2026-10-31");
    expect(result.start).toBe("2026-10-30T21:00:00.000Z");
    expect(result.end).toBe("2026-10-31T21:00:00.000Z");
  });
});
