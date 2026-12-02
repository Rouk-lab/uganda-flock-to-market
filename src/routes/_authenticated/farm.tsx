import { DistrictMap, type MapPoint } from "@/components/rouk/district-map";
import { districtCoords } from "@/lib/districts";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, Camera, Sparkles, Syringe } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { submitProblemReport, predictHarvestYield } from "@/lib/ai.functions";
import { batchDay, CYCLE_DAYS, estimatePayout, ITEM_LABELS, loanOwed, ugx } from "@/lib/poultry";
import { Pill, PageHeader, StatCard } from "@/components/rouk/badges";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Progress } from "@/components/ui/progress";
import { useMe } from "@/hooks/use-auth";

export const Route = createFileRoute("/_authenticated/farm")({
  head: () => ({ meta: [{ title: "My farm — Rouk Chicken" }, { name: "description", content: "Track your flock from Day 1 to harvest." }, { property: "og:title", content: "My farm — Rouk Chicken" }, { property: "og:description", content: "Track your flock from Day 1 to harvest." }] }),
  component: FarmPage,
});

function FarmPage() {
  const { data: me } = useMe();
  const { data: batches = [], isLoading } = useQuery({
    queryKey: ["my-batches", me?.user.id],
    enabled: !!me,
    queryFn: async () => {
      const { data, error } = await supabase.from("batches").select("*").eq("farmer_id", me!.user.id).order("start_date", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
  const [selected, setSelected] = useState<string | null>(null);
  useEffect(() => {
    if (!selected && batches[0]) setSelected(batches[0].id);
  }, [batches, selected]);
  const batch = batches.find((b) => b.id === selected);

  if (isLoading) return <div className="text-muted-foreground">Loading your flock…</div>;
  if (!batches.length)
    return (
      <div>
        <PageHeader title="My farm" />
        <div className="rounded-2xl border border-dashed bg-card p-10 text-center">
          <h2 className="text-xl font-bold">No batch yet</h2>
          <p className="mx-auto mt-2 max-w-md text-muted-foreground">
            Your field officer creates your first batch and input credit after verifying your KYC. Complete your profile so they can approve you.
          </p>
        </div>
      </div>
    );

  return (
    <div>
      <PageHeader title="My farm" sub="Daily care, problems, credit and harvest in one place.">
        {batches.length > 1 && (
          <Select value={selected ?? ""} onValueChange={setSelected}>
            <SelectTrigger className="w-56"><SelectValue /></SelectTrigger>
            <SelectContent>
              {batches.map((b) => <SelectItem key={b.id} value={b.id}>{b.batch_code} · {b.bird_type}</SelectItem>)}
            </SelectContent>
          </Select>
        )}
      </PageHeader>
      {batch && <BatchView batch={batch} />}
      <NearbyBuyers />
    </div>
  );
}

type Batch = NonNullable<Awaited<ReturnType<typeof loadBatch>>>;
async function loadBatch(id: string) {
  const { data } = await supabase.from("batches").select("*").eq("id", id).single();
  return data;
}

function BatchView({ batch }: { batch: Batch }) {
  const qc = useQueryClient();
  const day = batchDay(batch.start_date);
  const { data: vax = [] } = useQuery({
    queryKey: ["vax", batch.id],
    queryFn: async () => (await supabase.from("vaccination_schedules").select("*").eq("batch_id", batch.id).order("scheduled_date")).data ?? [],
  });
  const next = vax.find((v) => !v.is_completed);
  const daysToVax = next ? Math.round((new Date(next.scheduled_date + "T00:00:00").getTime() - new Date(new Date().toDateString()).getTime()) / 86400000) : null;
  const survival = Math.round((batch.current_bird_count / batch.initial_chick_count) * 1000) / 10;

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-sidebar p-6 text-sidebar-foreground">
        <div className="flex flex-wrap items-center gap-3 text-sm opacity-80">
          {batch.batch_code} · {batch.bird_type} <Pill value={batch.status} />
        </div>
        <div className="mt-2 font-display text-5xl font-extrabold">
          Day {Math.min(day, 99)} <span className="text-2xl opacity-50">of {CYCLE_DAYS}</span>
        </div>
        <Progress value={Math.min(100, (day / CYCLE_DAYS) * 100)} className="mt-4 h-2 bg-sidebar-accent [&>div]:bg-sidebar-primary" />
        <div className="mt-2 text-sm opacity-70">Harvest expected {new Date(batch.expected_harvest_date).toLocaleDateString()}</div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard label="Birds alive" value={batch.current_bird_count.toLocaleString()} hint={`${survival}% survival of ${batch.initial_chick_count}`} />
        <StatCard
          label="Next vaccine"
          value={next ? (daysToVax! < 0 ? `Overdue ${-daysToVax!}d` : daysToVax === 0 ? "Today" : `In ${daysToVax}d`) : "All done"}
          hint={next ? `${next.vaccine_name} · ${next.administration_method}` : undefined}
        />
        <StatCard label="AI harvest forecast" value={<YieldButton batchId={batch.id} />} hint={batch.ai_yield_prediction ?? "Uses your daily logs"} />
      </div>

      <Tabs defaultValue="log">
        <TabsList className="flex h-auto flex-wrap">
          <TabsTrigger value="log">Daily log</TabsTrigger>
          <TabsTrigger value="sos" className="gap-1"><AlertTriangle className="size-4" /> Report a problem</TabsTrigger>
          <TabsTrigger value="vax">Vaccines</TabsTrigger>
          <TabsTrigger value="credit">Input credit</TabsTrigger>
          <TabsTrigger value="harvest">Harvest & market</TabsTrigger>
        </TabsList>
        <TabsContent value="log"><DailyLog batch={batch} day={day} /></TabsContent>
        <TabsContent value="sos"><ProblemReport batchId={batch.id} /></TabsContent>
        <TabsContent value="vax">
          <div className="divide-y rounded-xl border bg-card">
            {vax.map((v) => (
              <div key={v.id} className="flex items-center justify-between gap-3 p-4">
                <div className="flex items-center gap-3">
                  <Syringe className="size-5 text-primary" />
                  <div>
                    <div className="font-semibold">{v.vaccine_name}</div>
                    <div className="text-sm text-muted-foreground">{v.administration_method} · {new Date(v.scheduled_date).toLocaleDateString()}</div>
                  </div>
                </div>
                {v.is_completed ? <Pill value="RESOLVED" /> : (
                  <Button size="sm" variant="outline" onClick={async () => {
                    await supabase.from("vaccination_schedules").update({ is_completed: true, completed_at: new Date().toISOString() }).eq("id", v.id);
                    qc.invalidateQueries({ queryKey: ["vax", batch.id] });
                  }}>Mark given</Button>
                )}
              </div>
            ))}
          </div>
        </TabsContent>
        <TabsContent value="credit"><CreditLedger batchId={batch.id} /></TabsContent>
        <TabsContent value="harvest"><HarvestTab batch={batch} /></TabsContent>
      </Tabs>
    </div>
  );
}

function YieldButton({ batchId }: { batchId: string }) {
  const qc = useQueryClient();
  const fn = useServerFn(predictHarvestYield);
  const m = useMutation({
    mutationFn: () => fn({ data: { batchId } }),
    onSuccess: (r) => {
      if (r.error) toast.error(r.error);
      else qc.invalidateQueries({ queryKey: ["my-batches"] });
    },
    onError: (e) => toast.error(e.message),
  });
  return (
    <Button size="sm" variant="secondary" className="gap-1" disabled={m.isPending} onClick={() => m.mutate()}>
      <Sparkles className="size-4" /> {m.isPending ? "Thinking…" : "Predict"}
    </Button>
  );
}

function DailyLog({ batch, day }: { batch: Batch; day: number }) {
  const qc = useQueryClient();
  const { data: logs = [] } = useQuery({
    queryKey: ["logs", batch.id],
    queryFn: async () => (await supabase.from("daily_logs").select("*").eq("batch_id", batch.id).order("day_number", { ascending: false })).data ?? [],
  });
  const today = logs.find((l) => l.day_number === day);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const num = (k: string) => (f.get(k) === "" ? null : Number(f.get(k)));
    const { data, error } = await supabase
      .from("daily_logs")
      .insert({
        batch_id: batch.id,
        day_number: day,
        mortality_count: num("mortality") ?? 0,
        feed_used_kg: (num("feed_bags") ?? 0) * 50,
        water_intake_liters: num("water"),
        avg_weight_grams: num("weight"),
        notes: String(f.get("notes") || "") || null,
      })
      .select()
      .single();
    if (error) { toast.error(error.message); return; }
    if (data.anomaly_flags.length) toast.warning(`Anomaly detected: ${data.anomaly_flags.join(", ").replaceAll("_", " ").toLowerCase()}. Consider reporting a problem.`);
    else toast.success("Day logged");
    qc.invalidateQueries({ queryKey: ["logs", batch.id] });
    qc.invalidateQueries({ queryKey: ["my-batches"] });
  }
  return (
    <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
      <form onSubmit={submit} className="space-y-3 rounded-xl border bg-card p-4">
        <h3 className="font-bold">Day {day} log</h3>
        {today ? <p className="text-sm text-muted-foreground">Today is already logged. See you tomorrow!</p> : (
          <>
            <div className="grid grid-cols-2 gap-3">
              <NumField name="mortality" label="Birds died" defaultValue="0" required />
              <NumField name="feed_bags" label="Feed bags (50kg)" step="0.1" required />
              <NumField name="water" label="Water (litres)" step="0.1" />
              <NumField name="weight" label="Avg weight (g)" />
            </div>
            <div className="space-y-1"><Label htmlFor="notes">Notes</Label><Textarea id="notes" name="notes" rows={2} /></div>
            <Button className="w-full">Save log</Button>
          </>
        )}
      </form>
      <div className="overflow-x-auto rounded-xl border bg-card">
        <table className="w-full text-sm">
          <thead className="bg-muted text-left text-muted-foreground"><tr>{["Day", "Died", "Feed kg", "Water L", "Weight g", "Flags"].map((h) => <th key={h} className="p-3 font-medium">{h}</th>)}</tr></thead>
          <tbody>
            {logs.map((l) => (
              <tr key={l.id} className="border-t">
                <td className="p-3 font-semibold">{l.day_number}</td>
                <td className="p-3">{l.mortality_count}</td>
                <td className="p-3">{Number(l.feed_used_kg)}</td>
                <td className="p-3">{l.water_intake_liters ?? "—"}</td>
                <td className="p-3">{l.avg_weight_grams ?? "—"}</td>
                <td className="p-3 space-x-1">{l.anomaly_flags.map((f) => <Pill key={f} value={f} />)}</td>
              </tr>
            ))}
            {!logs.length && <tr><td colSpan={6} className="p-6 text-center text-muted-foreground">No logs yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function NumField({ name, label, ...rest }: { name: string; label: string } & React.ComponentProps<typeof Input>) {
  return <div className="space-y-1"><Label htmlFor={name}>{label}</Label><Input id={name} name={name} type="number" min={0} inputMode="decimal" {...rest} /></div>;
}

const SYMPTOMS = ["Sudden deaths", "Gasping / sneezing", "Twisted neck", "Green or white diarrhoea", "Bloody droppings", "Swollen eyes/face", "Not eating", "Huddling / cold", "Panting / heat", "Lameness", "Ruffled feathers"];

function fileToDataUrl(file: File, max = 1024): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const s = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = img.width * s; c.height = img.height * s;
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      resolve(c.toDataURL("image/jpeg", 0.8));
    };
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}

function ProblemReport({ batchId }: { batchId: string }) {
  const qc = useQueryClient();
  const fn = useServerFn(submitProblemReport);
  const [picked, setPicked] = useState<string[]>([]);
  const [category, setCategory] = useState<"DISEASE" | "FEED_SHORTAGE" | "EQUIPMENT_BROODING" | "WATER" | "OTHER">("DISEASE");
  const [details, setDetails] = useState("");
  const [photo, setPhoto] = useState<string | null>(null);
  const { data: tickets = [] } = useQuery({
    queryKey: ["tickets", batchId],
    queryFn: async () => (await supabase.from("problem_tickets").select("*").eq("batch_id", batchId).order("created_at", { ascending: false })).data ?? [],
  });
  const m = useMutation({
    mutationFn: () => fn({ data: { batchId, category, symptoms: [picked.join(", "), details].filter(Boolean).join(". "), imageDataUrl: photo } }),
    onSuccess: (r) => {
      if (r.aiError) toast.warning(`Report sent to vet. ${r.aiError}`);
      else toast.success("AI triage ready — vet notified");
      setPicked([]); setDetails(""); setPhoto(null);
      qc.invalidateQueries({ queryKey: ["tickets", batchId] });
    },
    onError: (e) => toast.error(e.message),
  });
  return (
    <div className="grid gap-6 lg:grid-cols-[400px_1fr]">
      <div className="space-y-3 rounded-xl border bg-card p-4">
        <h3 className="font-bold">What's wrong?</h3>
        <Select value={category} onValueChange={(v) => setCategory(v as typeof category)}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>
            {[["DISEASE", "Sick / dying birds"], ["FEED_SHORTAGE", "Feed shortage"], ["EQUIPMENT_BROODING", "Brooder / equipment"], ["WATER", "Water problem"], ["OTHER", "Other"]].map(([v, l]) => <SelectItem key={v} value={v!}>{l}</SelectItem>)}
          </SelectContent>
        </Select>
        <div className="flex flex-wrap gap-2">
          {SYMPTOMS.map((s) => (
            <button type="button" key={s} onClick={() => setPicked((p) => (p.includes(s) ? p.filter((x) => x !== s) : [...p, s]))}
              className={`rounded-full border px-3 py-1 text-sm ${picked.includes(s) ? "border-primary bg-primary text-primary-foreground" : "bg-background"}`}>{s}</button>
          ))}
        </div>
        <Textarea placeholder="Describe what you see: how many birds, since when…" value={details} onChange={(e) => setDetails(e.target.value)} rows={3} />
        <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-dashed p-3 text-sm text-muted-foreground">
          <Camera className="size-4" /> {photo ? "Photo attached ✓" : "Add a photo of sick birds"}
          <input type="file" accept="image/*" capture="environment" className="hidden" onChange={async (e) => {
            const f = e.target.files?.[0]; if (f) setPhoto(await fileToDataUrl(f));
          }} />
        </label>
        {photo && <img src={photo} alt="Attached" className="h-28 rounded-lg object-cover" />}
        <Button className="w-full" variant="destructive" disabled={m.isPending || (!picked.length && details.length < 3)} onClick={() => m.mutate()}>
          {m.isPending ? "AI vet is assessing…" : "Send SOS"}
        </Button>
      </div>
      <div className="space-y-3">
        {tickets.map((t) => <TicketCard key={t.id} t={t} />)}
        {!tickets.length && <p className="text-muted-foreground">No problems reported for this batch.</p>}
      </div>
    </div>
  );
}

export function TicketCard({ t, children }: { t: { id: string; category: string; severity: string; status: string; symptoms: string; ai_diagnosis_summary: string | null; ai_first_aid: string | null; vet_prescription: string | null; field_visit_date: string | null; created_at: string }; children?: React.ReactNode }) {
  return (
    <div className="rounded-xl border bg-card p-4">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <Pill value={t.severity} /> <Pill value={t.status} />
        <span className="text-muted-foreground">{t.category.replaceAll("_", " ").toLowerCase()} · {new Date(t.created_at).toLocaleString()}</span>
      </div>
      <p className="mt-2 text-sm"><span className="font-semibold">Reported:</span> {t.symptoms}</p>
      {t.ai_diagnosis_summary && (
        <div className="mt-3 rounded-lg bg-secondary p-3 text-sm">
          <div className="mb-1 flex items-center gap-1 font-semibold"><Sparkles className="size-4" /> AI preliminary assessment</div>
          <p className="whitespace-pre-line">{t.ai_diagnosis_summary}</p>
          {t.ai_first_aid && <><div className="mt-2 font-semibold">Do this now</div><p className="whitespace-pre-line">{t.ai_first_aid}</p></>}
        </div>
      )}
      {t.vet_prescription && <div className="mt-3 rounded-lg border border-primary/40 p-3 text-sm"><div className="font-semibold text-primary">Vet prescription</div><p className="whitespace-pre-line">{t.vet_prescription}</p></div>}
      {t.field_visit_date && <p className="mt-2 text-sm text-muted-foreground">Field visit: {new Date(t.field_visit_date).toLocaleDateString()}</p>}
      {children}
    </div>
  );
}

function CreditLedger({ batchId }: { batchId: string }) {
  const { data } = useQuery({
    queryKey: ["fin", batchId],
    queryFn: async () => {
      const { data: acc } = await supabase.from("financing_accounts").select("*").eq("batch_id", batchId).maybeSingle();
      if (!acc) return null;
      const { data: tx } = await supabase.from("input_transactions").select("*").eq("financing_id", acc.id).order("created_at");
      const { data: b } = await supabase.from("batches").select("batch_code").eq("id", batchId).maybeSingle();
      return { acc, tx: tx ?? [], code: b?.batch_code ?? "" };
    },
  });
  if (!data) return <p className="text-muted-foreground">No input financing on this batch.</p>;
  const { acc, tx } = data;
  const projected = tx.reduce((s, t) => s + Number(t.total_cost_ugx), 0);
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-4">
        <StatCard label="Credit limit" value={ugx(acc.credit_limit_ugx)} hint={<Pill value={acc.status} />} />
        <StatCard label="Received" value={ugx(acc.total_disbursed_ugx)} />
        <StatCard label="Repaid" value={ugx(acc.total_repaid_ugx)} />
        <StatCard label="Projected loan" value={ugx(projected - Number(acc.total_repaid_ugx))} />
      </div>
      <RepayLoan owed={loanOwed(Number(acc.total_disbursed_ugx), Number(acc.total_repaid_ugx))} reference={data.code} />
      <div className="divide-y rounded-xl border bg-card">
        {tx.map((t) => (
          <div key={t.id} className="flex flex-wrap items-center justify-between gap-2 p-4 text-sm">
            <div>
              <div className="font-semibold">{ITEM_LABELS[t.item_type]}</div>
              <div className="text-muted-foreground">{Number(t.quantity)} × {ugx(t.unit_cost_ugx)}</div>
            </div>
            <div className="text-right">
              <div className="font-semibold">{ugx(t.total_cost_ugx)}</div>
              {t.farmer_otp_verified ? <Pill value="RESOLVED" className="mt-1" /> : (
                <div className="mt-1 text-xs">Voucher code: <span className="rounded bg-accent px-2 py-0.5 font-mono font-bold text-accent-foreground">{t.voucher_otp}</span></div>
              )}
            </div>
          </div>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">Show the voucher code to the warehouse officer only when you collect the items.</p>
    </div>
  );
}

function HarvestTab({ batch }: { batch: Batch }) {
  const { data } = useQuery({
    queryKey: ["harvest", batch.id],
    queryFn: async () => {
      const [{ data: orders }, { data: acc }] = await Promise.all([
        supabase.from("market_orders").select("*").eq("batch_id", batch.id).order("created_at", { ascending: false }),
        supabase.from("financing_accounts").select("*").eq("batch_id", batch.id).maybeSingle(),
      ]);
      return { orders: orders ?? [], owed: acc ? Number(acc.total_disbursed_ugx) - Number(acc.total_repaid_ugx) : 0 };
    },
  });
  const order = data?.orders[0];
  const [kg, setKg] = useState(2.0);
  const [price, setPrice] = useState(Number(order?.agreed_price_per_kg_ugx ?? 9000));
  useEffect(() => { if (order) setPrice(Number(order.agreed_price_per_kg_ugx)); }, [order]);
  const est = estimatePayout(kg * batch.current_bird_count, price, data?.owed ?? 0);
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="rounded-xl border bg-card p-4">
        <h3 className="font-bold">Off-take</h3>
        {order ? (
          <div className="mt-3 space-y-1 text-sm">
            <div className="flex items-center gap-2">Status <Pill value={order.status} /></div>
            <div>Pickup: {new Date(order.pickup_date).toLocaleDateString()}</div>
            <div>Agreed price: {ugx(order.agreed_price_per_kg_ugx)} / kg</div>
            {order.status === "PAID" && (
              <div className="mt-3 rounded-lg bg-success/10 p-3">
                <div>Gross: {ugx(order.gross_payout_ugx)} ({Number(order.total_weight_kg)} kg, {order.actual_birds_collected} birds)</div>
                <div>Loan deducted: {ugx(order.loan_deduction_ugx)}</div>
                <div className="font-bold">Sent to MoMo: {ugx(order.net_farmer_payout_ugx)}</div>
                <div className="font-mono text-xs">Ref {order.momo_transaction_ref}</div>
              </div>
            )}
          </div>
        ) : <p className="mt-2 text-sm text-muted-foreground">No buyer booked yet. Your batch appears in the market catalog as harvest approaches.</p>}
      </div>
      <div className="rounded-xl border bg-card p-4">
        <h3 className="font-bold">Estimated net payout</h3>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <div className="space-y-1"><Label>Avg weight (kg/bird)</Label><Input type="number" step="0.1" value={kg} onChange={(e) => setKg(Number(e.target.value))} /></div>
          <div className="space-y-1"><Label>Price (UGX/kg)</Label><Input type="number" value={price} onChange={(e) => setPrice(Number(e.target.value))} /></div>
        </div>
        <div className="mt-4 space-y-1 text-sm">
          <div className="flex justify-between"><span>Gross ({batch.current_bird_count} birds)</span><span>{ugx(est.gross)}</span></div>
          <div className="flex justify-between text-destructive"><span>Input loan deduction</span><span>− {ugx(est.deduction)}</span></div>
          <div className="flex justify-between border-t pt-2 font-display text-xl font-bold"><span>Net to MoMo</span><span>{ugx(est.net)}</span></div>
        </div>
      </div>
    </div>
  );
}

function NearbyBuyers() {
  const { data: me } = useMe();
  const { data: buyers = [] } = useQuery({
    queryKey: ["buyer-locations"],
    queryFn: async () => (await supabase.rpc("list_buyer_locations")).data ?? [],
  });
  const home = districtCoords(me?.profile?.district);
  const pts = buyers.flatMap((b) => {
    const c = b.gps_lat != null && b.gps_lng != null ? [Number(b.gps_lat), Number(b.gps_lng)] as [number, number] : districtCoords(b.district);
    return c ? [{ lat: c[0], lng: c[1], label: `${b.full_name || "Buyer"} · ${b.district ?? ""}`, dist: home ? kmBetween(home, c) : null }] : [];
  }).sort((a, b) => (a.dist ?? 1e9) - (b.dist ?? 1e9));
  const points: MapPoint[] = [...pts, ...(home ? [{ lat: home[0], lng: home[1], label: "Your farm", highlight: true }] : [])];
  return (
    <section className="mt-10">
      <h2 className="mb-3 text-xl font-bold">Buyers near you</h2>
      <DistrictMap points={points} className="h-72 w-full overflow-hidden rounded-xl border" />
      {!home && <p className="mt-2 text-sm text-muted-foreground">Add your district in Profile to see distances.</p>}
      <ul className="mt-3 divide-y rounded-xl border bg-card text-sm">
        {pts.slice(0, 8).map((p, i) => <li key={i} className="flex justify-between p-3"><span>{p.label}</span>{p.dist != null && <span className="text-muted-foreground">{Math.round(p.dist)} km</span>}</li>)}
        {!pts.length && <li className="p-3 text-muted-foreground">No buyers with a known district yet.</li>}
      </ul>
    </section>
  );
}

function kmBetween(a: [number, number], b: [number, number]) {
  const r = Math.PI / 180, dLat = (b[0] - a[0]) * r, dLng = (b[1] - a[1]) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dLng / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

const REPAY_CHANNELS = [
  { name: "MTN Mobile Money", number: "+256 785 728 357", steps: "Dial *165# → Payments → enter the number below" },
  { name: "Airtel Money", number: "+256 755 963 466", steps: "Dial *185# → Payments → enter the number below" },
];

function RepayLoan({ owed, reference }: { owed: number; reference: string }) {
  if (owed <= 0) return <p className="rounded-xl border bg-card p-4 text-sm">Your input loan is fully repaid. Thank you!</p>;
  return (
    <section className="rounded-xl border bg-card p-4">
      <h3 className="text-lg font-bold">Repay your loan</h3>
      <p className="mt-1 text-sm text-muted-foreground">
        You owe <span className="font-semibold text-foreground">{ugx(owed)}</span> including 2% interest. Pay any amount early, or it is taken from your sale when buyers collect your birds.
      </p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {REPAY_CHANNELS.map((c) => (
          <div key={c.name} className="rounded-lg bg-secondary p-3 text-sm">
            <div className="font-semibold">{c.name}</div>
            <div className="text-muted-foreground">{c.steps}</div>
            <div className="mt-1">Pay to: <span className="font-mono font-bold">{c.number}</span></div>
          </div>
        ))}
      </div>
      <p className="mt-3 text-sm">Use your batch code <span className="rounded bg-accent px-2 py-0.5 font-mono font-bold text-accent-foreground">{reference || "—"}</span> as the reference, then show the payment message to your field officer so it can be recorded.</p>
    </section>
  );
}
