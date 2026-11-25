import { createOpenAI } from "@ai-sdk/openai";
import { NoObjectGeneratedError, Output, streamText, type ModelMessage } from "ai";
import type { z } from "zod";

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
