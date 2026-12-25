import { NextResponse } from 'next/server';
import { resolveAuthContext } from '@/lib/auth/resolve';
import { getMenu } from '@/lib/commerce/service';

export const runtime = 'nodejs';

export async function GET(req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const profile = await resolveAuthContext(req);
    if (!profile) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { id } = await context.params;
    const sp = new URL(req.url).searchParams;
    const data = await getMenu(
      profile,
      {
        restaurant_id: id,
        veg_type: sp.get('veg_type') ?? undefined,
        jain_only: sp.get('jain_only') === 'true',
        max_price: sp.get('max_price') ? Number(sp.get('max_price')) : undefined,
        max_spice: sp.get('max_spice') ? Number(sp.get('max_spice')) : undefined,
        safe_for_user: sp.get('safe_for_user') === 'true',
      },
      'rest',
    );

    if (!data.found) return NextResponse.json(data, { status: 404 });
    return NextResponse.json(data);
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Menu lookup failed' }, { status: 500 });
  }
}
