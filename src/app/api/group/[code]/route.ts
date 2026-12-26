import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getSupabaseAdmin } from '@/lib/db/client';
import { resolveAuthContext } from '@/lib/auth/resolve';
import { addToCart, clearCart } from '@/lib/commerce/service';
import { normalizeAllergens } from '@/lib/policy/normalize';
import { checkRateLimit, getClientIp, rateLimitJsonResponse } from '@/lib/rate-limit';

export const runtime = 'nodejs';

const AddGroupItemBody = z.object({
  member_name: z.string().min(1).max(40),
  member_allergens: z.array(z.string()).optional().default([]),
  dish_id: z.string().min(1),
  quantity: z.number().int().min(1).max(20).default(1),
});

export async function GET(req: Request, context: { params: Promise<{ code: string }> }) {
  const rl = checkRateLimit(`group-get:${getClientIp(req)}`, 60, 60_000);
  if (!rl.allowed) return rateLimitJsonResponse(rl.retryAfterSec, 'Too many group requests.');

  const { code } = await context.params;
  const db = getSupabaseAdmin();

  const { data: group } = await db
    .from('group_orders')
    .select('*, restaurants(id, name, city, cuisine, is_open)')
    .eq('code', code)
    .maybeSingle();

  if (!group) return NextResponse.json({ error: 'Group order not found' }, { status: 404 });

  const { data: items } = await db
    .from('group_order_items')
    .select('id, member_name, member_allergens, member_avatar_url, dish_id, quantity, dishes(id, name, price, veg_type, allergens, spice_level)')
    .eq('group_code', code)
    .order('created_at', { ascending: true });

  const { data: menuDishes } = group.restaurant_id
    ? await db.from('dishes').select('*').eq('restaurant_id', group.restaurant_id).order('rating', { ascending: false })
    : { data: [] };

  const unionAllergens = [...new Set((items ?? []).flatMap((i) => i.member_allergens ?? []))].sort();
  const total = (items ?? []).reduce((sum, i) => {
    const price = (i.dishes as unknown as { price: number } | null)?.price ?? 0;
    return sum + price * i.quantity;
  }, 0);

  return NextResponse.json({ group, items: items ?? [], menu: menuDishes ?? [], union_allergens: unionAllergens, total });
}

