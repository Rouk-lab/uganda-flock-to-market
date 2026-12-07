import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { PageHeader, StatCard } from "@/components/rouk/badges";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ugx } from "@/lib/poultry";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { costCurve, feedingGuide, FEED_KG_PER_BIRD, planFlock, type PlannerInputs } from "@/lib/planner";

export const Route = createFileRoute("/_authenticated/planner")({
  head: () => ({ meta: [{ title: "Flock planner — Rouk Chicken" }, { name: "description", content: "Feeding guide and profit calculator for broilers." }, { property: "og:title", content: "Flock planner — Rouk Chicken" }, { property: "og:description", content: "Feeding guide and profit calculator for broilers." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Planner,
});

const FIELDS: { key: keyof PlannerInputs; label: string }[] = [
  { key: "chicks", label: "Number of chicks" },
  { key: "chickPrice", label: "Price per day-old chick (UGX)" },
  { key: "feedPrice", label: "Feed price per kg (UGX)" },
  { key: "vaccinePerBird", label: "Vaccines & medicine per bird (UGX)" },
  { key: "utilities", label: "Heat, bedding, water, power (UGX)" },
  { key: "labour", label: "Labour (UGX, 0 if you do it)" },
  { key: "transport", label: "Transport & other (UGX)" },
  { key: "mortality", label: "Birds that die (%)" },
  { key: "wholesale", label: "Wholesale price per bird (UGX)" },
  { key: "retail", label: "Retail price per bird (UGX)" },
];

function Planner() {
  const [v, setV] = useState<PlannerInputs>({ chicks: 500, chickPrice: 1500, feedKg: 0, feedPrice: 1200, vaccinePerBird: 500, utilities: 300000, labour: 300000, transport: 100000, mortality: 5, wholesale: 12000, retail: 15000 });
  const feedKg = Math.round(v.chicks * FEED_KG_PER_BIRD);
  const r = planFlock({ ...v, feedKg, mortality: v.mortality / 100 });
  const curve = costCurve({ ...v, feedKg, mortality: v.mortality / 100 });
  const guide = feedingGuide(v.chicks);
  const quantity = (n: number) => n.toLocaleString(undefined, { maximumFractionDigits: 2 });
  const pct = (n: number) => `${(n * 100).toFixed(1)}%`;
  const rows: [string, number][] = [["Day-old chicks", r.chicks], [`Feed (${feedKg.toLocaleString()} kg)`, r.feed], ["Vaccines & medicine", r.vaccines], ["Heat, bedding, water, power", v.utilities], ["Labour", v.labour], ["Transport & other", v.transport]];

  return (
    <div className="space-y-8">
      <PageHeader title="Flock planner" sub="5-week broiler feeding guide and profit calculator." />
      <section>
        <h2 className="mb-3 text-xl font-bold">Feeding guide ({quantity(v.chicks)} birds)</h2>
        <div className="overflow-x-auto rounded-xl border bg-card">
          <table className="w-full text-sm">
            <thead className="bg-muted text-left"><tr>{["Week", "Days", "Feed type", "Per bird / day", "Per day", "Per week", "Weight at end", "Total spent so far"].map((h) => <th key={h} className="p-3 font-semibold">{h}</th>)}</tr></thead>
            <tbody className="divide-y">{guide.map((w, n) => <tr key={w.week}><td className="p-3 font-semibold">{w.week}</td><td className="p-3">{w.days}</td><td className="p-3">{w.type}</td><td className="p-3">{w.perBird}</td><td className="p-3 whitespace-nowrap">{w.week === "Start" ? "—" : `about ${quantity(w.dailyKg)} kg`}</td><td className="p-3 whitespace-nowrap">{w.week === "Start" ? "—" : `about ${quantity(w.weeklyKg)} kg`}</td><td className="p-3">{w.weight}</td><td className="p-3 whitespace-nowrap">{ugx(curve[n]?.cost ?? 0)}</td></tr>)}
              <tr className="font-semibold"><td className="p-3">Total</td><td className="p-3">35 days</td><td colSpan={3} /><td className="p-3 whitespace-nowrap">about {quantity(feedKg)} kg</td><td className="p-3">1.9–2.3 kg</td><td className="p-3 whitespace-nowrap">{ugx(r.total)}</td></tr></tbody>
          </table>
        </div>
        <p className="mt-2 text-sm text-muted-foreground">Each bird eats about 3.26 kg in 5 weeks. {quantity(v.chicks)} birds weigh roughly {quantity(v.chicks * 1.9)}–{quantity(v.chicks * 2.3)} kg live at selling time, before deaths.</p>
      </section>
      <section>
        <h2 className="mb-3 text-xl font-bold">Cost vs bird weight</h2>
        <div className="h-72 rounded-xl border bg-card p-4" data-testid="cost-weight-chart">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={curve} margin={{ top: 8, right: 16, bottom: 16, left: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis dataKey="weight" type="number" domain={[0, 2.2]} tickFormatter={(n: number) => `${n} kg`} label={{ value: "Average bird weight", position: "insideBottom", offset: -8 }} />
              <YAxis tickFormatter={(n: number) => `${(n / 1_000_000).toFixed(1)}M`} width={48} />
              <Tooltip formatter={(n: number) => [ugx(n), "Total spent so far"]} labelFormatter={(w: number) => { const p = curve.find((c) => c.weight === w); return p ? `Week ${p.week} · about ${w} kg` : `${w} kg`; }} />
              <Line type="linear" dataKey="cost" stroke="var(--primary)" strokeWidth={3} dot={{ r: 5, fill: "var(--accent)", stroke: "var(--primary)" }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
        <p className="mt-2 text-sm text-muted-foreground">Uses your numbers below: chicks and vaccines on day 1, feed as the birds eat it, other costs spread over the 5 weeks.</p>
      </section>
      <section className="grid gap-6 lg:grid-cols-[320px_1fr]">
        <div className="rounded-xl border bg-card p-4">
          <h2 className="mb-3 text-xl font-bold">Your numbers</h2>
          <div className="space-y-3">{FIELDS.map((f) => (
            <div key={f.key}><Label htmlFor={f.key}>{f.label}</Label>
              <Input id={f.key} type="number" min={0} value={v[f.key]} onChange={(e) => setV({ ...v, [f.key]: Number(e.target.value) })} /></div>
          ))}</div>
        </div>
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <StatCard label="Total expenses" value={ugx(r.total)} hint={`Feed is ${pct(r.feedShare)}`} />
            <StatCard label="Profit, wholesale" value={ugx(r.wholesale.profit)} hint={`${ugx(r.wholesale.perBird)} per bird · ${pct(r.wholesale.margin)}`} />
            <StatCard label="Profit, retail" value={ugx(r.retail.profit)} hint={`${ugx(r.retail.perBird)} per bird · ${pct(r.retail.margin)}`} />
          </div>
          <div className="rounded-xl border bg-card">
            <div className="divide-y text-sm">
              {rows.map(([l, n]) => <div key={l} className="flex justify-between p-3"><span>{l}</span><span>{ugx(n)}</span></div>)}
              <div className="flex justify-between p-3 font-bold"><span>Total expenses</span><span>{ugx(r.total)}</span></div>
              <div className="flex justify-between p-3"><span>Birds sold (after deaths)</span><span>{Math.round(r.sold).toLocaleString()}</span></div>
              <div className="flex justify-between p-3"><span>Income, wholesale / retail</span><span>{ugx(r.wholesale.income)} / {ugx(r.retail.income)}</span></div>
              <div className="flex justify-between p-3 font-semibold"><span>Break-even price per bird</span><span>{ugx(r.breakEven)}</span></div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
