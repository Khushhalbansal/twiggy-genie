import { NextResponse } from 'next/server';
import { resolveAuthContext } from '@/lib/auth/resolve';
import { getTimeAndWeatherSuggestion } from '@/lib/weather';

export const runtime = 'nodejs';

export async function GET(req: Request) {
  const profile = await resolveAuthContext(req);
  if (!profile) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const data = await getTimeAndWeatherSuggestion({
    city: profile.city,
    lat: profile.lat,
    lng: profile.lng,
  });
  return NextResponse.json(data);
}
