import { auth, currentUser } from '@clerk/nextjs/server';
import { getSupabaseAdmin } from '@/lib/db/client';
import { generateBearerToken, hashBearerToken } from '@/lib/policy/checkout';
import { Diet, getCityCentroid, normalizeAllergens, normalizeCity, normalizeDiet } from '@/lib/policy/normalize';

export interface ProfileRecord {
  id: string;
  clerk_user_id: string | null;
  email: string | null;
  display_name: string | null;
  diet: Diet;
  allergens: string[];
  city: string;
  address: string;
  lat: number;
  lng: number;
  default_budget: number;
  is_eval_user: boolean;
}

export function isClerkConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY &&
      process.env.CLERK_SECRET_KEY &&
      !process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY.includes('pk_test_...'),
  );
}

function extractHeaderBearer(req: Request): string | null {
  const header = req.headers.get('authorization') ?? req.headers.get('Authorization');
  if (header?.toLowerCase().startsWith('bearer ')) {
    const token = header.slice(7).trim();
    if (token) return token;
  }
  return null;
}

function extractCookieBearer(req: Request): string | null {
  const cookieHeader = req.headers.get('cookie');
  if (cookieHeader) {
    const match = cookieHeader.match(/(?:^|;\s*)twiggy_token=([^;]+)/);
    if (match?.[1]) return decodeURIComponent(match[1]);
  }
  return null;
}

async function resolveBearerToken(token: string): Promise<ProfileRecord | null> {
  const db = getSupabaseAdmin();
  const tokenHash = hashBearerToken(token);
  const { data, error } = await db
    .from('api_tokens')
    .select('expires_at, profiles(*)')
    .eq('token_hash', tokenHash)
    .maybeSingle();

  if (error || !data || !data.profiles) return null;
  if (new Date(data.expires_at).getTime() < Date.now()) return null;
  return data.profiles as unknown as ProfileRecord;
}

/** Resolves authenticated user profile: Authorization header -> Clerk session -> guest cookie. */
export async function resolveAuthContext(req: Request): Promise<ProfileRecord | null> {
  const db = getSupabaseAdmin();
  const headerBearer = extractHeaderBearer(req);
  if (headerBearer) return resolveBearerToken(headerBearer);

  if (isClerkConfigured()) {
    try {
      const { userId } = await auth();
      if (userId) {
        const { data: existing } = await db
          .from('profiles')
          .select('*')
          .eq('clerk_user_id', userId)
          .maybeSingle();
        if (existing) return existing as ProfileRecord;

        const user = await currentUser();
        const email = user?.emailAddresses?.[0]?.emailAddress ?? null;
        const displayName =
          [user?.firstName, user?.lastName].filter(Boolean).join(' ') || user?.username || email || 'Twiggy User';
        const centroid = getCityCentroid('Bengaluru');

        const { data: created, error } = await db
          .from('profiles')
          .insert({
            clerk_user_id: userId,
            email,
            display_name: displayName,
            diet: 'veg',
            allergens: [],
            city: 'Bengaluru',
            address: 'Indiranagar, Bengaluru',
            lat: centroid.lat,
            lng: centroid.lng,
            default_budget: 500,
            is_eval_user: false,
          })
          .select('*')
          .single();

        if (error) throw error;
        return created as ProfileRecord;
      }
    } catch {
      // fall through to guest cookie only if Clerk session lookup fails
    }
  }

  const cookieBearer = extractCookieBearer(req);
  if (cookieBearer) return resolveBearerToken(cookieBearer);

  return null;
}

/** Required contract: POST /api/eval/token creates an isolated fresh user + profile + bearer token. */
export async function createProfileAndToken(input: {
  diet?: string;
  allergens?: string[];
  city?: string;
  budget?: number;
  address?: string;
  displayName?: string;
  isEvalUser?: boolean;
}): Promise<{ token: string; profile: ProfileRecord }> {
  const db = getSupabaseAdmin();
  const diet = normalizeDiet(input.diet ?? 'veg');
  const allergens = normalizeAllergens(input.allergens ?? []);
  const city = normalizeCity(input.city ?? 'Bengaluru');
  const centroid = getCityCentroid(city);
  const defaultBudget =
    typeof input.budget === 'number' && Number.isFinite(input.budget) && input.budget > 0
      ? Math.round(input.budget)
      : 500;

  const { data: profile, error: profErr } = await db
    .from('profiles')
    .insert({
      display_name: input.displayName ?? (input.isEvalUser ? 'Eval User' : 'Guest User'),
      diet,
      allergens,
      city,
      address: input.address?.trim() || `Central ${city}`,
      lat: centroid.lat,
      lng: centroid.lng,
      default_budget: defaultBudget,
      is_eval_user: input.isEvalUser ?? true,
    })
    .select('*')
    .single();

  if (profErr || !profile) throw profErr ?? new Error('Failed to create profile');

  const token = generateBearerToken();
  const tokenHash = hashBearerToken(token);
  const { error: tokErr } = await db.from('api_tokens').insert({
    user_id: profile.id,
    token_hash: tokenHash,
    label: input.isEvalUser ? 'eval' : 'session',
  });

  if (tokErr) throw tokErr;
  return { token, profile: profile as ProfileRecord };
}

export async function updateUserProfile(
  userId: string,
  patch: {
    diet?: string;
    allergens?: string[];
    city?: string;
    address?: string;
    default_budget?: number;
    display_name?: string;
  },
): Promise<ProfileRecord> {
  const db = getSupabaseAdmin();
  const update: Record<string, unknown> = { updated_at: new Date().toISOString() };

  if (patch.diet !== undefined) update.diet = normalizeDiet(patch.diet);
  if (patch.allergens !== undefined) update.allergens = normalizeAllergens(patch.allergens);
  if (patch.city !== undefined) {
    const city = normalizeCity(patch.city);
    const c = getCityCentroid(city);
    update.city = city;
    update.lat = c.lat;
    update.lng = c.lng;
    if (patch.address === undefined) {
      update.address = `Central ${city}`;
    }
  }
  if (patch.address !== undefined && patch.address.trim()) update.address = patch.address.trim();
  if (patch.default_budget !== undefined && patch.default_budget > 0) {
    update.default_budget = Math.round(patch.default_budget);
  }
  if (patch.display_name !== undefined) update.display_name = patch.display_name.trim();

  const { data, error } = await db
    .from('profiles')
    .update(update)
    .eq('id', userId)
    .select('*')
    .single();

  if (error || !data) throw error ?? new Error('Profile update failed');
  return data as ProfileRecord;
}
