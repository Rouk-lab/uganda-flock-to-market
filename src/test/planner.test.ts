import { describe, expect, it } from "vitest";
import { costCurve, feedingGuide, planFlock } from "@/lib/planner";

describe("flock planner", () => {
  it("matches the spreadsheet for 500 birds", () => {
    const r = planFlock({ chicks: 500, chickPrice: 2500, feedKg: 1630, feedPrice: 1200, vaccinePerBird: 500, utilities: 300000, labour: 300000, transport: 100000, mortality: 0.05, wholesale: 12000, retail: 15000 });
    expect(r.total).toBe(4_156_000);
    expect(r.sold).toBeCloseTo(475);
    expect(r.wholesale.profit).toBeCloseTo(1_544_000);
    expect(r.retail.profit).toBeCloseTo(2_969_000);
  });
});

it("cost curve ends at the planner's total expenses", () => {
  const i = { chicks: 500, chickPrice: 1500, feedKg: 1630, feedPrice: 1200, vaccinePerBird: 500, utilities: 300000, labour: 300000, transport: 100000, mortality: 0.05, wholesale: 12000, retail: 15000 };
  const c = costCurve(i);
  expect(c.at(-1)?.cost).toBe(planFlock(i).total);
  expect(c.every((p, n) => n === 0 || p.cost > (c[n - 1]?.cost ?? Infinity))).toBe(true);
});

it("scales feeding quantities with the chick count", () => {
  const guide = feedingGuide(1000);
  expect(guide[1]?.dailyKg).toBe(22);
  expect(guide[1]?.weeklyKg).toBe(160);
  expect(guide.reduce((total, week) => total + week.weeklyKg, 0)).toBe(3260);
  expect(feedingGuide(0).every((week) => week.dailyKg === 0 && week.weeklyKg === 0)).toBe(true);
});

it("updates day-one and weekly expenses from the planner inputs", () => {
  const inputs = { chicks: 1000, chickPrice: 1500, feedKg: 3260, feedPrice: 1200, vaccinePerBird: 500, utilities: 300000, labour: 300000, transport: 100000, mortality: 0.05, wholesale: 12000, retail: 15000 };
  const curve = costCurve(inputs);
  expect(curve[0]?.cost).toBe(2000000);
  expect(curve[1]?.cost).toBe(2332000);
  expect(curve.at(-1)?.cost).toBe(planFlock(inputs).total);
  expect(costCurve({ ...inputs, vaccinePerBird: 600 })[0]?.cost).toBe(2100000);
});
