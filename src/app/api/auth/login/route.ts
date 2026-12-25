import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { findOrCreateAuthProfile, mintSessionForProfile } from '@/lib/auth/resolve';
import { checkRateLimit, getClientIp, rateLimitJsonResponse } from '@/lib/rate-limit';

export const runtime = 'nodejs';

const LoginSchema = z.object({
  email: z.string().email('Please enter a valid email.'),
  password: z.string().min(6, 'Password must be at least 6 characters.'),
});

export async function POST(req: Request) {
  const rl = checkRateLimit(`login:${getClientIp(req)}`, 15, 60_000);
  if (!rl.allowed) return rateLimitJsonResponse(rl.retryAfterSec);

  const parsed = LoginSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? 'Invalid login data.' }, { status: 400 });
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) {
    return NextResponse.json({ error: 'Supabase auth is not configured.' }, { status: 500 });
  }

  const supabase = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email.trim().toLowerCase(),
    password: parsed.data.password,
  });

  if (error || !data.user?.email) {
    return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
  }

  const profile = await findOrCreateAuthProfile({
    email: data.user.email,
    displayName: (data.user.user_metadata?.display_name as string | undefined) ?? undefined,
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
