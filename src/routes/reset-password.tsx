import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import logoAsset from "@/assets/rouk-logo.png.asset.json";
import { SLOGAN } from "@/lib/brand";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Choose a password — Rouk Chicken" },
      { name: "description", content: "Choose a new password for your Rouk Chicken account." },
      { property: "og:title", content: "Choose a password — Rouk Chicken" },
      { property: "og:description", content: "Securely set a new password for your Rouk Chicken account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const navigate = useNavigate();
  const [checking, setChecking] = useState(true);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let mounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setReady(!!data.session);
      setChecking(false);
    });
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event !== "PASSWORD_RECOVERY" && event !== "SIGNED_IN") return;
      setReady(!!session);
      setChecking(false);
    });
    return () => {
      mounted = false;
      data.subscription.unsubscribe();
    };
  }, []);

  async function updatePassword(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const password = String(form.get("password"));
    if (password !== String(form.get("confirm_password"))) {
      toast.error("The passwords do not match");
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Password saved — welcome to Rouk Chicken");
    navigate({ to: "/dashboard" });
  }

  return (
    <div className="grid min-h-screen place-items-center bg-background px-4 py-10">
      <div className="w-full max-w-md rounded-2xl border bg-card p-6 shadow-sm">
        <img src={logoAsset.url} alt="Rouk Chicken" className="h-8 w-auto" />
        <p className="mb-4 mt-2 font-display text-sm italic text-primary">{SLOGAN}</p>
        <h1 className="font-display text-3xl font-extrabold text-primary">Choose your password</h1>
        {checking ? (
          <p className="mt-4 text-sm text-muted-foreground">Checking your setup link…</p>
        ) : ready ? (
          <form onSubmit={updatePassword} className="mt-6 space-y-4">
            <div className="space-y-1">
              <Label htmlFor="password">New password</Label>
              <Input id="password" name="password" type="password" minLength={8} required autoComplete="new-password" />
            </div>
            <div className="space-y-1">
              <Label htmlFor="confirm_password">Repeat password</Label>
              <Input id="confirm_password" name="confirm_password" type="password" minLength={8} required autoComplete="new-password" />
            </div>
            <Button className="w-full" disabled={busy}>Save password & continue</Button>
          </form>
        ) : (
          <div className="mt-4 space-y-4 text-sm">
            <p className="text-muted-foreground">This setup link is invalid or has expired. Request a new one from the sign-in page.</p>
            <Button asChild className="w-full"><Link to="/auth">Back to sign in</Link></Button>
          </div>
        )}
      </div>
    </div>
  );
}
