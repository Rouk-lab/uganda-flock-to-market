import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";
import { briefingMetricsSchema, ugandaBriefingWindow } from "@/lib/briefing";

export const Route = createFileRoute("/api/public/jobs/daily-briefing")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const authFailure = await authenticateCronRequest(request);
        if (authFailure) return authFailure;

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const ai = await import("@/lib/ai/gateway.server");
        const { data: state, error: stateError } = await supabaseAdmin
          .from("daily_briefing_state")
          .select("*")
          .single();
        if (stateError || !state) return Response.json({ ok: false, error: "Briefing settings are unavailable." }, { status: 500 });

        if (state.paused_reason) {
          const rateWaitEnded = state.pause_kind === "rate_limit" && state.paused_until && new Date(state.paused_until) <= new Date();
          if (!rateWaitEnded) return Response.json({ ok: false, paused: true, reason: state.paused_reason });
          await supabaseAdmin.from("daily_briefing_state").update({
            paused_reason: null,
            pause_kind: null,
            paused_until: null,
            updated_at: new Date().toISOString(),
          }).eq("id", true);
        }

        const window = ugandaBriefingWindow(new Date());
        const { data: lease, error: leaseError } = await supabaseAdmin
          .rpc("acquire_daily_briefing", { _briefing_date: window.briefingDate })
          .single();
        if (leaseError || !lease) return Response.json({ ok: false, error: "Could not start the briefing." }, { status: 500 });
        if (!lease.acquired) return Response.json({ ok: true, skipped: true, status: lease.run_status });

        try {
          const { data: metricsData, error: metricsError } = await supabaseAdmin.rpc("daily_briefing_metrics", {
            _start: window.start,
            _end: window.end,
          });
          if (metricsError) throw new Error(metricsError.message);
          const metrics = briefingMetricsSchema.parse(metricsData);
          const briefing = await ai.generateOwnerBriefing(metrics, window.briefingDate);
          await supabaseAdmin.from("daily_briefing_runs").update({
            status: "GENERATED",
            summary: JSON.stringify(briefing),
            lease_expires_at: null,
            completed_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          }).eq("id", lease.run_id);
          return Response.json({ ok: true, status: "GENERATED", briefing });
        } catch (error) {
          const pause = ai.briefingPauseForError(error);
          const now = new Date();
          await supabaseAdmin.from("daily_briefing_runs").update({
            status: "FAILED",
            error_message: pause.reason,
            lease_expires_at: null,
            completed_at: now.toISOString(),
            updated_at: now.toISOString(),
          }).eq("id", lease.run_id);
          if (pause.kind) {
            await supabaseAdmin.from("daily_briefing_state").update({
              paused_reason: pause.reason,
              pause_kind: pause.kind,
              paused_until: pause.retryAfter ? new Date(now.getTime() + pause.retryAfter * 1000).toISOString() : null,
              updated_at: now.toISOString(),
            }).eq("id", true);
          }
          return Response.json({ ok: false, error: pause.reason, paused: !!pause.kind }, { status: 500 });
        }
      },
    },
  },
});
