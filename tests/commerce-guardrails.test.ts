import { describe, expect, it } from 'vitest';
import { extractHinglishHints, extractStatedAllergens, normalizeAllergens } from '@/lib/policy/normalize';
import { buildAgentTools, toolOutputSchemas } from '@/lib/mcp/tools';
import type { ProfileRecord } from '@/lib/auth/resolve';

const mockProfile: ProfileRecord = {
  id: '00000000-0000-0000-0000-000000000001',
  clerk_user_id: null,
  email: null,
  display_name: 'Test User',
  diet: 'jain',
  allergens: ['peanut'],
  city: 'Bengaluru',
  address: 'Indiranagar, Bengaluru',
  lat: 12.9716,
  lng: 77.5946,
  default_budget: 500,
  is_eval_user: true,
};

describe('P0/P1 allergen, search parsing, outputSchema & confirmation gates', () => {
  it('normalizes natural allergen phrases and rejects unknown ones', () => {
    expect(normalizeAllergens(['nuts', 'cashews', 'almonds', 'Peanut Allergy', 'lactose intolerant', 'mungfali', 'seafood'])).toEqual([
      'dairy',
      'peanut',
      'shellfish',
      'tree_nut',
    ]);
    expect(extractStatedAllergens("I'm allergic to soy and peanut butter")).toEqual(['peanut', 'soy']);
    expect(() => normalizeAllergens(['unicorn_dust'])).toThrow(/Unknown allergen/);
  });

  it('parses ETA minutes separately from ₹ budget and handles negated spice', () => {
    const etaQuery = extractHinglishHints('biryani under 30 minutes');
    expect(etaQuery.maxPrice).toBeUndefined();

    const mildQuery = extractHinglishHints('paneer not spicy please');
    expect(mildQuery.maxSpice).toBe(2);
    expect(mildQuery.minSpice).toBeUndefined();
  });

  it('defines MCP outputSchema for all 8 tools', () => {
    expect(Object.keys(toolOutputSchemas).sort()).toEqual([
      'add_to_cart',
      'cancel_order',
      'get_menu',
      'place_order',
      'preview_order',
      'search_restaurants',
      'track_order',
      'view_cart',
    ]);
  });

  it('blocks agent place_order when last user message lacks explicit confirmation', async () => {
    const tools = buildAgentTools(mockProfile, { lastUserMessage: 'Order paneer curry' });
    const res = await tools.place_order.execute!(
      { confirmation_id: 'cfm_fake_123', high_value_confirmed: true },
      { toolCallId: 'tc_1', messages: [], context: {} },
    );
    expect((res as { ok: boolean; error_code?: string }).ok).toBe(false);
    expect((res as { error_code?: string }).error_code).toBe('USER_CONFIRMATION_REQUIRED');
  });
});
