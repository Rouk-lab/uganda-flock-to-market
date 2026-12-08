import { createFileRoute, Link, Outlet, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { useMe, type Role } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Bird, Calculator, LogOut, PackagePlus, ShieldCheck, Stethoscope, Store, User } from "lucide-react";
import logoAsset from "@/assets/rouk-logo.png.asset.json";
import { SLOGAN } from "@/lib/brand";
import { accountMenu } from "@/lib/account-menu";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/auth" });
  },
  component: Shell,
});

const NAV: { to: "/farm" | "/planner" | "/orders" | "/vet" | "/admin" | "/market" | "/profile"; label: string; icon: typeof Bird; roles: Role[] | null }[] = [
  { to: "/farm", label: "My farm", icon: Bird, roles: ["farmer"] },
  { to: "/planner", label: "Flock planner", icon: Calculator, roles: ["farmer", "admin", "field_officer"] },
  { to: "/orders", label: "Orders", icon: PackagePlus, roles: ["farmer", "buyer", "admin", "field_officer"] },
  { to: "/vet", label: "Vet triage", icon: Stethoscope, roles: ["vet", "admin", "field_officer"] },
  { to: "/admin", label: "Operations", icon: ShieldCheck, roles: ["admin", "field_officer"] },
  { to: "/market", label: "Market", icon: Store, roles: ["buyer", "admin"] },
  { to: "/profile", label: "Profile & KYC", icon: User, roles: null },
];

function Shell() {
  const { data: me } = useMe();
  const menu = accountMenu(me?.roles ?? []);
  const items = NAV.filter((n) => {
    if (menu === "buyer") return n.to === "/market" || n.to === "/orders" || n.to === "/profile";
    if (menu === "farmer") return n.to === "/farm" || n.to === "/planner" || n.to === "/orders" || n.to === "/profile";
    return !n.roles || (me && me.has(...n.roles));
  });
  return (
    <div className="min-h-screen bg-background md:grid md:grid-cols-[240px_1fr]">
      <aside className="bg-sidebar text-sidebar-foreground md:sticky md:top-0 md:h-screen">
        <div className="border-b-2 border-accent bg-background px-4 py-4">
          <img
            src={logoAsset.url}
            alt="Rouk Chicken"
            className="h-8 w-auto md:h-auto md:w-full"
          />
          <p className="mt-1 hidden font-display text-xs italic text-muted-foreground md:block">{SLOGAN}</p>
        </div>
        <div className="hidden px-4 pt-3 text-xs opacity-70 md:block">
          {me?.profile?.full_name || me?.user.email}
          <div className="mt-1 flex flex-wrap gap-1">
            {me?.roles.map((r) => (
              <span key={r} className="rounded bg-sidebar-accent px-1.5 py-0.5 uppercase tracking-wide">{r.replace("_", " ")}</span>
            ))}
          </div>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-2 pb-2 md:flex-col md:pb-0">
          {items.map((n) => (
            <Link
              key={n.to}
              to={n.to}
              className="flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium hover:bg-sidebar-accent"
              activeProps={{ className: "bg-sidebar-accent text-sidebar-primary" }}
            >
              <n.icon className="size-4" /> {n.label}
            </Link>
          ))}
          <Button
            variant="ghost"
            className="justify-start gap-2 text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground md:mt-4"
            onClick={() => supabase.auth.signOut()}
          >
            <LogOut className="size-4" /> Sign out
          </Button>
        </nav>
      </aside>
      <main className="min-w-0 p-4 md:p-8">
        <Outlet />
      </main>
    </div>
  );
}

