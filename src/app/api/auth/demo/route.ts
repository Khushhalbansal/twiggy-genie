import { NextResponse } from 'next/server';
import { createProfileAndToken } from '@/lib/auth/resolve';
import { checkRateLimit, getClientIp, rateLimitJsonResponse } from '@/lib/rate-limit';

export const runtime = 'nodejs';

/** Creates an isolated guest profile + HTTP-only session cookie so incognito evaluators can test immediately. */
export async function POST(req: Request) {
  const rl = checkRateLimit(`demo:${getClientIp(req)}`, 15, 60_000);
  if (!rl.allowed) return rateLimitJsonResponse(rl.retryAfterSec);

  try {
    const body = await req.json().catch(() => ({}));
    const { token, profile } = await createProfileAndToken({
      diet: body.diet ?? 'veg',
      allergens: body.allergens ?? ['peanut'],
      city: body.city ?? 'Bengaluru',
      budget: body.budget ?? 500,
      address: body.address ?? 'Indiranagar, Bengaluru',
      displayName: body.displayName ?? 'Demo Explorer',
      isEvalUser: false,
    });

    const res = NextResponse.json({ ok: true, profile });
    res.cookies.set('twiggy_token', token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 60 * 60 * 24 * 30,
    });
    return res;
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to start demo session' },
      { status: 500 },
    );
  }
}
