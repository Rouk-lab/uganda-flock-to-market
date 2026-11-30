import { z } from "zod";

export const briefingMetricsSchema = z.object({
  sales: z.object({
    orders: z.number(),
    gross_ugx: z.number(),
    loan_deductions_ugx: z.number(),
    net_farmer_payouts_ugx: z.number(),
  }),
  bookings: z.object({ orders: z.number(), scheduled: z.number() }),
  open_cases: z.object({
    count: z.number(),
    critical_or_high: z.number(),
    urgent: z.array(z.object({ severity: z.string(), symptoms: z.string(), created_at: z.string() })).max(10),
  }),
  pending_vouchers: z.object({ count: z.number(), total_cost_ugx: z.number() }),
  at_risk_batches: z.number(),
});

export const briefingResultSchema = z.object({
  subject: z.string().min(5).max(100),
  summary: z.string().min(20).max(1200),
  priorities: z.array(z.string().min(3).max(180)).max(3),
});

export type BriefingMetrics = z.infer<typeof briefingMetricsSchema>;
export type BriefingResult = z.infer<typeof briefingResultSchema>;

export function ugandaBriefingWindow(now: Date) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Kampala",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const value = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value;
  const todayUtc = Date.UTC(Number(value("year")), Number(value("month")) - 1, Number(value("day")));
  const today = new Date(todayUtc).toISOString().slice(0, 10);
  const briefingDate = new Date(todayUtc - 86400000).toISOString().slice(0, 10);
  return {
    briefingDate,
    start: new Date(`${briefingDate}T00:00:00+03:00`).toISOString(),
    end: new Date(`${today}T00:00:00+03:00`).toISOString(),
  };
}
