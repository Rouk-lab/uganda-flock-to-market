export const CYCLE_DAYS = 42;

export function batchDay(startDate: string, today: Date = new Date()): number {
  const start = new Date(startDate + "T00:00:00");
  const t = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.max(1, Math.floor((t.getTime() - start.getTime()) / 86400000) + 1);
}

export function ugx(n: number | null | undefined): string {
  return "UGX " + Math.round(Number(n ?? 0)).toLocaleString("en-UG");
}

/** Flat loan interest charged once per flock cycle. */
export const LOAN_INTEREST_RATE = 0.02;

/** Loan plus flat interest, minus what is already repaid. */
export function loanOwed(disbursed: number, repaid = 0) {
  return Math.max(0, Math.round(disbursed * (1 + LOAN_INTEREST_RATE)) - repaid);
}

/** Mirrors the database settlement: loan is deducted first, capped at the gross. */
export function estimatePayout(weightKg: number, pricePerKg: number, outstandingLoan: number) {
  const gross = Math.round(weightKg * pricePerKg);
  const deduction = Math.min(gross, Math.max(0, outstandingLoan));
  return { gross, deduction, net: gross - deduction };
}

/** Mirrors the database anomaly rule: mortality > 0.5% of live birds, feed < 85% of last-3-day average. */
export function detectAnomalies(liveBirds: number, mortality: number, feedKg: number, recentFeedKg: number[]) {
  const flags: string[] = [];
  if (liveBirds > 0 && mortality / liveBirds > 0.005) flags.push("MORTALITY_SPIKE");
  const recent = recentFeedKg.slice(0, 3);
  if (recent.length) {
    const avg = recent.reduce((a, b) => a + b, 0) / recent.length;
    if (avg > 0 && feedKg < avg * 0.85) flags.push("FEED_DROP");
  }
  return flags;
}

export const ITEM_LABELS: Record<string, string> = {
  DAY_OLD_CHICKS: "Day-old chicks",
  STARTER_FEED: "Starter feed",
  GROWER_FEED: "Grower feed",
  FINISHER_FEED: "Finisher feed",
  VACCINE_MEDS: "Vaccines & meds",
  BROODING_GEAR: "Brooding gear",
};
