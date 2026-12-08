import { cn } from "@/lib/utils";

const tone: Record<string, string> = {
  ACTIVE: "bg-success/15 text-success",
  AT_RISK: "bg-destructive/15 text-destructive",
  READY_FOR_MARKET: "bg-accent text-accent-foreground",
  HARVESTED: "bg-secondary text-secondary-foreground",
  CLOSED: "bg-muted text-muted-foreground",
  LOW: "bg-success/15 text-success",
  MEDIUM: "bg-warning/20 text-warning-foreground",
  HIGH: "bg-destructive/15 text-destructive",
  CRITICAL: "bg-destructive text-destructive-foreground",
  OPEN: "bg-warning/20 text-warning-foreground",
  IN_PROGRESS: "bg-accent text-accent-foreground",
  RESOLVED: "bg-success/15 text-success",
  PENDING: "bg-muted text-muted-foreground",
  APPROVED: "bg-accent text-accent-foreground",
  REPAID: "bg-success/15 text-success",
  SCHEDULED: "bg-accent text-accent-foreground",
  COLLECTED: "bg-warning/20 text-warning-foreground",
  PAID: "bg-success/15 text-success",
  MORTALITY_SPIKE: "bg-destructive/15 text-destructive",
  FEED_DROP: "bg-warning/20 text-warning-foreground",
  SUBMITTED: "bg-accent text-accent-foreground",
  CONFIRMED: "bg-accent text-accent-foreground",
  READY: "bg-success/15 text-success",
  COMPLETED: "bg-success/15 text-success",
  CANCELLED: "bg-muted text-muted-foreground",
};

export function Pill({ value, className }: { value: string; className?: string }) {
  return (
    <span className={cn("inline-flex rounded-full px-2 py-0.5 text-xs font-semibold", tone[value] ?? "bg-muted text-muted-foreground", className)}>
      {value.replaceAll("_", " ").toLowerCase()}
    </span>
  );
}

export function StatCard({ label, value, hint }: { label: string; value: React.ReactNode; hint?: React.ReactNode }) {
  return (
    <div className="rounded-xl border bg-card p-4">
      <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className="mt-1 font-display text-2xl font-bold">{value}</div>
      {hint && <div className="mt-1 text-xs text-muted-foreground">{hint}</div>}
    </div>
  );
}

export function PageHeader({ title, sub, children }: { title: string; sub?: string; children?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-3xl font-extrabold">{title}</h1>
        {sub && <p className="text-muted-foreground">{sub}</p>}
      </div>
      {children}
    </div>
  );
}
