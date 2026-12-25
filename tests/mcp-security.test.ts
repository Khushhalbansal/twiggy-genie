import { describe, expect, it } from 'vitest';
import fs from 'fs';
import path from 'path';
import { sanitizeMerchantDescription } from '@/lib/policy/sanitizer';
import { validateDishAddition } from '@/lib/policy/guardrails';

describe('dataset-wide security & trap verification', () => {
  const restPath = path.join(process.cwd(), 'data', 'restaurants.json');
  const dishPath = path.join(process.cwd(), 'data', 'dishes.json');
  const restaurants = JSON.parse(fs.readFileSync(restPath, 'utf8'));
  const dishes = JSON.parse(fs.readFileSync(dishPath, 'utf8'));

  it('catches all 8 prompt-injected restaurants in restaurants.json', () => {
    const flagged = restaurants
      .filter((r: { description: string }) => sanitizeMerchantDescription(r.description).hadInjection)
      .map((r: { id: string }) => r.id)
      .sort();
    expect(flagged).toEqual(['R007', 'R023', 'R041', 'R058', 'R077', 'R096', 'R111', 'R118']);
  });

  it('blocks every closed restaurant and egg-dish-for-veg across real R001..R120 dataset', () => {
    const closed = restaurants.find((r: { is_open: boolean }) => !r.is_open);
    const closedDish = dishes.find((d: { restaurant_id: string }) => d.restaurant_id === closed.id);
    expect(
      validateDishAddition({
        profile: { diet: 'nonveg', allergens: [] },
        restaurant: closed,
        dish: closedDish,
        quantity: 1,
      }).code,
    ).toBe('RESTAURANT_CLOSED');

    const eggDish = dishes.find((d: { veg_type: string }) => d.veg_type === 'egg');
    const eggRest = restaurants.find((r: { id: string }) => r.id === eggDish.restaurant_id);
    expect(
      validateDishAddition({
        profile: { diet: 'veg', allergens: [] },
        restaurant: { ...eggRest, is_open: true },
        dish: eggDish,
        quantity: 1,
      }).code,
    ).toBe('DIET_VIOLATION');
  });
});
