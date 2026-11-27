import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Pill, PageHeader } from "@/components/rouk/badges";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ugx } from "@/lib/poultry";
import { useMe } from "@/hooks/use-auth";
import { DistrictMap, type MapPoint } from "@/components/rouk/district-map";
import { districtCoords } from "@/lib/districts";

export const Route = createFileRoute("/_authenticated/market")({
  head: () => ({ meta: [{ title: "Market — Rouk Chicken" }, { name: "description", content: "Book harvest-ready flocks and settle on pickup." }, { property: "og:title", content: "Market — Rouk Chicken" }, { property: "og:description", content: "Book harvest-ready flocks and settle on pickup." }] }),
  component: MarketPage,
});

function MarketPage() {
  const { data: me } = useMe();
  const [district, setDistrict] = useState("");
  const { data } = useQuery({
    queryKey: ["market"],
    queryFn: async () => {
      const [{ data: batches }, { data: orders }] = await Promise.all([
        supabase.from("batches").select("*").in("status", ["ACTIVE", "AT_RISK", "READY_FOR_MARKET"]).order("expected_harvest_date"),
        supabase.from("market_orders").select("*, batches(batch_code, bird_type)").order("pickup_date"),
      ]);
      const ids = [...new Set((batches ?? []).map((b) => b.farmer_id))];
      const { data: farmers } = ids.length ? await supabase.from("profiles").select("id, full_name, district, village").in("id", ids) : { data: [] };
      return { batches: batches ?? [], orders: orders ?? [], farmers: new Map((farmers ?? []).map((f) => [f.id, f])) };
    },
  });
  const booked = new Set(data?.orders.filter((o) => o.status !== "PAID").map((o) => o.batch_id));
  const catalog = (data?.batches ?? []).filter((b) => !booked.has(b.id) && (!district || (data?.farmers.get(b.farmer_id)?.district ?? "").toLowerCase().includes(district.toLowerCase())));
  const myOrders = (data?.orders ?? []).filter((o) => o.buyer_id === me?.user.id || me?.has("admin"));
  const isBuyer = me?.has("buyer");
  const byDistrict = new Map<string, number>();
  for (const b of (data?.batches ?? []).filter((b) => !booked.has(b.id))) {
    const dn = data?.farmers.get(b.farmer_id)?.district;
    if (dn) byDistrict.set(dn, (byDistrict.get(dn) ?? 0) + 1);
  }
  const points: MapPoint[] = [...byDistrict].flatMap(([dn, n]) => {
    const c = districtCoords(dn);
    return c ? [{ lat: c[0], lng: c[1], count: n, label: `${dn}: ${n} flock${n > 1 ? "s" : ""}`, highlight: district.toLowerCase() === dn.toLowerCase(), onClick: () => setDistrict(dn) }] : [];
  });

  return (
    <div className="space-y-8">
      <PageHeader title="Market off-take" sub="Upcoming flocks by district and harvest date." >
        <Input placeholder="Filter by district" className="w-56" value={district} onChange={(e) => setDistrict(e.target.value)} />
      </PageHeader>
      <DistrictMap points={points} />
      <p className="-mt-6 text-xs text-muted-foreground">Tap a district to show only its flocks.{district && <button className="ml-2 underline" onClick={() => setDistrict("")}>Show all</button>}</p>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {catalog.map((b) => {
          const f = data?.farmers.get(b.farmer_id);
          return (
            <div key={b.id} className="rounded-xl border bg-card p-4">
              <div className="flex items-center justify-between"><span className="font-mono text-sm">{b.batch_code}</span><Pill value={b.status} /></div>
              <div className="mt-2 font-display text-2xl font-bold">{b.current_bird_count.toLocaleString()} {b.bird_type.toLowerCase()}s</div>
              <div className="text-sm text-muted-foreground">{f?.district ?? "—"}{f?.village ? `, ${f.village}` : ""} · ready {new Date(b.expected_harvest_date).toLocaleDateString()}</div>
              {b.ai_yield_prediction && <p className="mt-2 line-clamp-2 text-xs text-muted-foreground">{b.ai_yield_prediction}</p>}
              {isBuyer && <BookDialog batchId={b.id} harvest={b.expected_harvest_date} />}
            </div>
          );
        })}
        {!catalog.length && <p className="text-muted-foreground">No flocks available right now.</p>}
      </div>

      <section>
        <h2 className="mb-3 text-xl font-bold">{me?.has("admin") ? "All orders" : "My bookings"}</h2>
        <div className="divide-y rounded-xl border bg-card">
          {myOrders.map((o) => (
            <div key={o.id} className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
              <div>
                <div className="font-semibold">{o.batches?.batch_code} · {ugx(o.agreed_price_per_kg_ugx)}/kg</div>
                <div className="text-muted-foreground">Pickup {new Date(o.pickup_date).toLocaleDateString()}</div>
                {o.status === "PAID" && <div className="text-xs">Gross {ugx(o.gross_payout_ugx)} · loan {ugx(o.loan_deduction_ugx)} · farmer net {ugx(o.net_farmer_payout_ugx)} · <span className="font-mono">{o.momo_transaction_ref}</span></div>}
              </div>
              <div className="flex items-center gap-2"><Pill value={o.status} />{o.status !== "PAID" && <SettleDialog orderId={o.id} />}</div>
            </div>
          ))}
          {!myOrders.length && <p className="p-4 text-muted-foreground">No bookings yet.</p>}
        </div>
      </section>
    </div>
  );
}

function BookDialog({ batchId, harvest }: { batchId: string; harvest: string }) {
  const qc = useQueryClient();
  const { data: me } = useMe();
  const [open, setOpen] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const { error } = await supabase.from("market_orders").insert({ batch_id: batchId, buyer_id: me!.user.id, agreed_price_per_kg_ugx: Number(f.get("price")), pickup_date: String(f.get("date")) });
    if (error) { toast.error(error.message); return; }
    toast.success("Contract locked");
    setOpen(false);
    qc.invalidateQueries({ queryKey: ["market"] });
  }
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button className="mt-3 w-full">Book flock</Button></DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Lock off-take contract</DialogTitle></DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <div className="space-y-1"><Label htmlFor="price">Price per kg (UGX)</Label><Input id="price" name="price" type="number" defaultValue={9000} min={1} required /></div>
          <div className="space-y-1"><Label htmlFor="date">Pickup date</Label><Input id="date" name="date" type="date" defaultValue={harvest} required /></div>
          <Button className="w-full">Confirm booking</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function SettleDialog({ orderId }: { orderId: string }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const { data, error } = await supabase.rpc("settle_market_order", { _order_id: orderId, _birds: Number(f.get("birds")), _weight_kg: Number(f.get("kg")) });
    if (error) { toast.error(error.message); return; }
    toast.success(`Settled. ${ugx(data.net_farmer_payout_ugx)} payout recorded for farmer (ref ${data.momo_transaction_ref})`);
    setOpen(false);
    qc.invalidateQueries();
  }
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button size="sm">Weigh & pay</Button></DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Pickup weight verification</DialogTitle></DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <div className="space-y-1"><Label htmlFor="birds">Birds collected</Label><Input id="birds" name="birds" type="number" min={1} required /></div>
          <div className="space-y-1"><Label htmlFor="kg">Total live weight (kg)</Label><Input id="kg" name="kg" type="number" step="0.1" min={0.1} required /></div>
          <p className="text-xs text-muted-foreground">Outstanding input credit is deducted automatically; the rest goes to the farmer's mobile money wallet.</p>
          <Button className="w-full">Confirm & settle</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
