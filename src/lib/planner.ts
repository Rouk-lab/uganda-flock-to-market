export type PlannerInputs = {
  chicks: number; chickPrice: number; feedKg: number; feedPrice: number; vaccinePerBird: number;
  utilities: number; labour: number; transport: number; mortality: number; wholesale: number; retail: number;
};

/** Empty, non-finite or negative quantities/costs are zero. */
export function plannerNumber(value: unknown): number {
  const number = typeof value === "number" || typeof value === "string" ? Number(value) : 0;
  return Number.isFinite(number) && number >= 0 ? number : 0;
}

export function normalizePlannerInputs(inputs: PlannerInputs): PlannerInputs {
  return Object.fromEntries(Object.entries(inputs).map(([key, value]) => [key, plannerNumber(value)])) as PlannerInputs;
}

/** Mirrors the spreadsheet's profit formulas with the supplied feed total. */
export function planFlock(inputs: PlannerInputs) {
  const i = normalizePlannerInputs(inputs);
  const chicks = i.chicks * i.chickPrice;
  const feed = i.feedKg * i.feedPrice;
  const vaccines = i.chicks * i.vaccinePerBird;
  const total = chicks + feed + vaccines + i.utilities + i.labour + i.transport;
  const sold = i.chicks * (1 - i.mortality);
  const side = (price: number) => {
    const income = sold * price;
    const profit = income - total;
    return { income, profit, perBird: sold ? profit / sold : 0, margin: income ? profit / income : 0 };
  };
  return { chicks, feed, vaccines, total, feedShare: total ? feed / total : 0, sold, breakEven: sold ? total / sold : 0, wholesale: side(i.wholesale), retail: side(i.retail) };
}

export const FEED_WEEKS = [
  { week: "Start", days: "Day 1", type: "Starter", perBird: "—", gramsMin: 0, gramsMax: 0, weight: "about 40 g" },
  { week: "1", days: "1–7", type: "Starter", perBird: "15–30 g", gramsMin: 15, gramsMax: 30, weight: "150–170 g" },
  { week: "2", days: "8–14", type: "Starter", perBird: "40–55 g", gramsMin: 40, gramsMax: 55, weight: "400–500 g" },
  { week: "3", days: "15–21", type: "Starter/Grower", perBird: "80–100 g", gramsMin: 80, gramsMax: 100, weight: "800–1,000 g" },
  { week: "4", days: "22–28", type: "Grower", perBird: "120–150 g", gramsMin: 120, gramsMax: 150, weight: "1.3–1.6 kg" },
  { week: "5", days: "29–35", type: "Grower/Finisher", perBird: "150–170 g", gramsMin: 150, gramsMax: 170, weight: "1.9–2.3 kg" },
];

/** Use the midpoint of each fixed reference range; do not round before costing. */
export function feedingGuide(count: number) {
  const chicks = plannerNumber(count);
  return FEED_WEEKS.map((week) => {
    const dailyKg = (week.gramsMin + week.gramsMax) / 2 * chicks / 1000;
    return { ...week, dailyKg, weeklyKg: dailyKg * 7 };
  });
}

/** Single source for table feed quantities, running costs and calculator totals. */
export function plannerEstimate(inputs: PlannerInputs) {
  const i = normalizePlannerInputs(inputs);
  const feed = feedingGuide(i.chicks);
  const feedKg = feed.reduce((sum, week) => sum + week.weeklyKg, 0);
  const results = planFlock({ ...i, feedKg });
  const weeklyOther = (i.chicks * i.vaccinePerBird + i.utilities + i.labour + i.transport) / 5;
  let cost = results.chicks;
  const guide = feed.map((week, n) => {
    if (n > 0) cost += week.weeklyKg * i.feedPrice + weeklyOther;
    // Avoid floating-point accumulation differences in the final row.
    if (n === feed.length - 1) cost = results.total;
    return { ...week, cost };
  });
  return { guide, feedKg, perBirdKg: i.chicks ? feedKg / i.chicks : 0, results };
}
