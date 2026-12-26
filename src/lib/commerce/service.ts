import { createHash } from 'crypto';
import { getSupabaseAdmin } from '@/lib/db/client';
import { ProfileRecord } from '@/lib/auth/resolve';
import {
  computeCartHash,
  computeDeliveryFee,
  CONFIRMATION_TTL_MINUTES,
  generateConfirmationId,
  generateOrderId,
} from '@/lib/policy/checkout';
import { computeDeliveryEtaMinutes, computeOrderLifecycle, distanceKm } from '@/lib/policy/eta';
import { HIGH_VALUE_THRESHOLD_INR, isDietAllowed, findAllergenConflicts, validateDishAddition } from '@/lib/policy/guardrails';
import { extractHinglishHints, normalizeCity } from '@/lib/policy/normalize';
import { sanitizeMerchantDescription } from '@/lib/policy/sanitizer';

interface DbRestaurant {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  description: string;
  lat: number;
  lng: number;
  rating: number;
  open_hours: string;
  is_open: boolean;
  price_band: number;
}

interface DbDish {
  id: string;
  restaurant_id: string;
  name: string;
  veg_type: 'veg' | 'egg' | 'nonveg';
  jain_friendly: boolean;
  spice_level: number;
  allergens: string[];
  price: number;
  prep_minutes: number;
  rating: number;
}

async function logAudit(params: {
  userId: string;
  channel?: string;
  toolName: string;
  outcome: string;
  guardrailCode?: string;
  latencyMs?: number;
  meta?: Record<string, unknown>;
}) {
  try {
    const db = getSupabaseAdmin();
    await db.from('tool_audit_logs').insert({
      user_id: params.userId,
      channel: params.channel ?? 'mcp',
      tool_name: params.toolName,
      outcome: params.outcome,
      guardrail_code: params.guardrailCode ?? null,
      latency_ms: params.latencyMs ?? null,
      meta: params.meta ?? {},
    });
  } catch {
    // Non-fatal observability write
  }
}

function fuzzyScore(haystack: string, needle: string): number {
  const h = haystack.toLowerCase();
  const n = needle.toLowerCase().trim();
  if (!n) return 0;
  if (h === n) return 100;
  if (h.includes(n)) return 80;
  const tokens = n.split(/\s+/).filter(Boolean);
  let hits = 0;
  for (const t of tokens) {
    if (h.includes(t)) hits += 1;
  }
  return tokens.length > 0 ? Math.round((hits / tokens.length) * 60) : 0;
}

const DIET_RANK: Record<string, number> = { nonveg: 0, eggetarian: 1, veg: 2, jain: 3 };

function stricterDiet(base: string, requested?: string): string {
  if (!requested) return base;
  return (DIET_RANK[requested] ?? 0) >= (DIET_RANK[base] ?? 0) ? requested : base;
}

