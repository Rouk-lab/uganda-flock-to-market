import { createOpenAI } from "@ai-sdk/openai";
import { NoObjectGeneratedError, Output, streamText, type ModelMessage } from "ai";
import {
  GatewayError,
  PaymentRequiredError,
  PermissionDeniedError,
  RateLimitError,
  generateResponse,
} from "@lovable.dev/ai-gateway";
import type { z } from "zod";
import { briefingResultSchema, type BriefingMetrics } from "@/lib/briefing";

import { createLovableAiGatewayRunIdFetch } from "./run-id.ts";

const GATEWAY_URL = "https://ai.gateway.lovable.dev/v1";
const MODEL = "openai/gpt-6-astra";

export class AiGatewayError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

/** Streams a structured-output Responses call and returns the parsed object. */
export async function generateStructured<T>(opts: {
  instructions: string;
  messages: ModelMessage[];
  schema: z.ZodType<T>;
}): Promise<T> {
  const apiKey = process.env["LOVABLE_API_KEY"];
  if (!apiKey) throw new AiGatewayError("AI is not configured for this app.", 401);
  const runIdFetch = createLovableAiGatewayRunIdFetch();
  const provider = createOpenAI({
    baseURL: GATEWAY_URL,
    apiKey,
    headers: { "Lovable-API-Key": apiKey, "X-Lovable-AIG-SDK": "vercel-ai-sdk" },
    fetch: runIdFetch.fetch,
  });
  let streamError: unknown;
  const result = streamText({
    model: provider.responses(MODEL),
    instructions: opts.instructions,
    messages: opts.messages,
    output: Output.object({ schema: opts.schema }),
    maxRetries: 0,
    onError: ({ error }) => {
      streamError = error;
    },
    providerOptions: {
      openai: {
        forceReasoning: true,
        reasoningEffort: "low",
        reasoningSummary: "auto",
        store: false,
        include: ["reasoning.encrypted_content"],
      },
    },
  });
  try {
    return (await result.output) as T;
  } catch (error) {
    const src = (streamError ?? error) as { statusCode?: number; message?: string };
    if (src?.statusCode === 402)
      throw new AiGatewayError("AI credits are used up. Add credits in workspace settings to continue.", 402);
    if (src?.statusCode === 429) throw new AiGatewayError("AI is busy right now. Please try again in a minute.", 429);
    if (src?.statusCode === 403) throw new AiGatewayError("AI access is blocked for this workspace.", 403);
    if (NoObjectGeneratedError.isInstance(error)) throw new AiGatewayError("AI returned an unreadable answer.", 500);
    console.error("AI gateway error", src);
    throw new AiGatewayError(src?.message ?? "AI request failed.", src?.statusCode ?? 500);
  }
}

/** Writes the owner briefing with the typed AI Gateway SDK. */
export async function generateOwnerBriefing(metrics: BriefingMetrics, briefingDate: string) {
  const response = await generateResponse({
    model: "openai/gpt-6-astra",
    instructions:
      "You write Rouk Chicken's concise morning operations briefing for the business owner in Uganda. Use only the supplied figures. Summarize yesterday's settled sales, new bookings and current open tasks in plain English. Highlight urgent vet cases, pending voucher releases and at-risk flocks. Never invent activity or claim money was transferred. Return a short email subject, a summary of at most 130 words, and up to three concrete priorities for today.",
    input: `Briefing date: ${briefingDate}. Data: ${JSON.stringify(metrics)}. Return JSON matching the requested schema.`,
    text: {
      format: {
        type: "json_schema",
        name: "daily_operations_briefing",
        strict: true,
        schema: {
          type: "object",
          properties: {
            subject: { type: "string" },
            summary: { type: "string" },
            priorities: { type: "array", items: { type: "string" }, maxItems: 3 },
          },
          required: ["subject", "summary", "priorities"],
          additionalProperties: false,
        },
      },
    },
    reasoning: { effort: "low" },
    max_output_tokens: 700,
  });
  if (response.status === "failed" || response.status === "incomplete") {
    throw new Error("The AI briefing did not complete.");
  }
  const refused = response.output.some(
    (item) => item.type === "message" && item.content.some((part) => part.type === "refusal"),
  );
  if (refused) throw new Error("The AI declined to write this briefing.");
  const text = response.output
    .flatMap((item) => (item.type === "message" ? item.content : []))
    .flatMap((part) => (part.type === "output_text" ? [part.text] : []))
    .join("\n")
    .trim();
  if (!text) throw new Error("The AI returned an empty briefing.");
  return briefingResultSchema.parse(JSON.parse(text));
}

export function briefingPauseForError(error: unknown): {
  kind: "owner" | "provider" | "rate_limit" | null;
  reason: string;
  retryAfter: number | null;
} {
  if (error instanceof PaymentRequiredError) {
    return { kind: "owner", reason: "AI credits are used up. Add credits, then resume the briefing.", retryAfter: null };
  }
  if (error instanceof PermissionDeniedError) {
    return { kind: "provider", reason: "AI access is blocked. Restore access, then resume the briefing.", retryAfter: null };
  }
  if (error instanceof RateLimitError) {
    return { kind: "rate_limit", reason: "AI is busy. The briefing will resume after the rate-limit wait.", retryAfter: error.retryAfter ?? 60 };
  }
  if (error instanceof GatewayError) return { kind: null, reason: error.message, retryAfter: null };
  return { kind: null, reason: error instanceof Error ? error.message : "The briefing failed.", retryAfter: null };
}
