import { NextResponse } from 'next/server';
import { resolveAuthContext } from '@/lib/auth/resolve';
import { searchRestaurants } from '@/lib/commerce/service';

export const runtime = 'nodejs';

export async function GET(req: Request) {
  try {
    const profile = await resolveAuthContext(req);
    if (!profile) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const sp = new URL(req.url).searchParams;
    const num = (k: string) => (sp.get(k) ? Number(sp.get(k)) : undefined);
    const bool = (k: string) => (sp.get(k) === 'true' ? true : sp.get(k) === 'false' ? false : undefined);

    const data = await searchRestaurants(
      profile,
      {
        query: sp.get('query') ?? undefined,
        city: sp.get('city') ?? undefined,
        cuisine: sp.get('cuisine') ?? undefined,
        veg_only: bool('veg_only'),
        jain_only: bool('jain_only'),
        max_price: num('max_price'),
        min_spice: num('min_spice'),
        max_spice: num('max_spice'),
        min_rating: num('min_rating'),
        max_eta_minutes: num('max_eta_minutes'),
        include_closed: bool('include_closed'),
        limit: num('limit'),
      },
      'rest',
    );
    return NextResponse.json(data);
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Search failed' }, { status: 500 });
  }
}
