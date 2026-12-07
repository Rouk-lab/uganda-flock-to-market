export type PlannerInputs = {
  chicks: number; chickPrice: number; feedKg: number; feedPrice: number; vaccinePerBird: number;
  utilities: number; labour: number; transport: number; mortality: number; wholesale: number; retail: number;
};

/** Mirrors broiler_profit_calculator.xlsx (Calculator sheet). */
export function planFlock(i: PlannerInputs) {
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

/** Feed per bird, kg, for a 5-week cycle (1,630 kg per 500 birds). */
export const FEED_KG_PER_BIRD = 3.26;

export const FEED_WEEKS = [
  { week: "Start", days: "Day 1", type: "Starter", perBird: "—", per500Day: "—", per500Week: "—", weight: "about 40 g" },
  { week: "1", days: "1–7", type: "Starter", perBird: "15–30 g", per500Day: "about 11 kg", per500Week: "about 80 kg", weight: "150–170 g" },
  { week: "2", days: "8–14", type: "Starter", perBird: "40–55 g", per500Day: "about 23 kg", per500Week: "about 165 kg", weight: "400–500 g" },
  { week: "3", days: "15–21", type: "Starter/Grower", perBird: "80–100 g", per500Day: "about 46 kg", per500Week: "about 325 kg", weight: "800–1,000 g" },
  { week: "4", days: "22–28", type: "Grower", perBird: "120–150 g", per500Day: "about 71 kg", per500Week: "about 500 kg", weight: "1.3–1.6 kg" },
  { week: "5", days: "29–35", type: "Grower/Finisher", perBird: "150–170 g", per500Day: "about 80 kg", per500Week: "about 560 kg", weight: "1.9–2.3 kg" },
];

/** Scale the original approximate 500-bird feeding schedule to the planned flock. */
export function feedingGuide(chicks: number) {
  const dailyKg = [0, 11, 23, 46, 71, 80];
  const weeklyKg = [0, 80, 165, 325, 500, 560];
  return FEED_WEEKS.map((week, n) => ({
    ...week,
    dailyKg: (dailyKg[n] ?? 0) * chicks / 500,
    weeklyKg: (weeklyKg[n] ?? 0) * chicks / 500,
  }));
}

/** Cumulative feed per 500 birds (kg) and mid-range live weight (kg) at the end of each week. */
const CURVE = [
  { week: "Start", feed500: 0, weight: 0.04 },
  { week: "1", feed500: 80, weight: 0.16 },
  { week: "2", feed500: 245, weight: 0.45 },
  { week: "3", feed500: 570, weight: 0.9 },
  { week: "4", feed500: 1070, weight: 1.45 },
  { week: "5", feed500: 1630, weight: 2.1 },
];

/** Running flock cost vs bird weight: chicks + vaccines on day 1, feed as eaten, other costs spread over 5 weeks. */
export function costCurve(i: PlannerInputs) {
  const upfront = i.chicks * (i.chickPrice + i.vaccinePerBird);
  const weeklyOther = (i.utilities + i.labour + i.transport) / 5;
  return CURVE.map((c, n) => ({
    week: c.week,
    weight: c.weight,
    cost: Math.round(upfront + (c.feed500 * i.chicks / 500) * i.feedPrice + weeklyOther * n),
  }));
}
