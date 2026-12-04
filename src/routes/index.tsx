import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Bird, Stethoscope, Wallet, Truck } from "lucide-react";
import logoAsset from "@/assets/rouk-logo.png.asset.json";
import { SLOGAN } from "@/lib/brand";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Rouk Chicken — From day-old chick to mobile money payout" },
      {
        name: "description",
        content:
          "Ugandan poultry platform: input credit vouchers, daily flock logs, AI vet triage, and buyer off-take settled to MTN MoMo or Airtel Money.",
      },
      { property: "og:title", content: "Rouk Chicken — Poultry value chain for Uganda" },
      { property: "og:description", content: "Day 1 to Day 42: finance, raise, treat and sell your flock in one place." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Landing,
});

const stages = [
  { day: "Day 1", icon: Wallet, title: "Inputs on credit", body: "Chicks, feed and vaccines released by voucher OTP — never cash, so nothing is diverted." },
  { day: "Day 2–41", icon: Bird, title: "Daily flock log", body: "Mortality, feed, water and weight in under a minute. Vaccine reminders count down for you." },
  { day: "Any day", icon: Stethoscope, title: "Report a problem", body: "Describe symptoms or snap a photo. AI triage gives first aid now and alerts the regional vet." },
  { day: "Day 42+", icon: Truck, title: "Sell & get paid", body: "Verified buyers book your flock. Weight in, loan out, profit straight to your MoMo wallet." },
];

function Landing() {
  return (
    <div className="min-h-screen bg-background">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <img src={logoAsset.url} alt="Rouk Chicken" className="h-9 w-auto md:h-10" />
        <Button asChild variant="outline">
          <Link to="/auth">Sign in</Link>
        </Button>
      </header>

      <section className="mx-auto grid max-w-6xl gap-10 px-6 pb-16 pt-10 md:grid-cols-[1.2fr_1fr] md:pt-20">
        <div>
          <p className="mb-4 inline-block rounded-full bg-secondary px-3 py-1 text-sm font-semibold text-secondary-foreground">
            Built for Ugandan smallholders
          </p>
          <h1 className="font-display text-5xl font-extrabold leading-[1.02] text-foreground md:text-7xl">
            From day-old chick to <span className="text-primary">MoMo payout</span>.
          </h1>
          <p className="mt-5 font-display text-xl italic text-primary md:text-2xl">{SLOGAN}</p>
          <p className="mt-4 max-w-xl text-lg text-muted-foreground">
            One platform for farmers, vets, field officers and buyers. Finance inputs, track every flock to harvest,
            catch disease early with AI triage, and settle sales automatically.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="lg">
              <Link to="/auth">Start your batch</Link>
            </Button>
            <Button asChild size="lg" variant="secondary">
              <Link to="/auth" search={{ buyer: true }}>I'm a buyer</Link>
            </Button>
          </div>
        </div>
        <div className="relative rounded-3xl bg-sidebar p-6 text-sidebar-foreground shadow-xl">
          <div className="text-sm opacity-70">Batch RK-4F2A91 · Broiler</div>
          <div className="mt-1 font-display text-4xl font-bold">Day 18 <span className="opacity-50">/ 42</span></div>
          <div className="mt-4 h-2 overflow-hidden rounded-full bg-sidebar-accent">
            <div className="h-full w-[43%] bg-sidebar-primary" />
          </div>
          <div className="mt-6 grid grid-cols-2 gap-3 text-sm">
            <Stat label="Birds alive" value="982 / 1,000" />
            <Stat label="Next vaccine" value="Lasota in 3d" />
            <Stat label="Input loan" value="UGX 6.4M" />
            <Stat label="Est. net payout" value="UGX 9.1M" />
          </div>
        </div>
      </section>

      <section className="border-t bg-card">
        <div className="mx-auto grid max-w-6xl gap-6 px-6 py-16 md:grid-cols-4">
          {stages.map((s) => (
            <div key={s.title}>
              <div className="text-xs font-bold uppercase tracking-widest text-primary">{s.day}</div>
              <s.icon className="mt-3 size-7 text-accent-foreground" />
              <h3 className="mt-3 text-lg font-bold">{s.title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{s.body}</p>
            </div>
          ))}
        </div>
      </section>

      <footer className="border-t bg-secondary px-6 py-8">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
          <img src={logoAsset.url} alt="Rouk Chicken" className="h-7 w-auto" />
          <p className="font-display text-sm italic text-secondary-foreground md:text-base">{SLOGAN}</p>
        </div>
      </footer>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-sidebar-accent p-3">
      <div className="opacity-70">{label}</div>
      <div className="font-semibold">{value}</div>
    </div>
  );
}
