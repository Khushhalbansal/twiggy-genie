import { convertToModelMessages, stepCountIs, streamText } from 'ai';
import { resolveAuthContext, updateUserProfile } from '@/lib/auth/resolve';
import { getPreferenceMemorySummary } from '@/lib/commerce/service';
import { buildAgentTools } from '@/lib/mcp/tools';
import { buildGenieSystemPrompt } from '@/lib/agent/prompt';
import { resolveLanguageModel } from '@/lib/agent/model';
import { getTimeAndWeatherSuggestion } from '@/lib/weather';
import { checkRateLimit, getClientIp, rateLimitJsonResponse } from '@/lib/rate-limit';
import { extractStatedAllergens } from '@/lib/policy/normalize';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function POST(req: Request) {
  const profile = await resolveAuthContext(req);
  if (!profile) {
    return new Response('Unauthorized. Start a demo session or sign in.', { status: 401 });
  }

  const rl = checkRateLimit(`chat:${profile.id}:${getClientIp(req)}`, 25, 60_000);
  if (!rl.allowed) {
    return rateLimitJsonResponse(rl.retryAfterSec, 'Rate limit exceeded on Genie Chat. Please wait a few seconds.');
  }

  const body = await req.json();
  const messages = body.messages ?? [];
  const lastUserMsgObj = [...messages].reverse().find((m: { role?: string }) => m.role === 'user');
  const lastUserMessage =
    typeof lastUserMsgObj?.content === 'string'
      ? lastUserMsgObj.content
      : Array.isArray(lastUserMsgObj?.parts)
        ? lastUserMsgObj.parts
            .filter((p: { type?: string; text?: string }) => p.type === 'text' && p.text)
            .map((p: { text: string }) => p.text)
            .join(' ')
        : '';

  const statedAllergens = lastUserMessage ? extractStatedAllergens(lastUserMessage) : [];
  let effectiveProfile = profile;
  if (statedAllergens.some((a) => !profile.allergens.includes(a))) {
    const merged = [...new Set([...profile.allergens, ...statedAllergens])];
    effectiveProfile = await updateUserProfile(profile.id, { allergens: merged });
  }

  const [pastOrdersSummary, weather] = await Promise.all([
    getPreferenceMemorySummary(effectiveProfile.id),
    getTimeAndWeatherSuggestion({ city: effectiveProfile.city, lat: effectiveProfile.lat, lng: effectiveProfile.lng }).catch(() => null),
  ]);

  const weatherSummary = weather
    ? `${weather.timeSlot.replace('_', ' ')} in ${weather.city}, ${weather.weatherLabel}${weather.tempC !== null ? ` (${weather.tempC}°C)` : ''}`
    : undefined;

  const { model, viaGateway } = resolveLanguageModel();
  const fallbackModel = process.env.GENIE_FALLBACK_MODEL || 'groq/llama-3.3-70b-versatile';

  const result = streamText({
    model,
    system: buildGenieSystemPrompt({ profile: effectiveProfile, pastOrdersSummary, weatherSummary }),
    messages: await convertToModelMessages(messages),
    tools: buildAgentTools(effectiveProfile, { lastUserMessage }),
    stopWhen: stepCountIs(10),
    maxRetries: 3,
    ...(viaGateway ? { providerOptions: { gateway: { models: [fallbackModel] } } } : {}),
  });

  return result.toUIMessageStreamResponse({
    onError: (err) => {
      const msg = err instanceof Error ? err.message : 'Temporary model error';
      return /503|high demand|unavailable|429|quota/i.test(msg)
        ? 'Gemini is temporarily busy (503/429). Click Retry below — your cart changes were saved.'
        : msg;
    },
  });
}
