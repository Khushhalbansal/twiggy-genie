import { convertToModelMessages, stepCountIs, streamText, tool } from 'ai';
import { z } from 'zod';
import { getSupabaseAdmin } from '@/lib/db/client';
import { resolveLanguageModel } from '@/lib/agent/model';
import { resolveAuthContext } from '@/lib/auth/resolve';
import { normalizeAllergens } from '@/lib/policy/normalize';
import { checkRateLimit, getClientIp, rateLimitJsonResponse } from '@/lib/rate-limit';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function POST(req: Request, context: { params: Promise<{ code: string }> }) {
  const rl = checkRateLimit(`group-chat:${getClientIp(req)}`, 30, 60_000);
  if (!rl.allowed) return rateLimitJsonResponse(rl.retryAfterSec, 'Rate limit exceeded on Group Genie.');

  const { code } = await context.params;
  const callerProfile = await resolveAuthContext(req).catch(() => null);
  const memberAvatar = callerProfile?.avatar_url ?? null;
  const body = await req.json().catch(() => ({}));
  const messages = body.messages ?? [];
  const memberName = String(body.member_name ?? 'Guest').trim() || 'Guest';

  let memberAllergens: string[] = [];
  try {
    const rawAllergens = Array.isArray(body.member_allergens)
      ? body.member_allergens
      : String(body.member_allergens ?? '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
    memberAllergens = normalizeAllergens(rawAllergens);
  } catch (err) {
    return new Response(err instanceof Error ? err.message : 'Invalid allergens', { status: 400 });
  }

  const db = getSupabaseAdmin();
  const { data: group } = await db
    .from('group_orders')
    .select('code, title, status, ready_members, restaurant_id, restaurants(id, name, city, is_open)')
    .eq('code', code)
    .maybeSingle();

  const resetMemberReady = async (name: string) => {
    const key = name.trim().toLowerCase();
    const { data: fresh } = await db.from('group_orders').select('ready_members').eq('code', code).maybeSingle();
    const next = ((fresh?.ready_members as string[] | null) ?? []).filter((r) => r.trim().toLowerCase() !== key);
    await db.from('group_orders').update({ ready_members: next }).eq('code', code);
  };

  if (!group || group.status !== 'OPEN') {
    return new Response('Group order is closed or missing.', { status: 404 });
  }

  const restaurant = group.restaurants as unknown as { id: string; name: string; city: string; is_open: boolean } | null;
  if (!restaurant?.is_open) {
    return new Response('Restaurant is currently closed.', { status: 400 });
  }

  const { model } = resolveLanguageModel();

  const getGroupMenuTool = tool({
    description: 'Search and inspect dishes available at this group order restaurant, marked safe/unsafe against group allergens.',
    inputSchema: z.object({
      query: z.string().optional(),
      veg_only: z.boolean().optional(),
      max_price: z.number().positive().optional(),
      max_spice: z.number().int().min(0).max(5).optional(),
      min_spice: z.number().int().min(0).max(5).optional(),
    }),
    execute: async (args) => {
      const [{ data: dishes }, { data: existingItems }] = await Promise.all([
        db.from('dishes').select('id, name, price, veg_type, jain_friendly, spice_level, allergens, rating').eq('restaurant_id', group.restaurant_id),
        db.from('group_order_items').select('member_allergens').eq('group_code', code),
      ]);

      const unionAllergens = new Set<string>(memberAllergens);
      for (const row of existingItems ?? []) {
        for (const a of (row.member_allergens as string[] | null) ?? []) unionAllergens.add(a);
      }

      const q = args.query?.trim().toLowerCase() ?? '';
      const filtered = (dishes ?? [])
        .filter((d) => {
          if (args.veg_only && d.veg_type !== 'veg') return false;
          if (args.max_price !== undefined && d.price > args.max_price) return false;
          if (args.max_spice !== undefined && d.spice_level > args.max_spice) return false;
          if (args.min_spice !== undefined && d.spice_level < args.min_spice) return false;
          if (q && !d.name.toLowerCase().includes(q) && !d.veg_type.toLowerCase().includes(q)) return false;
          return true;
        })
        .map((d) => {
          const conflicts = (d.allergens ?? []).filter((a: string) => unionAllergens.has(a));
          return {
            id: d.id,
            name: d.name,
            price: d.price,
            veg_type: d.veg_type,
            spice_level: d.spice_level,
            allergens: d.allergens,
            rating: d.rating,
            safe_for_group: conflicts.length === 0,
            blocked_allergens: conflicts,
          };
        })
        .slice(0, 15);

      return {
        restaurant: restaurant.name,
        group_allergen_shield: [...unionAllergens],
        count: filtered.length,
        dishes: filtered,
      };
    },
  });

  const addToGroupBasketTool = tool({
    description: 'Add a safe dish from this group restaurant into the shared group basket for the current member.',
    inputSchema: z.object({
      dish_id: z.string().min(1),
      quantity: z.number().int().min(1).max(20).default(1),
    }),
    execute: async (args) => {
      const [{ data: dish }, { data: existingItems }] = await Promise.all([
        db.from('dishes').select('*').eq('id', args.dish_id.trim().toUpperCase()).maybeSingle(),
        db.from('group_order_items').select('member_allergens').eq('group_code', code),
      ]);

      if (!dish || dish.restaurant_id !== group.restaurant_id) {
        return { ok: false, error: 'Dish does not belong to this group restaurant.' };
      }

      const unionAllergens = new Set<string>(memberAllergens);
      for (const row of existingItems ?? []) {
        for (const a of (row.member_allergens as string[] | null) ?? []) unionAllergens.add(a);
      }

      const conflict = (dish.allergens ?? []).filter((a: string) => unionAllergens.has(a));
      if (conflict.length > 0) {
        return {
          ok: false,
          error_code: 'ALLERGEN_VIOLATION',
          message: `Blocked: ${dish.name} contains allergen(s) protected by the group shield: ${conflict.join(', ')}.`,
        };
      }

      const { data: existingLine } = await db
        .from('group_order_items')
        .select('id, quantity, member_allergens')
        .eq('group_code', code)
        .eq('member_name', memberName)
        .eq('dish_id', dish.id)
        .maybeSingle();

      if (existingLine) {
        const mergedAllergens = [...new Set([...(existingLine.member_allergens ?? []), ...memberAllergens])];
        await db
          .from('group_order_items')
          .update({
            quantity: existingLine.quantity + args.quantity,
            member_allergens: mergedAllergens,
            ...(memberAvatar ? { member_avatar_url: memberAvatar } : {}),
          })
          .eq('id', existingLine.id);
      } else {
        await db.from('group_order_items').insert({
          group_code: code,
          member_name: memberName,
          member_allergens: memberAllergens,
          member_avatar_url: memberAvatar,
          dish_id: dish.id,
          quantity: args.quantity,
        });
      }
      await resetMemberReady(memberName);

      return {
        ok: true,
        added: {
          member_name: memberName,
          dish_id: dish.id,
          name: dish.name,
          quantity: args.quantity,
          unit_price: dish.price,
        },
      };
    },
  });

  const viewGroupBasketTool = tool({
    description: 'View the current shared group basket items and quantities for this group order.',
    inputSchema: z.object({}),
    execute: async () => {
      const { data: basketRows } = await db
        .from('group_order_items')
        .select('id, member_name, dish_id, quantity, dishes(name, price)')
        .eq('group_code', code);
      return {
        items: (basketRows ?? []).map((r) => ({
          id: r.id,
          member_name: r.member_name,
          dish_id: r.dish_id,
          name: (r.dishes as unknown as { name?: string } | null)?.name ?? r.dish_id,
          price: (r.dishes as unknown as { price?: number } | null)?.price ?? 0,
          quantity: r.quantity,
        })),
      };
    },
  });

  const removeFromGroupBasketTool = tool({
    description: 'Remove or decrement an item from the shared group basket by dish_id or dish name.',
    inputSchema: z.object({
      dish_id: z.string().optional().describe('Dish ID (e.g. D0011)'),
      dish_name: z.string().optional().describe('Partial dish name if dish_id is unknown'),
      quantity_to_remove: z.number().int().min(1).max(20).optional().describe('If omitted, removes the item completely'),
    }),
    execute: async (args) => {
      const { data: basketRows } = await db
        .from('group_order_items')
        .select('id, member_name, dish_id, quantity, dishes(name)')
        .eq('group_code', code);

      const targetId = args.dish_id?.trim().toUpperCase();
      const targetName = args.dish_name?.trim().toLowerCase();

      const matches = (basketRows ?? []).filter((r) => {
        const dName = ((r.dishes as unknown as { name?: string } | null)?.name ?? '').toLowerCase();
        if (targetId && r.dish_id.toUpperCase() === targetId) return true;
        if (targetName && dName.includes(targetName)) return true;
        return false;
      });

      if (matches.length === 0) {
        return { ok: false, error: 'Matching item not found in the shared group basket.' };
      }

      // Prefer removing the current member's own item first if multiple match
      const row =
        matches.find((r) => r.member_name.trim().toLowerCase() === memberName.toLowerCase()) ?? matches[0];
      const removedName = (row.dishes as unknown as { name?: string } | null)?.name ?? row.dish_id;

      if (!args.quantity_to_remove || args.quantity_to_remove >= row.quantity) {
        await db.from('group_order_items').delete().eq('id', row.id).eq('group_code', code);
        await resetMemberReady(row.member_name);
        return { ok: true, removed: { dish_id: row.dish_id, name: removedName, member_name: row.member_name } };
      }

      const nextQty = row.quantity - args.quantity_to_remove;
      await db.from('group_order_items').update({ quantity: nextQty }).eq('id', row.id).eq('group_code', code);
      await resetMemberReady(row.member_name);
      return {
        ok: true,
        updated: { dish_id: row.dish_id, name: removedName, member_name: row.member_name, quantity: nextQty },
      };
    },
  });

  const markMemberReadyTool = tool({
    description:
      'Mark the current member as READY (green signal) or NOT READY (ordering) in the database for this group order. Always call this tool whenever the user says they are ready, done, set, or not ready.',
    inputSchema: z.object({
      ready: z.boolean().default(true).describe('true to mark READY, false to reset back to ORDERING'),
    }),
    execute: async (args) => {
      const key = memberName.trim().toLowerCase();
      const { data: fresh } = await db.from('group_orders').select('ready_members').eq('code', code).maybeSingle();
      const existing = ((fresh?.ready_members as string[] | null) ?? []).filter(
        (r) => r.trim().toLowerCase() !== key,
      );
      const nextReady = args.ready ? [...existing, memberName] : existing;
      const { error } = await db.from('group_orders').update({ ready_members: nextReady }).eq('code', code);
      if (error) return { ok: false, error: error.message };
      return {
        ok: true,
        member_name: memberName,
        status: args.ready ? 'READY' : 'ORDERING',
        ready_members: nextReady,
      };
    },
  });

  const systemPrompt = `You are ${memberName}'s personal Twiggy Genie inside Group Order "${group.title}" (${code}) at ${restaurant.name} (${restaurant.city}).
- Every member in this group is EQUAL. Anyone can order veg, egg, or nonveg dishes freely.
- ALWAYS respect the group's union allergen shield (declared by ${memberName}: ${memberAllergens.join(', ') || 'none'}).
- Behave like the main Genie:
  1. When ${memberName} asks for food (in English or Hinglish), call get_group_menu FIRST and show the top matching safe options with exact ₹ prices, veg/nonveg, and spice levels.
  2. DO NOT call add_to_group_basket until ${memberName} clearly picks a dish or confirms ("yes", "add it", "haan", etc.).
  3. If ${memberName} asks to remove, delete, or reduce an item, call view_group_basket (if needed) and remove_from_group_basket immediately!
  4. Immediately after add_to_group_basket succeeds, confirm what you added and ask: "Want to add anything else, or tell me 'I am ready' (or tap **MARK I'M READY**) so the group knows you're set?"
  5. Whenever ${memberName} says "I am ready", "ready", "done", "good to go", "set", or "green signal", you MUST call mark_member_ready(ready=true) — NEVER claim you marked them ready without calling the tool! If they say "not ready", call mark_member_ready(ready=false).
- Keep replies warm, crisp, and helpful.`;

  const result = streamText({
    model,
    system: systemPrompt,
    messages: await convertToModelMessages(messages),
    tools: {
      get_group_menu: getGroupMenuTool,
      view_group_basket: viewGroupBasketTool,
      add_to_group_basket: addToGroupBasketTool,
      remove_from_group_basket: removeFromGroupBasketTool,
      mark_member_ready: markMemberReadyTool,
    },
    stopWhen: stepCountIs(6),
    maxRetries: 3,
  });

  return result.toUIMessageStreamResponse({
    onError: (err) => {
      const msg = err instanceof Error ? err.message : 'Temporary model error';
      return /503|high demand|unavailable|429|quota/i.test(msg)
        ? 'Genie is temporarily busy. Please click Retry!'
        : msg;
    },
  });
}
