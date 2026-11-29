import { describe, expect, it } from "vitest";
import { batchDay, detectAnomalies, estimatePayout, loanOwed } from "@/lib/poultry";

describe("poultry rules", () => {
  it("deducts outstanding input loan from gross before MoMo payout", () => {
    expect(estimatePayout(2000, 9000, 6_500_000)).toEqual({ gross: 18_000_000, deduction: 6_500_000, net: 11_500_000 });
  });
  it("never deducts more than the gross revenue", () => {
    expect(estimatePayout(100, 9000, 5_000_000)).toEqual({ gross: 900_000, deduction: 900_000, net: 0 });
  });
  it("flags mortality above 0.5% of live birds", () => {
    expect(detectAnomalies(1000, 6, 50, [])).toContain("MORTALITY_SPIKE");
    expect(detectAnomalies(1000, 5, 50, [])).not.toContain("MORTALITY_SPIKE");
  });
  it("flags feed intake drop greater than 15% vs baseline", () => {
    expect(detectAnomalies(1000, 0, 84, [100, 100, 100])).toContain("FEED_DROP");
    expect(detectAnomalies(1000, 0, 86, [100, 100, 100])).not.toContain("FEED_DROP");
  });
  it("adds 2% interest to the input loan", () => {
    expect(loanOwed(1_000_000)).toBe(1_020_000);
    expect(loanOwed(1_000_000, 20_000)).toBe(1_000_000);
  });
  it("counts the start date as day 1", () => {
    expect(batchDay("2026-01-01", new Date(2026, 0, 1))).toBe(1);
    expect(batchDay("2026-01-01", new Date(2026, 0, 18))).toBe(18);
  });
});
