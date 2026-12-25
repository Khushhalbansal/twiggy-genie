import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/db/client';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const db = getSupabaseAdmin();
    const { count, error } = await db.from('restaurants').select('id', { count: 'exact', head: true });
    if (error) throw error;
    return NextResponse.json({ ok: true, restaurants_seeded: count ?? 0, timestamp: new Date().toISOString() });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'DB unreachable' },
      { status: 500 },
    );
  }
}
