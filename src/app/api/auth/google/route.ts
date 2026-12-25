import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/db/client';
import { findOrCreateAuthProfile, mintSessionForProfile } from '@/lib/auth/resolve';

export const runtime = 'nodejs';

/** Exchanges a Supabase Google OAuth access_token for our HTTP-only twiggy_token session cookie. */
export async function POST(req: Request) {
  const { access_token } = (await req.json().catch(() => ({}))) as { access_token?: string };
  if (!access_token) {
    return NextResponse.json({ error: 'Missing access token' }, { status: 400 });
  }

  const db = getSupabaseAdmin();
  const { data, error } = await db.auth.getUser(access_token);
  if (error || !data.user?.email) {
    return NextResponse.json({ error: 'Invalid Google session' }, { status: 401 });
  }

  const profile = await findOrCreateAuthProfile({
    email: data.user.email,
    displayName: (data.user.user_metadata?.full_name as string | undefined) ?? undefined,
    avatarUrl: (data.user.user_metadata?.avatar_url as string | undefined) ?? undefined,
  });
  const token = await mintSessionForProfile(profile.id, 'google');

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