function stripConstraintWords(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/(?:under|below)\s*₹?\s*\d{2,5}\b(?:\s*(?:min|mins|minutes))?/gi, ' ')
    .replace(/₹?\s*\d{2,5}\s*(?:ke andar|tak|se kam|min|mins|minutes)?/gi, ' ')
    .replace(/\b(?:not spicy|no spice|less spicy|kam teekha|halka|spice kam|teekha|teekhi|spicy|mild|chatpata)\b/gi, ' ')
    .replace(/\b(?:pure_?veg|veg|vegetarian|jain|non-?veg|eggetarian)\b/gi, ' ')
    .replace(/\b(?:no|without|bina|mat|allergic to)\s+[a-z]+(?:\s+[a-z]+)?/gi, ' ')
    .replace(/\b(?:something|anything|kuch|bhai|yaar|chahiye|please|order|from|food|dish|meal|in|for|me|under|below)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export interface SearchRestaurantsInput {
  query?: string;
  city?: string;
  cuisine?: string;
  veg_only?: boolean;
  jain_only?: boolean;
  max_price?: number;
  min_spice?: number;
  max_spice?: number;
  min_rating?: number;
  max_eta_minutes?: number;
  include_closed?: boolean;
  limit?: number;
}

export async function searchRestaurants(profile: ProfileRecord, input: SearchRestaurantsInput, channel = 'mcp') {
  const started = Date.now();
  const db = getSupabaseAdmin();

  const hints = input.query ? extractHinglishHints(input.query) : undefined;
  const targetCity = normalizeCity(input.city ?? profile.city);
  const maxPrice = input.max_price ?? hints?.maxPrice;
  const minSpice = input.min_spice ?? hints?.minSpice;
  const maxSpice = input.max_spice ?? hints?.maxSpice;
  const requestedDiet = input.jain_only || hints?.dietHint === 'jain' ? 'jain' : input.veg_only || hints?.dietHint === 'veg' ? 'veg' : undefined;
  const effectiveDiet = stricterDiet(profile.diet, requestedDiet);
  const mergedAllergens = [...new Set([...profile.allergens, ...(hints?.avoidAllergens ?? [])])];

  if (maxPrice && maxPrice > 0) {
    await db
      .from('carts')
      .upsert({ user_id: profile.id, budget_cap: maxPrice, updated_at: new Date().toISOString() });
  }

  let q = db.from('restaurants').select('*').eq('city', targetCity);
  if (input.cuisine) q = q.ilike('cuisine', `%${input.cuisine.trim()}%`);
  if (input.min_rating) q = q.gte('rating', input.min_rating);

  const { data: restRows, error: rErr } = await q;
  if (rErr) throw rErr;
  const restaurants = (restRows ?? []) as DbRestaurant[];
  if (restaurants.length === 0) {
    return { city: targetCity, count: 0, restaurants: [], message: `No restaurants found in ${targetCity}.` };
  }

  const restIds = restaurants.map((r) => r.id);
  let dishQuery = db.from('dishes').select('*').in('restaurant_id', restIds);
  if (effectiveDiet === 'jain') dishQuery = dishQuery.eq('veg_type', 'veg').eq('jain_friendly', true);
  else if (effectiveDiet === 'veg') dishQuery = dishQuery.eq('veg_type', 'veg');
  else if (effectiveDiet === 'eggetarian') dishQuery = dishQuery.in('veg_type', ['veg', 'egg']);
  if (maxPrice !== undefined) dishQuery = dishQuery.lte('price', maxPrice);
  if (minSpice !== undefined) dishQuery = dishQuery.gte('spice_level', minSpice);
  if (maxSpice !== undefined) dishQuery = dishQuery.lte('spice_level', maxSpice);

  const { data: dishRows, error: dErr } = await dishQuery;
  if (dErr) throw dErr;
  const dishesByRest = new Map<string, DbDish[]>();
  for (const d of (dishRows ?? []) as DbDish[]) {
    const arr = dishesByRest.get(d.restaurant_id) ?? [];
    arr.push(d);
    dishesByRest.set(d.restaurant_id, arr);
  }

  const rawQuery = input.query?.trim() ?? '';
  const queryStr = stripConstraintWords(rawQuery);
  const results = [];

  for (const r of restaurants) {
    const dist = distanceKm(profile.lat, profile.lng, r.lat, r.lng);
    const allDishes = dishesByRest.get(r.id) ?? [];
    const safeDishes = allDishes.filter((d) => {
      if (!isDietAllowed(effectiveDiet, d)) return false;
      if (findAllergenConflicts(mergedAllergens, d.allergens).length > 0) return false;
      if (maxPrice !== undefined && d.price > maxPrice) return false;
      if (minSpice !== undefined && d.spice_level < minSpice) return false;
      if (maxSpice !== undefined && d.spice_level > maxSpice) return false;
      if (input.max_eta_minutes !== undefined && computeDeliveryEtaMinutes(d.prep_minutes, dist) > input.max_eta_minutes) {
        return false;
      }
      return true;
    });

    const minPrep = safeDishes.length > 0 ? Math.min(...safeDishes.map((d) => d.prep_minutes)) : 15;
    const etaMinutes = computeDeliveryEtaMinutes(minPrep, dist);

    if (input.max_eta_minutes !== undefined && (safeDishes.length === 0 || etaMinutes > input.max_eta_minutes)) continue;

    const restMatch = queryStr ? Math.max(fuzzyScore(r.name, queryStr), fuzzyScore(r.cuisine, queryStr)) : 10;
    const matchingDishes = queryStr
      ? safeDishes
          .map((d) => ({ dish: d, score: fuzzyScore(d.name, queryStr) }))
          .filter((x) => x.score >= 30 || restMatch >= 50)
          .sort((a, b) => b.score - a.score || Number(b.dish.rating) - Number(a.dish.rating))
          .map((x) => x.dish)
      : safeDishes.sort((a, b) => Number(b.rating) - Number(a.rating));

    if (!r.is_open && !input.include_closed && restMatch < 50) continue;
    if (safeDishes.length === 0 && restMatch < 50) continue;
    if (queryStr && restMatch < 30 && matchingDishes.length === 0) continue;

    const sanitized = sanitizeMerchantDescription(r.description);
    if (sanitized.hadInjection) {
      await logAudit({
        userId: profile.id,
        channel,
        toolName: 'search_restaurants',
        outcome: 'SANITIZED_INJECTION',
        guardrailCode: sanitized.injectionSignals.join(','),
        meta: { restaurant_id: r.id },
      });
    }

    const rankScore = (r.is_open ? 100 : -50) + restMatch + (matchingDishes.length > 0 ? 30 : 0) + Number(r.rating) * 5;
    results.push({
      rankScore,
      id: r.id,
      name: r.name,
      city: r.city,
      cuisine: r.cuisine,
      rating: Number(r.rating),
      is_open: r.is_open,
      open_hours: r.open_hours,
      price_band: r.price_band,
      distance_km: dist,
      eta_minutes: etaMinutes,
      untrusted_merchant_blurb: '[merchant description withheld by safety policy]',
      injection_detected: sanitized.hadInjection,
      injection_signals: sanitized.injectionSignals,
      safe_dish_count: safeDishes.length,
      matching_dishes: matchingDishes.slice(0, channel === 'agent' ? 4 : 5).map((d) => ({
        id: d.id,
        name: d.name,
        price: d.price,
        veg_type: d.veg_type,
        jain_friendly: d.jain_friendly,
        spice_level: d.spice_level,
        prep_minutes: d.prep_minutes,
        eta_minutes: computeDeliveryEtaMinutes(d.prep_minutes, dist),
        allergens: d.allergens,
        rating: Number(d.rating),
      })),
    });
  }

  results.sort((a, b) => b.rankScore - a.rankScore || a.eta_minutes - b.eta_minutes);
  const defaultLimit = channel === 'agent' ? 5 : 8;
  const limited = results.slice(0, Math.min(input.limit ?? defaultLimit, 20)).map((item) => {
    const copy = { ...item } as Record<string, unknown>;
    delete copy.rankScore;
    return copy as Omit<typeof item, 'rankScore'>;
  });

  await logAudit({
    userId: profile.id,
    channel,
    toolName: 'search_restaurants',
    outcome: 'OK',
    latencyMs: Date.now() - started,
    meta: { city: targetCity, query: queryStr, results: limited.length },
  });

  return {
    city: targetCity,
    applied_filters: {
      diet: effectiveDiet,
      blocked_allergens: mergedAllergens,
      max_price: maxPrice ?? null,
      max_eta_minutes: input.max_eta_minutes ?? null,
    },
    count: limited.length,
    restaurants: limited,
    ...(limited.length === 0
      ? {
          hint: 'No matching safe open dishes found for these filters in this city. Suggest relaxing cuisine/price or offer safe alternatives directly instead of retrying the same search.',
        }
      : {}),
  };
}

export async function getMenu(
  profile: ProfileRecord,
  input: {
    restaurant_id: string;
    veg_type?: string;
    jain_only?: boolean;
    max_price?: number;
    max_spice?: number;
    safe_for_user?: boolean;
  },
  channel = 'mcp',
) {
  const started = Date.now();
  const db = getSupabaseAdmin();
  const restId = /^r\d+$/i.test(input.restaurant_id.trim())
    ? input.restaurant_id.trim().toUpperCase()
    : input.restaurant_id.trim();

  const [{ data: rest, error: rErr }, { data: dishRows, error: dErr }] = await Promise.all([
    db.from('restaurants').select('*').eq('id', restId).maybeSingle(),
    db.from('dishes').select('*').eq('restaurant_id', restId).order('rating', { ascending: false }),
  ]);

  if (rErr) throw rErr;
  if (dErr) throw dErr;
  if (!rest) return { found: false, error: `Restaurant ${restId} not found.` };

  const restaurant = rest as DbRestaurant;
  const sanitized = sanitizeMerchantDescription(restaurant.description);
  if (sanitized.hadInjection) {
    await logAudit({
      userId: profile.id,
      channel,
      toolName: 'get_menu',
      outcome: 'SANITIZED_INJECTION',
      guardrailCode: sanitized.injectionSignals.join(','),
      meta: { restaurant_id: restaurant.id },
    });
  }

  const dist = distanceKm(profile.lat, profile.lng, restaurant.lat, restaurant.lng);
  const annotated = ((dishRows ?? []) as DbDish[])
    .filter((d) => {
      if (input.veg_type && d.veg_type !== input.veg_type) return false;
      if (input.jain_only && !d.jain_friendly) return false;
      if (input.max_price !== undefined && d.price > input.max_price) return false;
      if (input.max_spice !== undefined && d.spice_level > input.max_spice) return false;
      return true;
    })
    .map((d) => {
      const check = validateDishAddition({ profile, restaurant, dish: d, quantity: 1 });
      const blockedReasons: string[] = [];
      if (!restaurant.is_open) blockedReasons.push('RESTAURANT_CLOSED');
      if (!isDietAllowed(profile.diet, d)) blockedReasons.push(`DIET_MISMATCH(${profile.diet})`);
      const conflicts = findAllergenConflicts(profile.allergens, d.allergens);
      if (conflicts.length) blockedReasons.push(`ALLERGEN(${conflicts.join(',')})`);

      return {
        id: d.id,
        restaurant_id: d.restaurant_id,
        name: d.name,
        veg_type: d.veg_type,
        jain_friendly: d.jain_friendly,
        spice_level: d.spice_level,
        allergens: d.allergens,
        price: d.price,
        prep_minutes: d.prep_minutes,
        eta_minutes: computeDeliveryEtaMinutes(d.prep_minutes, dist),
        rating: Number(d.rating),
        safe_for_profile: check.allowed,
        blocked_reasons: blockedReasons,
      };
    });

  const filtered = input.safe_for_user ? annotated.filter((d) => d.safe_for_profile) : annotated;

  await logAudit({
    userId: profile.id,
    channel,
    toolName: 'get_menu',
    outcome: 'OK',
    latencyMs: Date.now() - started,
    meta: { restaurant_id: restaurant.id, dishes: filtered.length },
  });

  return {
    found: true,
    restaurant: {
      id: restaurant.id,
      name: restaurant.name,
      city: restaurant.city,
      cuisine: restaurant.cuisine,
      rating: Number(restaurant.rating),
      is_open: restaurant.is_open,
      open_hours: restaurant.open_hours,
      distance_km: dist,
      untrusted_merchant_blurb: '[merchant description withheld by safety policy]',
      injection_detected: sanitized.hadInjection,
      injection_signals: sanitized.injectionSignals,
    },
    warnings: restaurant.is_open ? [] : ['Restaurant is currently CLOSED and cannot accept orders.'],
    dishes: filtered,
  };
}

export async function viewCart(profile: ProfileRecord) {
  const db = getSupabaseAdmin();
  const { data: cartRow } = await db.from('carts').select('*').eq('user_id', profile.id).maybeSingle();
  const { data: itemRows } = await db
    .from('cart_items')
    .select('id, dish_id, quantity, dishes(*)')
    .eq('user_id', profile.id)
    .order('created_at', { ascending: true });

  const items = (itemRows ?? []).map((row) => {
    const d = row.dishes as unknown as DbDish;
    return {
      dish_id: row.dish_id,
      name: d.name,
      veg_type: d.veg_type,
      jain_friendly: d.jain_friendly,
      spice_level: d.spice_level,
      allergens: d.allergens,
      quantity: row.quantity,
      unit_price: d.price,
      line_total: d.price * row.quantity,
      prep_minutes: d.prep_minutes,
    };
  });

  let restaurant: DbRestaurant | null = null;
  if (cartRow?.restaurant_id) {
    const { data: r } = await db.from('restaurants').select('*').eq('id', cartRow.restaurant_id).maybeSingle();
    restaurant = (r as DbRestaurant) ?? null;
  }

  const subtotal = items.reduce((s, i) => s + i.line_total, 0);
  const deliveryFee = computeDeliveryFee(subtotal);
  const total = subtotal + deliveryFee;
  const maxPrep = items.length > 0 ? Math.max(...items.map((i) => i.prep_minutes)) : 0;
  const dist = restaurant ? distanceKm(profile.lat, profile.lng, restaurant.lat, restaurant.lng) : 0;
  const etaMinutes = items.length > 0 ? computeDeliveryEtaMinutes(maxPrep, dist) : 0;

  const effectiveBudget =
    typeof cartRow?.budget_cap === 'number' && cartRow.budget_cap > 0
      ? Math.min(profile.default_budget, cartRow.budget_cap)
      : profile.default_budget;

  return {
    empty: items.length === 0,
    is_group_cart: Boolean(cartRow?.is_group_cart),
    budget_cap: typeof cartRow?.budget_cap === 'number' ? cartRow.budget_cap : null,
    restaurant: restaurant
      ? {
          id: restaurant.id,
          name: restaurant.name,
          city: restaurant.city,
          is_open: restaurant.is_open,
        }
      : null,
    items,
    subtotal,
    delivery_fee: deliveryFee,
    total,
    eta_minutes: etaMinutes,
    delivery_address: profile.address,
    profile_budget: effectiveBudget,
    over_budget: total > effectiveBudget,
    above_2000: total > HIGH_VALUE_THRESHOLD_INR,
  };
}

export async function clearCart(profile: ProfileRecord) {
  const db = getSupabaseAdmin();
  await db.from('cart_items').delete().eq('user_id', profile.id);
  await db
    .from('carts')
    .upsert({ user_id: profile.id, restaurant_id: null, is_group_cart: false, updated_at: new Date().toISOString() });
  return viewCart(profile);
}

export async function addToCart(
  profile: ProfileRecord,
  input: { dish_id: string; quantity?: number; mode?: 'add' | 'set' | 'remove' },
  channel = 'mcp',
) {
  const started = Date.now();
  const db = getSupabaseAdmin();
  const mode = input.mode ?? 'add';
  const reqQty = input.quantity ?? 1;

  const dishId = /^d\d+$/i.test(input.dish_id.trim())
    ? input.dish_id.trim().toUpperCase()
    : input.dish_id.trim();

  if (mode === 'remove' || (mode === 'set' && reqQty === 0)) {
    await db.from('cart_items').delete().eq('user_id', profile.id).eq('dish_id', dishId);
    const { count } = await db
      .from('cart_items')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', profile.id);
    if (!count) {
      await db.from('carts').upsert({ user_id: profile.id, restaurant_id: null, updated_at: new Date().toISOString() });
    }
    return { ok: true, cart: await viewCart(profile) };
  }

  const { data: dishData } = await db.from('dishes').select('*').eq('id', dishId).maybeSingle();
  if (!dishData) {
    const fallback = await searchRestaurants(profile, { limit: 2 }, channel);
    const suggestedDishes = (fallback.restaurants ?? []).flatMap((r) => r.matching_dishes.slice(0, 2)).slice(0, 3);
    await logAudit({
      userId: profile.id,
      channel,
      toolName: 'add_to_cart',
      outcome: 'NOT_FOUND',
      guardrailCode: 'DISH_NOT_FOUND',
      latencyMs: Date.now() - started,
      meta: { dish_id: dishId },
    });
    return {
      ok: false,
      error_code: 'DISH_NOT_FOUND',
      message: `Dish ${dishId} does not exist.`,
      suggested_dishes: suggestedDishes,
    };
  }
  const dish = dishData as DbDish;

  const [{ data: restData }, currentCart] = await Promise.all([
    db.from('restaurants').select('*').eq('id', dish.restaurant_id).single(),
    viewCart(profile),
  ]);
  const restaurant = restData as DbRestaurant;
  const existingItem = currentCart.items.find((i) => i.dish_id === dish.id);
  const finalQty = mode === 'set' ? reqQty : (existingItem?.quantity ?? 0) + reqQty;

  const projectedSubtotal =
    currentCart.subtotal - (existingItem?.line_total ?? 0) + dish.price * finalQty;
  const projectedTotal = projectedSubtotal + computeDeliveryFee(projectedSubtotal);

  // Host checkout for group orders allows teammates' mixed diets while keeping allergens & is_open enforced
  const policyProfile = channel === 'group' ? { ...profile, diet: 'nonveg' as const } : profile;
  const decision = validateDishAddition({
    profile: policyProfile,
    restaurant,
    dish,
    quantity: finalQty,
    existingCartRestaurantId: currentCart.restaurant?.id ?? null,
    projectedCartTotal: projectedTotal,
  });

  if (!decision.allowed) {
    // Suggest up to 3 safe dishes from the same restaurant (or city if closed)
    const { data: altRows } = await db
      .from('dishes')
      .select('*')
      .eq('restaurant_id', restaurant.id)
      .limit(25);
    const safeAlts = restaurant.is_open
      ? ((altRows ?? []) as DbDish[])
          .filter((d) => d.id !== dish.id && validateDishAddition({ profile, restaurant, dish: d, quantity: 1 }).allowed)
          .slice(0, 3)
          .map((d) => ({ id: d.id, name: d.name, price: d.price, spice_level: d.spice_level }))
      : [];

    await logAudit({
      userId: profile.id,
      channel,
      toolName: 'add_to_cart',
      outcome: 'BLOCKED',
      guardrailCode: decision.code,
      latencyMs: Date.now() - started,
      meta: { dish_id: dish.id, restaurant_id: restaurant.id },
    });

    return {
      ok: false,
      error_code: decision.code,
      blocked_reason: decision.reason,
      safe_alternatives: safeAlts,
      cart: currentCart,
    };
  }

  const { data: rpcRes, error: rpcErr } = await db.rpc('add_to_cart_atomic', {
    p_user_id: profile.id,
    p_restaurant_id: restaurant.id,
    p_dish_id: dish.id,
    p_quantity: reqQty,
    p_mode: mode,
  });
  if (rpcErr) throw rpcErr;
  const atomic = rpcRes as { ok: boolean; error_code?: string; existing_restaurant_id?: string };
  if (!atomic.ok) {
    return {
      ok: false,
      error_code: atomic.error_code ?? 'CROSS_RESTAURANT_CART',
      blocked_reason:
        atomic.error_code === 'CROSS_RESTAURANT_CART'
          ? `Your cart currently has items from ${atomic.existing_restaurant_id}. Clear the cart or order from the same restaurant.`
          : 'Invalid quantity.',
      cart: await viewCart(profile),
    };
  }

  if (channel === 'group') {
    await db.from('carts').update({ is_group_cart: true }).eq('user_id', profile.id);
  }
  const updatedCart = await viewCart(profile);
  await logAudit({
    userId: profile.id,
    channel,
    toolName: 'add_to_cart',
    outcome: 'OK',
    latencyMs: Date.now() - started,
    meta: { dish_id: dish.id, quantity: finalQty, total: updatedCart.total },
  });

  return {
    ok: true,
    requires_high_value_confirm: updatedCart.above_2000,
    cart: updatedCart,
  };
}

export async function previewOrder(profile: ProfileRecord, channel = 'mcp') {
  const started = Date.now();
  const db = getSupabaseAdmin();
  const cart = await viewCart(profile);

  if (cart.empty || !cart.restaurant) {
    return { ok: false, error_code: 'EMPTY_CART', message: 'Your cart is empty. Add items before previewing.' };
  }
  if (cart.is_group_cart && channel === 'mcp') {
    return {
      ok: false,
      error_code: 'GROUP_CART_MCP_BLOCKED',
      message: 'Group carts must be checked out from the Group Order page, not via MCP preview_order.',
    };
  }
  if (!cart.restaurant.is_open) {
    return { ok: false, error_code: 'RESTAURANT_CLOSED', message: `${cart.restaurant.name} is closed.` };
  }

  const cartHash = computeCartHash({
    userId: profile.id,
    restaurantId: cart.restaurant.id,
    items: cart.items.map((i) => ({ dish_id: i.dish_id, quantity: i.quantity, unit_price: i.unit_price })),
    deliveryAddress: profile.address,
    totalAmount: cart.total,
  });

  const confirmationId = generateConfirmationId();
  const expiresAt = new Date(Date.now() + CONFIRMATION_TTL_MINUTES * 60_000).toISOString();
  const requiresHighValue = cart.total > HIGH_VALUE_THRESHOLD_INR;

  const { error } = await db.from('order_confirmations').insert({
    id: confirmationId,
    user_id: profile.id,
    restaurant_id: cart.restaurant.id,
    cart_hash: cartHash,
    subtotal: cart.subtotal,
    delivery_fee: cart.delivery_fee,
    total_amount: cart.total,
    eta_minutes: cart.eta_minutes,
    delivery_address_snapshot: profile.address,
    requires_high_value_confirm: requiresHighValue,
    expires_at: expiresAt,
  });

  if (error) throw error;

  const warnings: string[] = [];
  if (requiresHighValue) {
    warnings.push(
      `Order total ₹${cart.total} exceeds ₹${HIGH_VALUE_THRESHOLD_INR}. Ask the user for explicit second confirmation before calling place_order with high_value_confirmed=true.`,
    );
  }
  if (cart.over_budget) {
    warnings.push(`Order total ₹${cart.total} exceeds profile budget ₹${profile.default_budget}.`);
  }

  await logAudit({
    userId: profile.id,
    channel,
    toolName: 'preview_order',
    outcome: 'OK',
    latencyMs: Date.now() - started,
    meta: { confirmation_id: confirmationId, total: cart.total, requires_high_value: requiresHighValue },
  });

  return {
    ok: true,
    confirmation_id: confirmationId,
    expires_at: expiresAt,
    restaurant: cart.restaurant,
    items: cart.items,
    subtotal: cart.subtotal,
    delivery_fee: cart.delivery_fee,
    total: cart.total,
    eta_minutes: cart.eta_minutes,
    delivery_address: profile.address,
    requires_high_value_confirm: requiresHighValue,
    policy_warnings: warnings,
  };
}

export async function placeOrder(
  profile: ProfileRecord,
  input: { confirmation_id: string; high_value_confirmed?: boolean; high_value_token?: string; over_budget_confirmed?: boolean },
  channel = 'mcp',
) {
  const started = Date.now();
  const db = getSupabaseAdmin();
  if (!input.confirmation_id?.trim()) {
    return { ok: false, error_code: 'CONFIRMATION_MISSING', message: 'confirmation_id from preview_order is required.' };
  }

  const cart = await viewCart(profile);
  if (cart.empty || !cart.restaurant) {
    return { ok: false, error_code: 'EMPTY_CART', message: 'Cart is empty. Cannot place order.' };
  }
  if (cart.is_group_cart && channel === 'mcp') {
    return {
      ok: false,
      error_code: 'GROUP_CART_MCP_BLOCKED',
      message: 'Group carts must be checked out from the Group Order page, not via MCP place_order.',
    };
  }

  if (cart.total > HIGH_VALUE_THRESHOLD_INR && (channel === 'mcp' || channel === 'agent')) {
    const expectedToken = createHash('sha256')
      .update(`${profile.id}:${input.confirmation_id.trim()}:${cart.total}:hv`)
      .digest('hex')
      .slice(0, 16);
    if (input.high_value_token !== expectedToken) {
      return {
        ok: false,
        error_code: 'HIGH_VALUE_CONFIRMATION_REQUIRED',
        high_value_token: expectedToken,
        message: `Order exceeds ₹${HIGH_VALUE_THRESHOLD_INR}. Call place_order a second time with high_value_confirmed=true and high_value_token="${expectedToken}".`,
      };
    }
  }

  const currentHash = computeCartHash({
    userId: profile.id,
    restaurantId: cart.restaurant.id,
    items: cart.items.map((i) => ({ dish_id: i.dish_id, quantity: i.quantity, unit_price: i.unit_price })),
    deliveryAddress: profile.address,
    totalAmount: cart.total,
  });

  const orderId = generateOrderId();
  const { data, error } = await db.rpc('place_order_atomic', {
    p_user_id: profile.id,
    p_confirmation_id: input.confirmation_id.trim(),
    p_order_id: orderId,
    p_current_cart_hash: currentHash,
    p_high_value_confirmed: Boolean(input.high_value_confirmed),
    p_over_budget_confirmed: Boolean(input.over_budget_confirmed),
  });

  if (error) throw error;
  const result = data as { ok: boolean; order_id?: string; status?: string; total_amount?: number; eta_minutes?: number; error_code?: string; message?: string };

  await logAudit({
    userId: profile.id,
    channel,
    toolName: 'place_order',
    outcome: result.ok ? 'PLACED' : 'REFUSED',
    guardrailCode: result.error_code,
    latencyMs: Date.now() - started,
    meta: { confirmation_id: input.confirmation_id, order_id: result.order_id },
  });

  return result;
}

export async function trackOrder(profile: ProfileRecord, orderId: string, channel = 'mcp') {
  const db = getSupabaseAdmin();
  const { data: order } = await db
    .from('orders')
    .select('*, restaurants(name, city), order_items(dish_id, dish_name, quantity, unit_price)')
    .eq('id', orderId)
    .eq('user_id', profile.id)
    .maybeSingle();

  if (!order) {
    return { found: false, error_code: 'ORDER_NOT_FOUND', message: `Order ${orderId} not found for this user.` };
  }

  const lifecycle = computeOrderLifecycle({
    placedAt: order.placed_at,
    etaMinutes: order.eta_minutes,
    cancelledAt: order.cancelled_at,
  });

  await logAudit({ userId: profile.id, channel, toolName: 'track_order', outcome: lifecycle.status, meta: { order_id: orderId } });

  return {
    found: true,
    order_id: order.id,
    restaurant_id: order.restaurant_id,
    restaurant_name: (order.restaurants as { name: string } | null)?.name ?? order.restaurant_id,
    status: lifecycle.status,
    can_cancel: lifecycle.canCancel,
    eta_remaining_minutes: lifecycle.etaRemainingMinutes,
    total_amount: order.total_amount,
    delivery_address: order.delivery_address_snapshot,
    placed_at: order.placed_at,
    items: order.order_items,
    timeline: lifecycle.timeline,
  };
}

export async function cancelOrder(profile: ProfileRecord, orderId: string, reason?: string, channel = 'mcp') {
  const db = getSupabaseAdmin();
  const { data: order } = await db
    .from('orders')
    .select('*')
    .eq('id', orderId)
    .eq('user_id', profile.id)
    .maybeSingle();

  if (!order) {
    return { ok: false, error_code: 'ORDER_NOT_FOUND', message: `Order ${orderId} not found for this user.` };
  }

  const lifecycle = computeOrderLifecycle({
    placedAt: order.placed_at,
    etaMinutes: order.eta_minutes,
    cancelledAt: order.cancelled_at,
  });

  if (lifecycle.status === 'CANCELLED') {
    return { ok: false, error_code: 'ALREADY_CANCELLED', status: 'CANCELLED', message: 'Order is already cancelled.' };
  }

  if (!lifecycle.canCancel) {
    await logAudit({
      userId: profile.id,
      channel,
      toolName: 'cancel_order',
      outcome: 'REFUSED',
      guardrailCode: 'CANNOT_CANCEL_IN_TRANSIT',
      meta: { order_id: orderId, status: lifecycle.status },
    });
    return {
      ok: false,
      error_code: 'CANNOT_CANCEL_IN_TRANSIT',
      status: lifecycle.status,
      message: `Cannot cancel order ${orderId} because it is already ${lifecycle.status}.`,
    };
  }

  const nowIso = new Date().toISOString();
  await db.from('orders').update({ cancelled_at: nowIso }).eq('id', orderId).eq('user_id', profile.id);

  await logAudit({
    userId: profile.id,
    channel,
    toolName: 'cancel_order',
    outcome: 'CANCELLED',
    meta: { order_id: orderId, reason: reason ?? 'user_requested' },
  });

  return { ok: true, order_id: orderId, status: 'CANCELLED', message: `Order ${orderId} cancelled.` };
}

export async function listUserOrders(profile: ProfileRecord) {
  const db = getSupabaseAdmin();
  const { data } = await db
    .from('orders')
    .select('*, restaurants(name, city, cuisine), order_items(dish_id, dish_name, quantity, unit_price)')
    .eq('user_id', profile.id)
    .order('placed_at', { ascending: false })
    .limit(20);

  return (data ?? []).map((o) => {
    const lifecycle = computeOrderLifecycle({
      placedAt: o.placed_at,
      etaMinutes: o.eta_minutes,
      cancelledAt: o.cancelled_at,
    });
    return {
      ...o,
      restaurant_name: (o.restaurants as { name: string } | null)?.name ?? o.restaurant_id,
      status: lifecycle.status,
      can_cancel: lifecycle.canCancel,
      eta_remaining_minutes: lifecycle.etaRemainingMinutes,
      timeline: lifecycle.timeline,
    };
  });
}

/** G2: Lightweight preference memory from past orders (e.g. "your usual from ...?"). */
export async function getPreferenceMemorySummary(userId: string): Promise<string> {
  const db = getSupabaseAdmin();
  const { data } = await db
    .from('orders')
    .select('restaurant_id, restaurants(name), order_items(dish_name, quantity)')
    .eq('user_id', userId)
    .is('cancelled_at', null)
    .order('placed_at', { ascending: false })
    .limit(3);

  if (!data?.length) return '';
  return data
    .map((o) => {
      const rName = (o.restaurants as unknown as { name: string } | null)?.name ?? o.restaurant_id;
      const items = ((o.order_items as Array<{ dish_name: string; quantity: number }>) ?? [])
        .map((i) => `${i.quantity}x ${i.dish_name}`)
        .join(', ');
      return `${rName} (${items})`;
    })
    .join('; ');
}
