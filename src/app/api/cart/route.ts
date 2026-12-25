import { NextResponse } from 'next/server';
import { z } from 'zod';
import { resolveAuthContext } from '@/lib/auth/resolve';
import { addToCart, clearCart, viewCart } from '@/lib/commerce/service';

export const runtime = 'nodejs';

const CartPostBody = z.object({
  dish_id: z.string().min(1),
  quantity: z.number().int().min(0).max(50).default(1),
  mode: z.enum(['add', 'set', 'remove']).optional(),
});

export async function GET(req: Request) {
  try {
    const profile = await resolveAuthContext(req);
    if (!profile) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    return NextResponse.json(await viewCart(profile));
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Failed to load cart' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const profile = await resolveAuthContext(req);
    if (!profile) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const parsed = CartPostBody.safeParse(await req.json().catch(() => ({})));
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid cart payload', details: parsed.error.flatten() }, { status: 400 });
    }

    const res = await addToCart(profile, parsed.data, 'rest');
    return NextResponse.json(res, { status: res.ok ? 200 : 400 });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Cart update failed' }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const profile = await resolveAuthContext(req);
    if (!profile) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    return NextResponse.json({ ok: true, cart: await clearCart(profile) });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Clear cart failed' }, { status: 500 });
  }
}
