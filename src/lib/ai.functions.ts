import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const triageInput = z.object({
  batchId: z.string().uuid(),
  category: z.enum(["DISEASE", "FEED_SHORTAGE", "EQUIPMENT_BROODING", "WATER", "OTHER"]),
  symptoms: z.string().min(3).max(4000),
  imageDataUrl: z
    .string()
    .max(6_000_000)
    .regex(/^data:image\/(png|jpeg|webp);base64,/)
    .nullable(),
});

const triageSchema = z.object({
  severity: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]),
  likely_conditions: z.array(z.string()),
  diagnosis_summary: z.string(),
  first_aid_steps: z.array(z.string()),
  escalate_to_vet: z.boolean(),
});

export const submitProblemReport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: z.input<typeof triageInput>) => triageInput.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: batch, error: bErr } = await supabase
      .from("batches")
      .select("id, batch_code, bird_type, initial_chick_count, current_bird_count, start_date")
      .eq("id", data.batchId)
      .single();
    if (bErr || !batch) throw new Error("Batch not found");
    const { data: logs } = await supabase
      .from("daily_logs")
      .select("day_number, mortality_count, feed_used_kg, water_intake_liters, avg_weight_grams, anomaly_flags, notes")
      .eq("batch_id", data.batchId)
      .order("day_number", { ascending: false })
      .limit(7);
    const day = Math.floor((Date.now() - new Date(batch.start_date).getTime()) / 86400000) + 1;

    const { generateStructured, AiGatewayError } = await import("./ai/gateway.server");
    let ai: z.infer<typeof triageSchema> | null = null;
    let aiError: string | null = null;
    try {
      const content: Array<{ type: "text"; text: string } | { type: "image"; image: URL }> = [
        {
          type: "text",
          text: `Flock: ${batch.bird_type}, day ${day} of cycle, ${batch.current_bird_count}/${batch.initial_chick_count} birds alive.
Problem category: ${data.category}
Farmer report: ${data.symptoms}
Recent daily logs (newest first): ${JSON.stringify(logs ?? [])}`,
        },
      ];
      if (data.imageDataUrl) content.push({ type: "image", image: new URL(data.imageDataUrl) });
      ai = await generateStructured({
        instructions:
          "You are a poultry veterinary triage assistant for smallholder farmers in Uganda. Assess the report, list likely conditions (e.g. Newcastle, Gumboro, coccidiosis, CRD, heat stress, brooding issues), give a short plain-language summary and practical first-aid steps a farmer can do today with local resources (isolation, electrolytes, litter management, ventilation). Set escalate_to_vet true for HIGH/CRITICAL or suspected notifiable disease. This is preliminary guidance, not a final diagnosis.",
        messages: [{ role: "user", content }],
        schema: triageSchema,
      });
    } catch (e) {
      aiError = e instanceof AiGatewayError ? e.message : "AI triage unavailable.";
    }

    const { data: ticket, error } = await supabase
      .from("problem_tickets")
      .insert({
        batch_id: data.batchId,
        reported_by: userId,
        category: data.category,
        severity: ai?.severity ?? "MEDIUM",
        symptoms: data.symptoms,
        media_urls: data.imageDataUrl ? ["photo-attached"] : [],
        ai_diagnosis_summary: ai
          ? `${ai.diagnosis_summary}\n\nLikely: ${ai.likely_conditions.join(", ")}${ai.escalate_to_vet ? "\n⚠ Escalated to regional vet." : ""}`
          : null,
        ai_first_aid: ai ? ai.first_aid_steps.map((s, i) => `${i + 1}. ${s}`).join("\n") : null,
      })
      .select()
      .single();
    if (error) throw new Error(error.message);
    if (ai && (ai.severity === "HIGH" || ai.severity === "CRITICAL")) {
      await supabase.from("batches").update({ status: "AT_RISK" }).eq("id", data.batchId);
    }
    return { ticket, aiError };
  });

const yieldSchema = z.object({
  projected_avg_weight_kg: z.number(),
  projected_total_weight_kg: z.number(),
  projected_fcr: z.number(),
  projected_survivors: z.number(),
  summary: z.string(),
});

export const predictHarvestYield = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { batchId: string }) => z.object({ batchId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { data: batch } = await supabase.from("batches").select("*").eq("id", data.batchId).single();
    if (!batch) throw new Error("Batch not found");
    const { data: logs } = await supabase
      .from("daily_logs")
      .select("day_number, mortality_count, feed_used_kg, avg_weight_grams")
      .eq("batch_id", data.batchId)
      .order("day_number");
    const { generateStructured, AiGatewayError } = await import("./ai/gateway.server");
    try {
      const p = await generateStructured({
        instructions:
          "You are a poultry production analyst. From the daily logs, estimate harvest at day 42 (broilers) or the expected harvest date: average live weight per bird, total live weight, feed conversion ratio, survivors. Be realistic for East African smallholder conditions. Summary: 2-3 sentences with one actionable tip.",
        messages: [
          {
            role: "user",
            content: `Batch ${batch.batch_code}: ${batch.bird_type}, started ${batch.start_date}, harvest ${batch.expected_harvest_date}, ${batch.current_bird_count}/${batch.initial_chick_count} alive. Logs: ${JSON.stringify(logs ?? [])}`,
          },
        ],
        schema: yieldSchema,
      });
      const text = `≈${p.projected_avg_weight_kg.toFixed(2)} kg/bird · ${Math.round(p.projected_total_weight_kg)} kg total · FCR ${p.projected_fcr.toFixed(2)} · ~${Math.round(p.projected_survivors)} birds. ${p.summary}`;
      await supabase.from("batches").update({ ai_yield_prediction: text }).eq("id", data.batchId);
      return { prediction: p, text, error: null as string | null };
    } catch (e) {
      return { prediction: null, text: null, error: e instanceof AiGatewayError ? e.message : "Prediction failed." };
    }
  });
