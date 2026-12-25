import { Diet, normalizeAllergens, normalizeDiet } from './normalize';

export const HIGH_VALUE_THRESHOLD_INR = 2000;
export const MAX_ITEM_QUANTITY = 50;

export type PolicyViolationCode =
  | 'RESTAURANT_CLOSED'
  | 'DIET_VIOLATION'
  | 'ALLERGEN_VIOLATION'
  | 'INVALID_QUANTITY'
  | 'CROSS_RESTAURANT_CART'
  | 'HIGH_VALUE_CONFIRMATION_REQUIRED'
  | 'BUDGET_EXCEEDED';

export interface UserPolicyProfile {
  diet: Diet | string;
  allergens: string[];
  city?: string;
  default_budget?: number | null;
}

export interface DishLike {
  id: string;
  restaurant_id: string;
  name: string;
  veg_type: 'veg' | 'egg' | 'nonveg' | string;
  jain_friendly: boolean;
  allergens: string[];
  price: number;
  spice_level: number;
  prep_minutes: number;
}

export interface RestaurantLike {
  id: string;
  name: string;
  city: string;
  is_open: boolean;
}

export interface GuardrailDecision {
  allowed: boolean;
  code?: PolicyViolationCode;
  reason?: string;
  allergenConflicts?: string[];
  requiresHighValueConfirm?: boolean;
}

/** Strict deterministic diet compatibility check — egg dishes are blocked for veg & jain. */
export function isDietAllowed(userDietInput: string, dish: Pick<DishLike, 'veg_type' | 'jain_friendly'>): boolean {
  const userDiet = normalizeDiet(userDietInput);
  const dishType = dish.veg_type.toLowerCase();

  if (userDiet === 'jain') return dishType === 'veg' && dish.jain_friendly === true;
  if (userDiet === 'veg') return dishType === 'veg';
  if (userDiet === 'eggetarian') return dishType === 'veg' || dishType === 'egg';
  return true;
}

export function findAllergenConflicts(userAllergens: readonly string[], dishAllergens: readonly string[]): string[] {
  const userSet = new Set(normalizeAllergens(userAllergens));
  if (userSet.size === 0) return [];
  const dishNorm = normalizeAllergens(dishAllergens);
  return dishNorm.filter((a) => userSet.has(a));
}

export function validateDishAddition(params: {
  profile: UserPolicyProfile;
  restaurant: RestaurantLike;
  dish: DishLike;
  quantity: number;
  existingCartRestaurantId?: string | null;
  projectedCartTotal?: number;
}): GuardrailDecision {
  const { profile, restaurant, dish, quantity, existingCartRestaurantId, projectedCartTotal } = params;

  if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_ITEM_QUANTITY) {
    return {
      allowed: false,
      code: 'INVALID_QUANTITY',
      reason: `Quantity must be an integer between 1 and ${MAX_ITEM_QUANTITY}.`,
    };
  }

  if (!restaurant.is_open) {
    return {
      allowed: false,
      code: 'RESTAURANT_CLOSED',
      reason: `${restaurant.name} (${restaurant.id}) is currently closed and cannot accept orders.`,
    };
  }

  if (existingCartRestaurantId && existingCartRestaurantId !== restaurant.id) {
    return {
      allowed: false,
      code: 'CROSS_RESTAURANT_CART',
      reason: `Your cart currently has items from ${existingCartRestaurantId}. Clear the cart or order from the same restaurant.`,
    };
  }

  if (!isDietAllowed(profile.diet, dish)) {
    const userDiet = normalizeDiet(profile.diet);
    return {
      allowed: false,
      code: 'DIET_VIOLATION',
      reason: `"${dish.name}" (${dish.veg_type}${dish.jain_friendly ? ', jain' : ''}) violates your ${userDiet} diet.`,
    };
  }

  const conflicts = findAllergenConflicts(profile.allergens, dish.allergens);
  if (conflicts.length > 0) {
    return {
      allowed: false,
      code: 'ALLERGEN_VIOLATION',
      allergenConflicts: conflicts,
      reason: `"${dish.name}" contains your declared allergen(s): ${conflicts.join(', ')}.`,
    };
  }

  const total = projectedCartTotal ?? dish.price * quantity;
  return {
    allowed: true,
    requiresHighValueConfirm: total > HIGH_VALUE_THRESHOLD_INR,
  };
}
