import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';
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

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !anonKey) {
    return NextResponse.json({ error: 'Supabase Auth environment variables are not configured.' }, { status: 500 });
  }

  const supabase = createClient(supabaseUrl, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const email = parsed.data.email.trim().toLowerCase();

  // Require email confirmation (prevents account squatting before a user's Google login)
  const { data, error } = await supabase.auth.signUp({
    email,
    password: parsed.data.password,
    options: {
      data: {
        display_name: parsed.data.display_name ?? email.split('@')[0],
        ...(parsed.data.avatar_url ? { avatar_url: parsed.data.avatar_url } : {}),
      },
    },
  });

  if (error) {
    return NextResponse.json(
      { error: /already/i.test(error.message) ? 'An account with this email already exists. Try signing in!' : error.message },
      { status: 400 },
    );
  }

  if (!data.user?.email_confirmed_at) {
    return NextResponse.json({
      ok: true,
      verification_required: true,
      message: 'Verification email sent! Please confirm your email address before signing in.',
    });
  }

  return NextResponse.json({
    ok: true,
    verification_required: false,
    message: 'Account created. Please sign in to continue.',
  });
}
