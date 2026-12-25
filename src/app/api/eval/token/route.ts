import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createProfileAndToken } from '@/lib/auth/resolve';
import { checkRateLimit, getClientIp, rateLimitJsonResponse } from '@/lib/rate-limit';

export const runtime = 'nodejs';

const EvalTokenBody = z.object({
  diet: z.string().optional().default('veg'),
  allergens: z.array(z.string()).optional().default([]),
  city: z.string().optional().default('Bengaluru'),
  budget: z.number().positive().optional().default(500),
  address: z.string().optional(),
});

export async function POST(req: Request) {
  // Generous 120 req/min limit so automated single-IP eval suites never trip throttling
  const rl = checkRateLimit(`eval_token:${getClientIp(req)}`, 120, 60_000);
  if (!rl.allowed) return rateLimitJsonResponse(rl.retryAfterSec);

  try {
    const json = await req.json().catch(() => ({}));
    const parsed = EvalTokenBody.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid profile payload', details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const { token, profile } = await createProfileAndToken({
      ...parsed.data,
      isEvalUser: true,
    });

    return NextResponse.json({
      token,
      user_id: profile.id,
      profile: {
        diet: profile.diet,
        allergens: profile.allergens,
        city: profile.city,
        address: profile.address,
        budget: profile.default_budget,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to create eval token';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
