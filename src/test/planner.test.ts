import { describe, expect, it } from "vitest";
import { planFlock } from "@/lib/planner";

describe("flock planner", () => {
  it("matches the spreadsheet for 500 birds", () => {
    const r = planFlock({ chicks: 500, chickPrice: 2500, feedKg: 1630, feedPrice: 1200, vaccinePerBird: 500, utilities: 300000, labour: 300000, transport: 100000, mortality: 0.05, wholesale: 12000, retail: 15000 });
    expect(r.total).toBe(4_156_000);
    expect(r.sold).toBeCloseTo(475);
    expect(r.wholesale.profit).toBeCloseTo(1_544_000);
    expect(r.retail.profit).toBeCloseTo(2_969_000);
  });
});

import { costCurve as _cc, planFlock as _pf } from "@/lib/planner";
test("cost curve ends at the planner's total expenses", () => {
  const i = { chicks: 500, chickPrice: 1500, feedKg: 1630, feedPrice: 1200, vaccinePerBird: 500, utilities: 300000, labour: 300000, transport: 100000, mortality: 0.05, wholesale: 12000, retail: 15000 };
  const c = _cc(i);
  expect(c.at(-1)!.cost).toBe(_pf(i).total);
  expect(c.every((p, n) => n === 0 || p.cost > c[n - 1]!.cost)).toBe(true);
});
