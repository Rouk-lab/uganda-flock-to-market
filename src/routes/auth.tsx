import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import logoAsset from "@/assets/rouk-logo.png.asset.json";
import { SLOGAN } from "@/lib/brand";

export const Route = createFileRoute("/auth")({
  validateSearch: z.object({ buyer: z.boolean().optional() }),
  head: () => ({
    meta: [
      { title: "Sign in — Rouk Chicken" },
      { name: "description", content: "Sign in or create your Rouk Chicken farmer or buyer account." },
      { property: "og:title", content: "Sign in — Rouk Chicken" },
      { property: "og:description", content: "Access your flock, financing and market tools." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const { buyer } = Route.useSearch();
  const [busy, setBusy] = useState(false);
  const [role, setRole] = useState(buyer ? "buyer" : "farmer");
  const [sent, setSent] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [resetSent, setResetSent] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) navigate({ to: "/dashboard" });
    });
    const { data } = supabase.auth.onAuthStateChange((_e, session) => {
      if (session) navigate({ to: "/dashboard" });
    });
    return () => data.subscription.unsubscribe();
  }, [navigate]);

  async function signIn(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({
      email: String(f.get("email")),
      password: String(f.get("password")),
    });
    setBusy(false);
    if (error) toast.error(error.message);
  }

  async function signUp(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    const { error } = await supabase.auth.signUp({
      email: String(f.get("email")),
      password: String(f.get("password")),
      options: {
        emailRedirectTo: window.location.origin + "/dashboard",
        data: {
          full_name: String(f.get("full_name")),
          phone_number: String(f.get("phone")),
          district: String(f.get("district")),
          requested_role: role,
        },
      },
    });
    setBusy(false);
    if (error) toast.error(error.message);
    else setSent(true);
  }

  async function sendReset(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get("email"));
    setBusy(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin + "/reset-password",
    });
    setBusy(false);
    if (error) toast.error(error.message);
    else setResetSent(true);
  }

  async function google() {
    const r = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin + "/auth" });
    if (r.error) toast.error(r.error.message ?? "Google sign-in failed");
  }

  return (
    <div className="grid min-h-screen place-items-center bg-background px-4 py-10">
      <div className="w-full max-w-md rounded-2xl border bg-card p-6 shadow-sm">
        <img src={logoAsset.url} alt="Rouk Chicken" className="h-9 w-auto" />
        <p className="mt-2 font-display text-sm italic text-primary">{SLOGAN}</p>
        <p className="mb-6 mt-1 text-sm text-muted-foreground">Farmers, buyers and field teams sign in here.</p>
        {sent ? (
          <div className="rounded-xl bg-secondary p-4 text-sm">
            Check your email to confirm your account, then come back to sign in.
          </div>
        ) : (
          <Tabs defaultValue={buyer ? "signup" : "signin"}>
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="signin">Sign in</TabsTrigger>
              <TabsTrigger value="signup">Create account</TabsTrigger>
            </TabsList>
            <TabsContent value="signin">
              {resetSent ? (
                <div className="mt-4 rounded-xl bg-secondary p-4 text-sm">
                  Check your email for a secure link to choose a new password.
                </div>
              ) : resetOpen ? (
                <form onSubmit={sendReset} className="mt-4 space-y-3">
                  <Field name="email" label="Account email" type="email" autoComplete="email" />
                  <Button className="w-full" disabled={busy}>Email password setup link</Button>
                  <Button type="button" variant="link" className="w-full" onClick={() => setResetOpen(false)}>Back to sign in</Button>
                </form>
              ) : (
                <form onSubmit={signIn} className="mt-4 space-y-3">
                  <Field name="email" label="Email" type="email" />
                  <Field name="password" label="Password" type="password" />
                  <Button className="w-full" disabled={busy}>Sign in</Button>
                  <Button type="button" variant="link" className="w-full" onClick={() => setResetOpen(true)}>Forgot password?</Button>
                </form>
              )}
            </TabsContent>
            <TabsContent value="signup">
              <form onSubmit={signUp} className="mt-4 space-y-3">
                <RadioGroup value={role} onValueChange={setRole} className="grid grid-cols-2 gap-2">
                  {[
                    ["farmer", "I raise chickens"],
                    ["buyer", "I buy chickens"],
                  ].map(([v, l]) => (
                    <Label key={v} className="flex cursor-pointer items-center gap-2 rounded-lg border p-3 has-[[data-state=checked]]:border-primary">
                      <RadioGroupItem value={v!} /> {l}
                    </Label>
                  ))}
                </RadioGroup>
                <Field name="full_name" label="Full name" />
                <Field name="phone" label="Phone (MoMo)" placeholder="+256 7..." />
                <Field name="district" label="District" placeholder="e.g. Wakiso" />
                <Field name="email" label="Email" type="email" />
                <Field name="password" label="Password" type="password" minLength={8} />
                <Button className="w-full" disabled={busy}>Create account</Button>
              </form>
            </TabsContent>
          </Tabs>
        )}
        <div className="my-4 text-center text-xs text-muted-foreground">or</div>
        <Button type="button" variant="outline" className="w-full" onClick={google}>
          <svg aria-hidden="true" className="size-[18px]" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>
          Continue with Google
        </Button>
      </div>
    </div>
  );
}

function Field({ name, label, ...rest }: { name: string; label: string } & React.ComponentProps<typeof Input>) {
  return (
    <div className="space-y-1">
      <Label htmlFor={name}>{label}</Label>
      <Input id={name} name={name} required {...rest} />
    </div>
  );
}
