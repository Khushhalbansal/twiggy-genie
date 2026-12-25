import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getSupabaseAdmin } from '@/lib/db/client';
import { findOrCreateAuthProfile, mintSessionForProfile } from '@/lib/auth/resolve';
import { checkRateLimit, getClientIp, rateLimitJsonResponse } from '@/lib/rate-limit';

export const runtime = 'nodejs';

const SignupSchema = z.object({
  email: z.string().email('Please enter a valid email.'),
  password: z.string().min(6, 'Password must be at least 6 characters.'),
  display_name: z.string().min(1).max(40).optional(),
  avatar_url: z.string().optional(),
});

export async function POST(req: Request) {
  const rl = checkRateLimit(`signup:${getClientIp(req)}`, 10, 60_000);
  if (!rl.allowed) return rateLimitJsonResponse(rl.retryAfterSec);

  const parsed = SignupSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? 'Invalid signup data.' }, { status: 400 });
  }

  const db = getSupabaseAdmin();
  const email = parsed.data.email.trim().toLowerCase();

  // email_confirm: true skips email verification so users sign in instantly
  const { data: created, error } = await db.auth.admin.createUser({
    email,
    password: parsed.data.password,
    email_confirm: true,
    user_metadata: { display_name: parsed.data.display_name ?? email.split('@')[0] },
  });

  if (error) {
    return NextResponse.json(
      { error: /already/i.test(error.message) ? 'An account with this email already exists. Try signing in!' : error.message },
      { status: 400 },
    );
  }

  const profile = await findOrCreateAuthProfile({
    email: created.user.email ?? email,
    displayName: parsed.data.display_name,
    avatarUrl: parsed.data.avatar_url,
  });
  const token = await mintSessionForProfile(profile.id, 'session');

  const res = NextResponse.json({ ok: true, profile });
  res.cookies.set('twiggy_token', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
  });
  return res;
}
