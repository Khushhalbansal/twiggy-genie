import { gateway } from 'ai';
import { google } from '@ai-sdk/google';
import { groq } from '@ai-sdk/groq';

/**
 * Prefers direct Gemini/Groq keys when provided, otherwise routes via Vercel AI Gateway.
 * This lets both Vercel AI Gateway (OIDC/key) and free-tier Gemini/Groq keys work seamlessly.
 */
export function resolveLanguageModel() {
  if (process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
    const modelName = process.env.GEMINI_DIRECT_MODEL || 'gemini-3.5-flash-lite';
    return {
      model: google(modelName),
      modelLabel: `google/${modelName}`,
      viaGateway: false,
    };
  }
  if (process.env.GROQ_API_KEY) {
    return {
      model: groq('llama-3.3-70b-versatile'),
      modelLabel: 'groq/llama-3.3-70b-versatile (direct)',
      viaGateway: false,
    };
  }
  const modelId = process.env.GENIE_MODEL || 'google/gemini-2.5-flash';
  return {
    model: gateway(modelId),
    modelLabel: modelId,
    viaGateway: true,
  };
}
