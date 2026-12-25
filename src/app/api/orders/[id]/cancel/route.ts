import { NextResponse } from 'next/server';
import { resolveAuthContext } from '@/lib/auth/resolve';
import { cancelOrder } from '@/lib/commerce/service';

export const runtime = 'nodejs';

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  const profile = await resolveAuthContext(req);
  if (!profile) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await context.params;
  const body = await req.json().catch(() => ({}));
  const res = await cancelOrder(profile, id, body.reason, 'rest');
  return NextResponse.json(res, { status: res.ok ? 200 : 400 });
}
