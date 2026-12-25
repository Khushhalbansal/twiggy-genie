import { NextResponse } from 'next/server';
import { resolveAuthContext } from '@/lib/auth/resolve';
import { listUserOrders, placeOrder, previewOrder } from '@/lib/commerce/service';

export const runtime = 'nodejs';

export async function GET(req: Request) {
  const profile = await resolveAuthContext(req);
  if (!profile) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  return NextResponse.json({ orders: await listUserOrders(profile) });
}

export async function POST(req: Request) {
  const profile = await resolveAuthContext(req);
  if (!profile) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  if (body.action === 'preview') {
    const preview = await previewOrder(profile, 'rest');
    return NextResponse.json(preview, { status: preview.ok ? 200 : 400 });
  }

  const placed = await placeOrder(
    profile,
    {
      confirmation_id: String(body.confirmation_id ?? ''),
      high_value_confirmed: Boolean(body.high_value_confirmed),
    },
    'rest',
  );
  return NextResponse.json(placed, { status: placed.ok ? 201 : 400 });
}
