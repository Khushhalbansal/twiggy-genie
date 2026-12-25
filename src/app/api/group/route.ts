import { NextResponse } from 'next/server';
import { randomBytes } from 'crypto';
import { z } from 'zod';
import { resolveAuthContext } from '@/lib/auth/resolve';
import { getSupabaseAdmin } from '@/lib/db/client';
import { checkRateLimit, getClientIp, rateLimitJsonResponse } from '@/lib/rate-limit';

export const runtime = 'nodejs';

const CreateGroupBody = z.object({
  title: z.string().min(1).max(80).default('Team Lunch'),
  restaurant_id: z.string().min(1),
});

export async function POST(req: Request) {
  const rl = checkRateLimit(`group-create:${getClientIp(req)}`, 20, 60_000);
  if (!rl.allowed) return rateLimitJsonResponse(rl.retryAfterSec, 'Too many group requests.');

  const profile = await resolveAuthContext(req);
  if (!profile) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const parsed = CreateGroupBody.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid group order payload' }, { status: 400 });
  }

  const db = getSupabaseAdmin();
  const { data: rest } = await db
    .from('restaurants')
    .select('id, name, is_open')
    .eq('id', parsed.data.restaurant_id)
    .maybeSingle();

  if (!rest) return NextResponse.json({ error: 'Restaurant not found' }, { status: 404 });
  if (!rest.is_open) return NextResponse.json({ error: `${rest.name} is closed.` }, { status: 400 });

  const code = `GRP-${randomBytes(6).toString('hex').toUpperCase()}`;
  const { data, error } = await db
    .from('group_orders')
    .insert({
      code,
      host_user_id: profile.id,
      restaurant_id: rest.id,
      title: parsed.data.title,
    })
    .select('*')
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ group: data, share_path: `/group/${code}` }, { status: 201 });
}
