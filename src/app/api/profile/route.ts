import { NextResponse } from 'next/server';
import { z } from 'zod';
import { resolveAuthContext, updateUserProfile } from '@/lib/auth/resolve';

export const runtime = 'nodejs';

const PatchProfileBody = z.object({
  diet: z.string().optional(),
  allergens: z.array(z.string()).optional(),
  city: z.string().optional(),
  address: z.string().min(3).optional(),
  default_budget: z.number().positive().optional(),
  display_name: z.string().min(1).optional(),
  avatar_url: z.string().optional(),
});

export async function GET(req: Request) {
  const hasBearer = req.headers.get('authorization')?.toLowerCase().startsWith('bearer ');
  const profile = await resolveAuthContext(req);
  if (!profile) {
    if (hasBearer) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    return NextResponse.json({ authenticated: false, profile: null });
  }
  return NextResponse.json({ authenticated: true, profile });
}

export async function PATCH(req: Request) {
  const profile = await resolveAuthContext(req);
  if (!profile) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const parsed = PatchProfileBody.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid profile update', details: parsed.error.flatten() }, { status: 400 });
  }

  try {
    const updated = await updateUserProfile(profile.id, parsed.data);
    return NextResponse.json({ profile: updated });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Update failed' }, { status: 400 });
  }
}