export async function POST(req: Request, context: { params: Promise<{ code: string }> }) {
  const rl = checkRateLimit(`group-post:${getClientIp(req)}`, 40, 60_000);
  if (!rl.allowed) return rateLimitJsonResponse(rl.retryAfterSec, 'Too many group requests.');

  const { code } = await context.params;
  const db = getSupabaseAdmin();
  const body = await req.json().catch(() => ({}));

  // Toggle a member's green "Ready" signal (case-insensitive)
  if (body.action === 'toggle_ready') {
    const member = String(body.member_name ?? '').trim();
    if (!member) return NextResponse.json({ error: 'Missing member_name.' }, { status: 400 });
    const memberKey = member.toLowerCase();
    const { data: group } = await db.from('group_orders').select('ready_members').eq('code', code).maybeSingle();
    if (!group) return NextResponse.json({ error: 'Group order not found.' }, { status: 404 });
    const existing = ((group.ready_members as string[] | null) ?? []).filter(Boolean);
    const hasMember = existing.some((r) => r.trim().toLowerCase() === memberKey);
    const nextReady = hasMember
      ? existing.filter((r) => r.trim().toLowerCase() !== memberKey)
      : [...existing, member];
    const { error } = await db.from('group_orders').update({ ready_members: nextReady }).eq('code', code);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true, ready_members: nextReady });
  }

  // Reopen group so members can click "Return to Group" from checkout (requires sign-in)
  if (body.action === 'reopen_group') {
    const profile = await resolveAuthContext(req);
    if (!profile) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { error } = await db.from('group_orders').update({ status: 'OPEN' }).eq('code', code);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true, status: 'OPEN' });
  }

  // Equal-member action: signed-in member can update or delete an item in the shared basket
  if (body.action === 'update_item') {
    const profile = await resolveAuthContext(req);
    if (!profile) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const itemId = String(body.item_id ?? '').trim();
    const qty = Number(body.quantity);
    if (!itemId || !Number.isFinite(qty)) {
      return NextResponse.json({ error: 'Invalid item update payload.' }, { status: 400 });
    }
    const { data: group } = await db.from('group_orders').select('status, ready_members').eq('code', code).maybeSingle();
    if (!group || (group.status !== 'OPEN' && group.status !== 'CHECKOUT')) {
      return NextResponse.json({ error: 'Group order is closed.' }, { status: 400 });
    }
    const { data: targetRow } = await db
      .from('group_order_items')
      .select('member_name')
      .eq('id', itemId)
      .eq('group_code', code)
      .maybeSingle();

    if (qty <= 0) {
      const { error } = await db.from('group_order_items').delete().eq('id', itemId).eq('group_code', code);
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    } else {
      const { error } = await db
        .from('group_order_items')
        .update({ quantity: Math.min(50, Math.round(qty)) })
        .eq('id', itemId)
        .eq('group_code', code);
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // If a READY member edits or deletes an item, automatically reset them to ORDERING
    if (targetRow?.member_name) {
      const key = targetRow.member_name.trim().toLowerCase();
      const nextReady = ((group.ready_members as string[] | null) ?? []).filter(
        (r) => r.trim().toLowerCase() !== key,
      );
      await db.from('group_orders').update({ ready_members: nextReady }).eq('code', code);
    }
    return NextResponse.json({ ok: true, deleted: qty <= 0 });
  }

  // Equal-member action: mark group in CHECKOUT (triggers all teammates to redirect simultaneously!)
  if (body.action === 'checkout_into_cart') {
    const profile = await resolveAuthContext(req);
    if (!profile) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { data: group } = await db.from('group_orders').select('*').eq('code', code).maybeSingle();
    if (!group) {
      return NextResponse.json({ error: 'Group order not found.' }, { status: 404 });
    }
    if (group.host_user_id && group.host_user_id !== profile.id) {
      return NextResponse.json({ error: 'Only the group host can initiate checkout.' }, { status: 403 });
    }
    if (group.status === 'ORDERED') {
      return NextResponse.json({ error: 'Group order has already been placed.' }, { status: 400 });
    }

    const { data: items } = await db.from('group_order_items').select('*').eq('group_code', code);
    if (!items?.length) return NextResponse.json({ error: 'Group order has no items' }, { status: 400 });

    await clearCart(profile);
    const blocked: string[] = [];
    for (const item of items) {
      const res = await addToCart(profile, { dish_id: item.dish_id, quantity: item.quantity, mode: 'add' }, 'group');
      if (!res.ok) blocked.push(res.blocked_reason ?? item.dish_id);
    }

    await db.from('group_orders').update({ status: 'CHECKOUT' }).eq('code', code);
    return NextResponse.json({ ok: true, status: 'CHECKOUT', blocked_items: blocked });
  }

  if (body.action === 'mark_ordered') {
    const profile = await resolveAuthContext(req);
    if (!profile) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { data: group } = await db.from('group_orders').select('host_user_id').eq('code', code).maybeSingle();
    if (!group) return NextResponse.json({ error: 'Group order not found.' }, { status: 404 });
    if (group.host_user_id && group.host_user_id !== profile.id) {
      return NextResponse.json({ error: 'Only the group host can finalize and delete this group.' }, { status: 403 });
    }
    await db.from('group_order_items').delete().eq('group_code', code);
    await db.from('group_orders').delete().eq('code', code);
    return NextResponse.json({ ok: true, status: 'ORDERED', deleted: true });
  }

  const parsed = AddGroupItemBody.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid item', details: parsed.error.flatten() }, { status: 400 });
  }

  const { data: group } = await db
    .from('group_orders')
    .select('*, restaurants(is_open)')
    .eq('code', code)
    .maybeSingle();

  if (!group || group.status !== 'OPEN') {
    return NextResponse.json({ error: 'Group order is closed or missing.' }, { status: 404 });
  }
  if (!(group.restaurants as { is_open?: boolean } | null)?.is_open) {
    return NextResponse.json({ error: 'Restaurant is currently closed.' }, { status: 400 });
  }

  const [{ data: dish }, { data: existingItems }] = await Promise.all([
    db.from('dishes').select('*').eq('id', parsed.data.dish_id).maybeSingle(),
    db.from('group_order_items').select('member_allergens').eq('group_code', code),
  ]);
  if (!dish || dish.restaurant_id !== group.restaurant_id) {
    return NextResponse.json({ error: 'Dish does not belong to this group restaurant.' }, { status: 400 });
  }

  const memberAllergens = normalizeAllergens(parsed.data.member_allergens);
  const groupAllergens = new Set<string>(memberAllergens);
  for (const row of existingItems ?? []) {
    for (const a of (row.member_allergens as string[] | null) ?? []) groupAllergens.add(a);
  }
  const conflict = (dish.allergens ?? []).filter((a: string) => groupAllergens.has(a));
  if (conflict.length > 0) {
    return NextResponse.json(
      { error: `Blocked: ${dish.name} contains your declared allergen(s): ${conflict.join(', ')}` },
      { status: 400 },
    );
  }

  // Merge duplicate (member_name, dish_id) rows into one entry & save member's avatar + reset READY -> ORDERING
  const callerProfile = await resolveAuthContext(req).catch(() => null);
  const memberAvatar = callerProfile?.avatar_url ?? null;
  const trimmedName = parsed.data.member_name.trim();
  const memberKey = trimmedName.toLowerCase();

  // Auto-reset this member's ready status to ORDERING when they add an item
  const nextReadyAfterAdd = ((group.ready_members as string[] | null) ?? []).filter(
    (r) => r.trim().toLowerCase() !== memberKey,
  );
  await db.from('group_orders').update({ ready_members: nextReadyAfterAdd }).eq('code', code);

  const { data: existingLine } = await db
    .from('group_order_items')
    .select('id, quantity, member_allergens, member_avatar_url')
    .eq('group_code', code)
    .eq('member_name', trimmedName)
    .eq('dish_id', dish.id)
    .maybeSingle();

  if (existingLine) {
    const mergedAllergens = [...new Set([...(existingLine.member_allergens ?? []), ...memberAllergens])];
    const { data: updated, error } = await db
      .from('group_order_items')
      .update({
        quantity: existingLine.quantity + parsed.data.quantity,
        member_allergens: mergedAllergens,
        member_avatar_url: memberAvatar ?? existingLine.member_avatar_url,
      })
      .eq('id', existingLine.id)
      .select('*')
      .single();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ item: updated }, { status: 200 });
  }

  const { data: inserted, error } = await db
    .from('group_order_items')
    .insert({
      group_code: code,
      member_name: trimmedName,
      member_allergens: memberAllergens,
      member_avatar_url: memberAvatar,
      dish_id: dish.id,
      quantity: parsed.data.quantity,
    })
    .select('*')
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true, item: inserted }, { status: 201 });
}
