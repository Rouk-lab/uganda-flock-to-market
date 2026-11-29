import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader, StatCard } from "@/components/rouk/badges";
import { TicketCard } from "./farm";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useMe } from "@/hooks/use-auth";

export const Route = createFileRoute("/_authenticated/vet")({
  head: () => ({ meta: [{ title: "Vet triage — Rouk Chicken" }, { name: "description", content: "Emergency triage queue with AI assessments." }, { property: "og:title", content: "Vet triage — Rouk Chicken" }, { property: "og:description", content: "Emergency triage queue with AI assessments." }] }),
  component: VetPage,
});

const SEV = { CRITICAL: 0, HIGH: 1, MEDIUM: 2, LOW: 3 } as Record<string, number>;

function VetPage() {
  const { data: me } = useMe();
  const canAssign = !!me?.has("admin", "field_officer");
  const { data: vets = [] } = useQuery({
    queryKey: ["vets"],
    enabled: !!me,
    queryFn: async () => (await supabase.rpc("list_vets")).data ?? [],
  });
  const [showResolved, setShowResolved] = useState(false);
  const { data: tickets = [] } = useQuery({
    queryKey: ["vet-queue"],
    queryFn: async () => {
      const { data, error } = await supabase.from("problem_tickets").select("*, batches(batch_code, bird_type, current_bird_count, farmer_id)").order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
  const open = tickets.filter((t) => t.status !== "RESOLVED").sort((a, b) => SEV[a.severity]! - SEV[b.severity]!);
  const list = showResolved ? tickets.filter((t) => t.status === "RESOLVED") : open;
  return (
    <div>
      <PageHeader title="Vet triage" sub="Most urgent first. AI assessments are preliminary — confirm before prescribing.">
        <Button variant="outline" onClick={() => setShowResolved((s) => !s)}>{showResolved ? "Show open" : "Show resolved"}</Button>
      </PageHeader>
      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <StatCard label="Open cases" value={open.length} />
        <StatCard label="Critical / high" value={open.filter((t) => SEV[t.severity]! <= 1).length} />
        <StatCard label="Resolved" value={tickets.length - open.length} />
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        {list.map((t) => (
          <TicketCard key={t.id} t={t}>
            <div className="mt-2 text-xs text-muted-foreground">Batch {t.batches?.batch_code} · {t.batches?.bird_type} · {t.batches?.current_bird_count} birds</div>
            <div className="mt-1 text-xs">Assigned vet: <span className="font-semibold">{vets.find((v) => v.id === t.assigned_vet_id)?.full_name || (t.assigned_vet_id ? (t.assigned_vet_id === me?.user.id ? "You" : "Assigned") : "Unassigned")}</span></div>
            {canAssign && t.status !== "RESOLVED" && <AssignVet ticketId={t.id} current={t.assigned_vet_id} vets={vets} />}
            {t.status !== "RESOLVED" && me?.has("vet", "admin") && <VetActions ticketId={t.id} current={t.vet_prescription} assigned={t.assigned_vet_id} />}
          </TicketCard>
        ))}
        {!list.length && <p className="text-muted-foreground">Nothing here.</p>}
      </div>
    </div>
  );
}

function AssignVet({ ticketId, current, vets }: { ticketId: string; current: string | null; vets: { id: string; full_name: string }[] }) {
  const qc = useQueryClient();
  async function assign(vetId: string) {
    const { error } = await supabase.from("problem_tickets").update({ assigned_vet_id: vetId || null, status: vetId ? "IN_PROGRESS" : "OPEN" }).eq("id", ticketId);
    if (error) { toast.error(error.message); return; }
    toast.success(vetId ? "Case assigned" : "Assignment cleared");
    qc.invalidateQueries({ queryKey: ["vet-queue"] });
  }
  return (
    <label className="mt-2 flex items-center gap-2 text-xs">
      Assign to
      <select aria-label="Assign vet" className="rounded-md border bg-background px-2 py-1 text-sm" value={current ?? ""} onChange={(e) => assign(e.target.value)}>
        <option value="">— choose a vet —</option>
        {vets.map((v) => <option key={v.id} value={v.id}>{v.full_name || "Unnamed vet"}</option>)}
      </select>
    </label>
  );
}

function VetActions({ ticketId, current, assigned }: { ticketId: string; current: string | null; assigned: string | null }) {
  const qc = useQueryClient();
  const { data: me } = useMe();
  const [rx, setRx] = useState(current ?? "");
  const [visit, setVisit] = useState("");
  async function save(resolve: boolean) {
    const { error } = await supabase.from("problem_tickets").update({
      vet_prescription: rx || null,
      field_visit_date: visit || null,
      assigned_vet_id: assigned ?? me?.user.id ?? null,
      status: resolve ? "RESOLVED" : "IN_PROGRESS",
      resolved_at: resolve ? new Date().toISOString() : null,
    }).eq("id", ticketId);
    if (error) { toast.error(error.message); return; }
    toast.success(resolve ? "Case resolved" : "Prescription sent");
    qc.invalidateQueries({ queryKey: ["vet-queue"] });
  }
  return (
    <div className="mt-3 space-y-2 border-t pt-3">
      <Textarea placeholder="Prescription / instructions for the farmer" value={rx} onChange={(e) => setRx(e.target.value)} rows={2} />
      <div className="flex flex-wrap items-center gap-2">
        <Input type="date" className="w-44" value={visit} onChange={(e) => setVisit(e.target.value)} aria-label="Field visit date" />
        <Button size="sm" onClick={() => save(false)}>Send & dispatch</Button>
        <Button size="sm" variant="outline" onClick={() => save(true)}>Resolve</Button>
      </div>
    </div>
  );
}
