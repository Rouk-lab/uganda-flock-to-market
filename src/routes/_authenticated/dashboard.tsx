import { createFileRoute, Navigate } from "@tanstack/react-router";
import { useMe } from "@/hooks/use-auth";
import { accountMenu } from "@/lib/account-menu";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({ meta: [{ title: "Dashboard — Rouk Chicken" }, { name: "description", content: "Your Rouk Chicken workspace." }, { property: "og:title", content: "Dashboard — Rouk Chicken" }, { property: "og:description", content: "Your Rouk Chicken workspace." }] }),
  component: Dash,
});

function Dash() {
  const { data: me, isLoading } = useMe();
  if (isLoading || !me) return <div className="text-muted-foreground">Loading…</div>;
  const menu = accountMenu(me.roles);
  if (menu === "buyer") return <Navigate to="/market" />;
  if (menu === "farmer") return <Navigate to="/farm" />;
  if (me.has("admin", "field_officer")) return <Navigate to="/admin" />;
  if (me.has("vet")) return <Navigate to="/vet" />;
  if (me.has("buyer")) return <Navigate to="/market" />;
  return <Navigate to="/farm" />;
}
