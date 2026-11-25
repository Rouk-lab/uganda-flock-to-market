import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader, Pill } from "@/components/rouk/badges";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useMe } from "@/hooks/use-auth";

export const Route = createFileRoute("/_authenticated/profile")({
  head: () => ({ meta: [{ title: "Profile & KYC — Rouk Chicken" }, { name: "description", content: "Your identity, location and mobile money details." }, { property: "og:title", content: "Profile & KYC — Rouk Chicken" }, { property: "og:description", content: "Your identity, location and mobile money details." }] }),
  component: ProfilePage,
});

const FIELDS: [string, string, string?][] = [
  ["full_name", "Full name"], ["phone_number", "Phone"], ["national_id", "National ID (NIN)"], ["district", "District"], ["village", "Village"],
  ["momo_number", "Mobile money number"], ["gps_lat", "GPS latitude", "number"], ["gps_lng", "GPS longitude", "number"],
];

function ProfilePage() {
  const { data: me } = useMe();
  const qc = useQueryClient();
  if (!me?.profile) return <div className="text-muted-foreground">Loading…</div>;
  const p = me.profile as Record<string, unknown>;
  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const upd: Record<string, string | number | null> = {};
    for (const [k, , t] of FIELDS) { const v = String(f.get(k) ?? ""); upd[k] = v === "" ? null : t === "number" ? Number(v) : v; }
    upd["momo_provider"] = String(f.get("momo_provider"));
    upd["full_name"] = upd["full_name"] ?? "";
    const { error } = await supabase.from("profiles").update(upd as never).eq("id", me!.user.id);
    if (error) { toast.error(error.message.includes("unique") ? "That NIN or phone is already registered." : error.message); return; }
    toast.success("Profile saved");
    qc.invalidateQueries({ queryKey: ["me"] });
  }
  return (
    <div className="max-w-2xl">
      <PageHeader title="Profile & KYC" sub="Field officers verify these details before approving input credit.">
        <Pill value={me.profile.is_verified ? "RESOLVED" : "PENDING"} />
      </PageHeader>
      <form onSubmit={save} className="grid gap-4 rounded-xl border bg-card p-5 sm:grid-cols-2">
        {FIELDS.map(([k, l, t]) => (
          <div key={k} className="space-y-1"><Label htmlFor={k}>{l}</Label><Input id={k} name={k} type={t ?? "text"} step="any" defaultValue={(p[k] as string) ?? ""} /></div>
        ))}
        <div className="space-y-1"><Label htmlFor="momo_provider">Wallet</Label>
          <select id="momo_provider" name="momo_provider" defaultValue={(p["momo_provider"] as string) ?? "MTN"} className="h-9 w-full rounded-md border bg-background px-3 text-sm">
            <option value="MTN">MTN MoMo</option><option value="AIRTEL">Airtel Money</option>
          </select>
        </div>
        <div className="flex items-end">
          <Button type="button" variant="outline" className="w-full" onClick={() => navigator.geolocation?.getCurrentPosition((pos) => {
            (document.getElementById("gps_lat") as HTMLInputElement).value = pos.coords.latitude.toFixed(6);
            (document.getElementById("gps_lng") as HTMLInputElement).value = pos.coords.longitude.toFixed(6);
          }, () => toast.error("Couldn't read location"))}>Use my location</Button>
        </div>
        <Button className="sm:col-span-2">Save</Button>
      </form>
    </div>
  );
}
