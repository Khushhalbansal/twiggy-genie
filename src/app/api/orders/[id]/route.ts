import { NextResponse } from 'next/server';
import { resolveAuthContext } from '@/lib/auth/resolve';
import { trackOrder } from '@/lib/commerce/service';

export const runtime = 'nodejs';

export async function GET(req: Request, context: { params: Promise<{ id: string }> }) {
  const profile = await resolveAuthContext(req);
  if (!profile) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await context.params;
  const result = await trackOrder(profile, id, 'rest');
  if (!result.found) return NextResponse.json(result, { status: 404 });
  return NextResponse.json(result);
}
