import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { PageHeader, Pill } from "@/components/rouk/badges";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useMe } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/orders")({
  head: () => ({
    meta: [
      { title: "Supply orders — Rouk Chicken" },
      { name: "description", content: "Request chicks, feed, vaccines, bedding and other poultry supplies." },
      { property: "og:title", content: "Supply orders — Rouk Chicken" },
      { property: "og:description", content: "Request chicks, feed, vaccines, bedding and other poultry supplies." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SupplyOrdersPage,
});

const SUPPLIES = [
  { value: "DAY_OLD_CHICKS", label: "Day-old chicks", unit: "birds", example: "Breed or supplier, if preferred" },
  { value: "STARTER_FEED", label: "Starter feed", unit: "kg", example: "Brand or feed specification" },
  { value: "GROWER_FEED", label: "Grower feed", unit: "kg", example: "Brand or feed specification" },
  { value: "FINISHER_FEED", label: "Finisher feed", unit: "kg", example: "Brand or feed specification" },
  { value: "VACCINE_MEDS", label: "Vaccines & medicine", unit: "doses", example: "Vaccine or medicine name" },
  { value: "BEDDING", label: "Bedding", unit: "bales", example: "Wood shavings, rice husks or other material" },
  { value: "BROODING_GEAR", label: "Brooding & farm equipment", unit: "items", example: "Feeders, drinkers, heaters or other equipment" },
  { value: "OTHER", label: "Other supplies", unit: "items", example: "Describe what you need" },
] as const;

const ORDER_STATUSES = ["SUBMITTED", "CONFIRMED", "READY", "COMPLETED", "CANCELLED"] as const;

function SupplyOrdersPage() {
  const { data: me, isLoading: meLoading } = useMe();
  const qc = useQueryClient();
  const [itemType, setItemType] = useState<(typeof SUPPLIES)[number]["value"]>("DAY_OLD_CHICKS");
  const [unit, setUnit] = useState("birds");
  const [submitting, setSubmitting] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const canOrder = Boolean(me?.has("farmer", "buyer"));
  const isStaff = Boolean(me?.has("admin", "field_officer"));
  const { data, isLoading } = useQuery({
    queryKey: ["supply-orders", me?.user.id],
    enabled: Boolean(me),
    queryFn: async () => {
      const { data: orders, error } = await supabase.from("supply_orders").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      const ids = [...new Set((orders ?? []).map((order) => order.requester_id))];
      const { data: profiles, error: profileError } = isStaff && ids.length
        ? await supabase.from("profiles").select("id, full_name, district").in("id", ids)
        : { data: [], error: null };
      if (profileError) throw profileError;
      return { orders: orders ?? [], people: new Map((profiles ?? []).map((profile) => [profile.id, profile])) };
    },
  });

  if (meLoading || !me) return <div className="text-muted-foreground">Loading…</div>;
  const selectedSupply = SUPPLIES.find((supply) => supply.value === itemType) ?? SUPPLIES[0]!;
  const location = [me.profile?.village, me.profile?.district].filter(Boolean).join(", ");

  async function submitOrder(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const quantity = Number(values.get("quantity"));
    const itemDescription = String(values.get("itemDescription")).trim();
    const deliveryLocation = String(values.get("deliveryLocation")).trim();
    if (!me || !Number.isFinite(quantity) || quantity <= 0 || !itemDescription || !deliveryLocation) {
      toast.error("Enter the item, a quantity above zero and a delivery location.");
      return;
    }
    setSubmitting(true);
    const { error } = await supabase.from("supply_orders").insert({
      requester_id: me.user.id,
      item_type: itemType,
      item_description: itemDescription,
      quantity,
      unit,
      preferred_date: String(values.get("preferredDate")) || null,
      delivery_location: deliveryLocation,
      notes: String(values.get("notes")).trim() || null,
    });
    setSubmitting(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    form.reset();
    setItemType("DAY_OLD_CHICKS");
    setUnit("birds");
    toast.success("Order sent to Operations");
    await qc.invalidateQueries({ queryKey: ["supply-orders"] });
  }

  async function updateStatus(orderId: string, status: string) {
    setUpdatingId(orderId);
    const { error } = await supabase.from("supply_orders").update({ status, updated_at: new Date().toISOString() }).eq("id", orderId);
    setUpdatingId(null);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Order progress updated");
    await qc.invalidateQueries({ queryKey: ["supply-orders"] });
  }

  return (
    <div className="space-y-8">
      <PageHeader title="Supply orders" sub={canOrder ? "Request the supplies you need and follow each order's progress." : "Review supply requests and update their progress."} />
      {canOrder && (
        <section className="rounded-xl border bg-card p-4 md:p-6">
          <h2 className="text-xl font-bold">Request supplies</h2>
          <p className="mt-1 text-sm text-muted-foreground">No payment is taken here. Operations will confirm availability, price and delivery with you.</p>
          <form key={me.user.id} onSubmit={submitOrder} className="mt-5 grid gap-4 md:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="supply-type">Supply category</Label>
              <Select value={itemType} onValueChange={(value) => {
                const next = SUPPLIES.find((supply) => supply.value === value);
                if (next) {
                  setItemType(next.value);
                  setUnit(next.unit);
                }
              }}>
                <SelectTrigger id="supply-type"><SelectValue /></SelectTrigger>
                <SelectContent>{SUPPLIES.map((supply) => <SelectItem key={supply.value} value={supply.value}>{supply.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="item-description">Item details</Label>
              <Input id="item-description" name="itemDescription" placeholder={selectedSupply.example} required maxLength={200} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="order-quantity">Quantity</Label>
              <Input id="order-quantity" name="quantity" type="number" min="0.01" step="0.01" inputMode="decimal" required />
            </div>
            <div className="space-y-1">
              <Label htmlFor="order-unit">Measured in</Label>
              <Select value={unit} onValueChange={setUnit}>
                <SelectTrigger id="order-unit"><SelectValue /></SelectTrigger>
                <SelectContent>{["birds", "kg", "bags", "doses", "bales", "items"].map((option) => <SelectItem key={option} value={option}>{option}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="preferred-date">Preferred delivery date (optional)</Label>
              <Input id="preferred-date" name="preferredDate" type="date" />
            </div>
            <div className="space-y-1">
              <Label htmlFor="delivery-location">Delivery location</Label>
              <Input id="delivery-location" name="deliveryLocation" defaultValue={location} placeholder="Village, district or pickup point" required maxLength={200} />
            </div>
            <div className="space-y-1 md:col-span-2">
              <Label htmlFor="order-notes">Notes (optional)</Label>
              <Textarea id="order-notes" name="notes" placeholder="Delivery instructions, preferred brand or anything else Operations should know" maxLength={1000} />
            </div>
            <div className="md:col-span-2"><Button disabled={submitting}>{submitting ? "Sending order…" : "Submit order request"}</Button></div>
          </form>
        </section>
      )}

      <section>
        <h2 className="mb-3 text-xl font-bold">{isStaff ? "All order requests" : "My order requests"}</h2>
        <div className="divide-y rounded-xl border bg-card">
          {(data?.orders ?? []).map((order) => {
            const supply = SUPPLIES.find((item) => item.value === order.item_type);
            const requester = data?.people.get(order.requester_id);
            return (
              <article key={order.id} className="p-4 text-sm">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-semibold">{order.order_code}</span>
                      <Pill value={order.status} />
                    </div>
                    <h3 className="mt-2 text-base font-semibold">{order.item_description}</h3>
                    <p className="text-muted-foreground">{supply?.label ?? "Other supplies"} · {Number(order.quantity).toLocaleString()} {order.unit}</p>
                  </div>
                  {isStaff && (
                    <div className="w-44">
                      <Label htmlFor={`status-${order.id}`} className="sr-only">Order progress</Label>
                      <Select value={order.status} disabled={updatingId === order.id} onValueChange={(status) => updateStatus(order.id, status)}>
                        <SelectTrigger id={`status-${order.id}`}><SelectValue /></SelectTrigger>
                        <SelectContent>{ORDER_STATUSES.map((status) => <SelectItem key={status} value={status}>{status.replaceAll("_", " ").toLowerCase()}</SelectItem>)}</SelectContent>
                      </Select>
                    </div>
                  )}
                </div>
                <div className="mt-3 grid gap-1 text-muted-foreground md:grid-cols-2">
                  {requester && <p>Requested by {requester.full_name || "Unnamed"}{requester.district ? ` · ${requester.district}` : ""}</p>}
                  <p>Delivery: {order.delivery_location}</p>
                  <p>Requested {new Date(order.created_at).toLocaleDateString()}</p>
                  {order.preferred_date && <p>Preferred date: {new Date(`${order.preferred_date}T00:00:00`).toLocaleDateString()}</p>}
                </div>
                {order.notes && <p className="mt-2 rounded-lg bg-secondary p-3">{order.notes}</p>}
              </article>
            );
          })}
          {!isLoading && !data?.orders.length && <p className="p-4 text-muted-foreground">No supply orders yet.</p>}
          {isLoading && <p className="p-4 text-muted-foreground">Loading orders…</p>}
        </div>
      </section>
    </div>
  );
}
