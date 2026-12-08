import { describe, expect, it } from "vitest";
import { feedingGuide, planFlock, plannerEstimate } from "@/lib/planner";

describe("flock planner", () => {
  it("matches the spreadsheet for 500 birds", () => {
    const r = planFlock({ chicks: 500, chickPrice: 2500, feedKg: 1630, feedPrice: 1200, vaccinePerBird: 500, utilities: 300000, labour: 300000, transport: 100000, mortality: 0.05, wholesale: 12000, retail: 15000 });
    expect(r.total).toBe(4_156_000);
    expect(r.sold).toBeCloseTo(475);
    expect(r.wholesale.profit).toBeCloseTo(1_544_000);
    expect(r.retail.profit).toBeCloseTo(2_969_000);
  });

  it("uses midpoint feed ranges and scales them with the chick count", () => {
    const guide = feedingGuide(1000);
    expect(guide[1]?.dailyKg).toBe(22.5);
    expect(guide[1]?.weeklyKg).toBe(157.5);
    expect(guide.reduce((total, week) => total + week.weeklyKg, 0)).toBe(3185);
    expect(feedingGuide(0).every((week) => week.dailyKg === 0 && week.weeklyKg === 0)).toBe(true);
  });

  it("starts with chick cost and adds feed plus one fifth of other weekly costs", () => {
    const inputs = { chicks: 1000, chickPrice: 1500, feedKg: 0, feedPrice: 1200, vaccinePerBird: 500, utilities: 300000, labour: 300000, transport: 100000, mortality: 0.05, wholesale: 12000, retail: 15000 };
    const estimate = plannerEstimate(inputs);
    expect(estimate.guide[0]?.cost).toBe(1_500_000);
    expect(estimate.guide[1]?.cost).toBe(1_929_000);
    expect(estimate.guide.at(-1)?.cost).toBe(6_522_000);
    expect(estimate.guide.at(-1)?.cost).toBe(estimate.results.total);
  });

  it("treats empty, invalid and negative inputs as zero", () => {
    const estimate = plannerEstimate({ chicks: Number(""), chickPrice: Number("invalid"), feedKg: -1, feedPrice: -100, vaccinePerBird: 500, utilities: 300000, labour: 300000, transport: 100000, mortality: 0.05, wholesale: 12000, retail: 15000 });
    expect(estimate.feedKg).toBe(0);
    expect(estimate.results.total).toBe(700000);
    expect(estimate.guide.every((week) => Number.isFinite(week.cost))).toBe(true);
  });
});
