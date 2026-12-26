import {
  createUIMessageStream,
  createUIMessageStreamResponse,
  gateway,
  streamText,
  type LanguageModel,
  type ModelMessage,
  type ToolSet,
} from 'ai';
import { google } from '@ai-sdk/google';
import { groq } from '@ai-sdk/groq';

export interface ModelCandidate {
  model: LanguageModel;
  modelLabel: string;
  viaGateway: boolean;
}

// Per-model cooldown timestamps so quota-exhausted models are skipped instantly
const cooldownUntil = new Map<string, number>();

export function isRateLimitOrQuotaError(msg: string): boolean {
  return /503|502|504|500|high demand|unavailable|429|413|402|quota|rate.?limit|resource_exhausted|request too large|tokens? per minute|\btpm\b|too many tokens|context.?length|credit|billing|insufficient|balance|payment|overloaded|decommissioned|does not exist|capacity/i.test(
    msg,
  );
}

export function markModelCooldown(modelLabel: string, errMsg: string) {
  const isDailyOrBilling = /per day|quota|credit|billing|insufficient|decommissioned|does not exist/i.test(errMsg);
  const isPayloadTooLarge = /413|request too large|tokens? per minute|\btpm\b/i.test(errMsg);
  const ttlMs = isDailyOrBilling ? 30 * 60_000 : isPayloadTooLarge ? 60_000 : 90_000;
  cooldownUntil.set(modelLabel, Date.now() + ttlMs);
}

/** Ordered failover chain: Gemini 3.5 Flash-Lite -> Gemini 3.5 Flash -> Groq Llama 3.3 70B (or Gateway). */
export function resolveModelChain(): ModelCandidate[] {
  const chain: ModelCandidate[] = [];
  if (process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
    const primary = process.env.GEMINI_DIRECT_MODEL || 'gemini-3.5-flash-lite';
    chain.push({ model: google(primary), modelLabel: `google/${primary}`, viaGateway: false });
    if (primary !== 'gemini-3.5-flash') {
      chain.push({ model: google('gemini-3.5-flash'), modelLabel: 'google/gemini-3.5-flash', viaGateway: false });
    }
  }
  if (process.env.GROQ_API_KEY) {
    const groqModel = process.env.GROQ_MODEL || 'openai/gpt-oss-120b';
    chain.push({ model: groq(groqModel), modelLabel: `groq/${groqModel}`, viaGateway: false });
    if (groqModel !== 'openai/gpt-oss-20b') {
      chain.push({ model: groq('openai/gpt-oss-20b'), modelLabel: 'groq/openai/gpt-oss-20b', viaGateway: false });
    }
  }
  if (chain.length === 0) {
    const modelId = process.env.GENIE_MODEL || 'google/gemini-2.5-flash';
    chain.push({ model: gateway(modelId), modelLabel: modelId, viaGateway: true });
  }

  const now = Date.now();
  const active = chain.filter((c) => (cooldownUntil.get(c.modelLabel) ?? 0) <= now);
  return active.length > 0 ? active : chain;
}

export function resolveLanguageModel(): ModelCandidate {
  return resolveModelChain()[0];
}

/**
 * Streams a chat response across the failover model chain.
 * If the primary model hits 429/quota/503 before emitting output, seamlessly switches to the next model (e.g. Groq).
 */
export function streamTextWithFallback(
  options: {
    system: string;
    messages: ModelMessage[];
    tools: ToolSet;
    stopWhen?: Parameters<typeof streamText>[0]['stopWhen'];
  },
  fallbackErrorText = 'AI providers are temporarily busy. Please click Retry!',
) {
  const chain = resolveModelChain();
  const fallbackModel = process.env.GENIE_FALLBACK_MODEL || 'groq/llama-3.3-70b-versatile';

  const stream = createUIMessageStream({
    execute: async ({ writer }) => {
      let lastError = fallbackErrorText;
      for (let i = 0; i < chain.length; i++) {
        const candidate = chain[i];
        let emittedText = false;
        let hitRecoverableError = false;

        try {
          const result = streamText({
            ...options,
            model: candidate.model,
            maxRetries: i < chain.length - 1 ? 0 : 2,
            ...(candidate.viaGateway ? { providerOptions: { gateway: { models: [fallbackModel] } } } : {}),
          });

          const uiStream = result.toUIMessageStream({
            onError: (err) => {
              const msg = err instanceof Error ? err.message : String(err);
              lastError = msg;
              if (isRateLimitOrQuotaError(msg)) {
                markModelCooldown(candidate.modelLabel, msg);
                hitRecoverableError = true;
              }
              return msg;
            },
          });

          const reader = uiStream.getReader();
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            if (value.type === 'error') {
              const errMsg = String((value as { errorText?: string }).errorText ?? lastError);
              if (isRateLimitOrQuotaError(errMsg) && !emittedText && i < chain.length - 1) {
                markModelCooldown(candidate.modelLabel, errMsg);
                hitRecoverableError = true;
                break;
              }
            }
            if (value.type === 'text-delta') {
              emittedText = true;
            }
            writer.write(value);
          }

          if (!hitRecoverableError || emittedText) return;
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          lastError = msg;
          if (isRateLimitOrQuotaError(msg) && i < chain.length - 1) {
            markModelCooldown(candidate.modelLabel, msg);
            continue;
          }
          break;
        }
      }

      writer.write({
        type: 'error',
        errorText: isRateLimitOrQuotaError(lastError) ? fallbackErrorText : lastError,
      });
    },
  });

  return createUIMessageStreamResponse({ stream });
}
