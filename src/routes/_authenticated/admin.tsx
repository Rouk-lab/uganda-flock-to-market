import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader, Pill, StatCard } from "@/components/rouk/badges";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ugx } from "@/lib/poultry";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({ meta: [{ title: "Operations — Rouk Chicken" }, { name: "description", content: "KYC, batches, input credit and vouchers." }, { property: "og:title", content: "Operations — Rouk Chicken" }, { property: "og:description", content: "KYC, batches, input credit and vouchers." }] }),
  component: AdminPage,
});

const DEFAULT_INPUTS = (n: number) => [
  { item_type: "DAY_OLD_CHICKS", quantity: n, unit_cost_ugx: 1500 },
  { item_type: "STARTER_FEED", quantity: Math.ceil(n / 100), unit_cost_ugx: 145000 },
  { item_type: "GROWER_FEED", quantity: Math.ceil(n / 50), unit_cost_ugx: 140000 },
  { item_type: "VACCINE_MEDS", quantity: 1, unit_cost_ugx: Math.ceil(n * 150) },
];

function AdminPage() {
  const qc = useQueryClient();
  const { data } = useQuery({
    queryKey: ["admin"],
    queryFn: async () => {
      const [{ data: farmers }, { data: batches }, { data: fin }, { data: tx }, { data: roles }, { data: briefingState }, { data: latestBriefing }] = await Promise.all([
        supabase.from("profiles").select("*").order("created_at", { ascending: false }),
        supabase.from("batches").select("*"),
        supabase.from("financing_accounts").select("*"),
        supabase.from("input_transactions").select("*").eq("farmer_otp_verified", false),
        supabase.from("user_roles").select("user_id, role"),
        supabase.from("daily_briefing_state").select("*").single(),
        supabase.from("daily_briefing_runs").select("*").order("created_at", { ascending: false }).limit(1).maybeSingle(),
      ]);
      return { farmers: farmers ?? [], batches: batches ?? [], fin: fin ?? [], tx: tx ?? [], roles: roles ?? [], briefingState, latestBriefing };
    },
  });
  const d = data ?? { farmers: [], batches: [], fin: [], tx: [], roles: [], briefingState: null, latestBriefing: null };
  const rolesOf = (id: string) => d.roles.filter((r) => r.user_id === id).map((r) => r.role as string);
  async function toggleRole(userId: string, role: "vet" | "field_officer", has: boolean) {
    const { error } = has
      ? await supabase.from("user_roles").delete().eq("user_id", userId).eq("role", role)
      : await supabase.from("user_roles").insert({ user_id: userId, role });
    if (error) { toast.error(error.message); return; }
    toast.success(has ? `Removed ${role.replace("_", " ")} access` : `Now a ${role.replace("_", " ")} — they'll see their cases next sign-in`);
    qc.invalidateQueries({ queryKey: ["admin"] });
  }
  const disbursed = d.fin.reduce((s, f) => s + Number(f.total_disbursed_ugx), 0);
  const repaid = d.fin.reduce((s, f) => s + Number(f.total_repaid_ugx), 0);

  async function createBatch(farmerId: string, count: number) {
    const { data: b, error } = await supabase.from("batches").insert({ farmer_id: farmerId, initial_chick_count: count, current_bird_count: count }).select().single();
    if (error) { toast.error(error.message); return; }
    const inputs = DEFAULT_INPUTS(count);
    const limit = inputs.reduce((s, i) => s + i.quantity * i.unit_cost_ugx, 0);
    const { data: f, error: e2 } = await supabase.from("financing_accounts").insert({ batch_id: b.id, farmer_id: farmerId, credit_limit_ugx: limit, status: "APPROVED" }).select().single();
    if (e2) { toast.error(e2.message); return; }
    await supabase.from("input_transactions").insert(inputs.map((i) => ({ ...i, financing_id: f.id })) as never);
    toast.success(`Batch ${b.batch_code} created with ${ugx(limit)} input credit`);
    qc.invalidateQueries({ queryKey: ["admin"] });
  }
  async function redeem(id: string, otp: string) {
    const { data: ok, error } = await supabase.rpc("redeem_voucher", { _tx_id: id, _otp: otp });
    if (error || !ok) { toast.error(error?.message ?? "Wrong voucher code"); return; }
    toast.success("Voucher redeemed — items released");
    qc.invalidateQueries({ queryKey: ["admin"] });
  }

  return (
    <div className="space-y-8">
      <PageHeader title="Operations & credit" sub="KYC, batch creation, voucher release and loan recovery." />
      <div className="grid gap-3 sm:grid-cols-4">
        <StatCard label="Active batches" value={d.batches.filter((b) => ["ACTIVE", "AT_RISK", "READY_FOR_MARKET"].includes(b.status)).length} />
        <StatCard label="At risk" value={d.batches.filter((b) => b.status === "AT_RISK").length} />
        <StatCard label="Credit disbursed" value={ugx(disbursed)} />
        <StatCard label="Recovery rate" value={disbursed ? `${Math.round((repaid / disbursed) * 100)}%` : "—"} />
      </div>
      <section className="rounded-xl border bg-card p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold">Daily AI briefing</h2>
            <p className="mt-1 text-sm text-muted-foreground">Every morning at 6:00 AM Uganda time · {d.briefingState?.recipient_email ?? "Owner email"}</p>
          </div>
          <Pill value={d.briefingState?.paused_reason ? "PENDING" : "RESOLVED"} />
        </div>
        {d.briefingState?.paused_reason && <p className="mt-3 rounded-lg bg-secondary p-3 text-sm">Paused: {d.briefingState.paused_reason}</p>}
        {d.latestBriefing && <p className="mt-3 text-sm text-muted-foreground">Latest briefing: {d.latestBriefing.briefing_date} · {d.latestBriefing.status.toLowerCase()}</p>}
      </section>
      <section>
        <h2 className="mb-3 text-xl font-bold">People, roles & KYC</h2>
        <div className="divide-y rounded-xl border bg-card">
          {d.farmers.map((f) => (
            <form key={f.id} className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm" onSubmit={(e) => { e.preventDefault(); createBatch(f.id, Number(new FormData(e.currentTarget).get("n"))); }}>
              <div>
                <div className="font-semibold">{f.full_name || "Unnamed"} <Pill value={f.is_verified ? "RESOLVED" : "PENDING"} /></div>
                <div className="mt-1 flex flex-wrap gap-1">{rolesOf(f.id).map((r) => <span key={r} className="rounded bg-muted px-1.5 py-0.5 text-xs uppercase">{r.replace("_", " ")}</span>)}</div>
                <div className="text-muted-foreground">{f.district ?? "—"} · NIN {f.national_id ?? "—"} · MoMo {f.momo_number ?? "—"}</div>
              </div>
              <div className="flex gap-2">
                {(["vet", "field_officer"] as const).map((r) => { const has = rolesOf(f.id).includes(r); return (
                  <Button key={r} type="button" size="sm" variant={has ? "secondary" : "outline"} onClick={() => toggleRole(f.id, r, has)}>{has ? "Remove " : "Make "}{r === "vet" ? "vet" : "field officer"}</Button>
                ); })}
                {!f.is_verified && <Button type="button" size="sm" variant="outline" onClick={async () => { await supabase.from("profiles").update({ is_verified: true }).eq("id", f.id); qc.invalidateQueries({ queryKey: ["admin"] }); }}>Verify</Button>}
                <Input name="n" type="number" min={50} defaultValue={500} className="w-24" />
                <Button size="sm">New batch + credit</Button>
              </div>
            </form>
          ))}
        </div>
      </section>
      <section>
        <h2 className="mb-3 text-xl font-bold">Pending voucher redemptions</h2>
        <div className="divide-y rounded-xl border bg-card">
          {d.tx.map((t) => (
            <form key={t.id} className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm" onSubmit={(e) => { e.preventDefault(); redeem(t.id, String(new FormData(e.currentTarget).get("otp"))); }}>
              <div>{t.item_type.replaceAll("_", " ").toLowerCase()} · {Number(t.quantity)} · {ugx(t.total_cost_ugx)}</div>
              <div className="flex gap-2"><Input name="otp" placeholder="Farmer code" className="w-32" required /><Button size="sm">Release</Button></div>
            </form>
          ))}
          {!d.tx.length && <p className="p-4 text-muted-foreground">No pending vouchers.</p>}
        </div>
      </section>
    </div>
  );
}
