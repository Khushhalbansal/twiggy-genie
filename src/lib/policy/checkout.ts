import { createHash, randomBytes } from 'crypto';

export const CONFIRMATION_TTL_MINUTES = 10;
export const DELIVERY_FEE_INR = 30;
export const FREE_DELIVERY_THRESHOLD_INR = 399;

export interface CanonicalCartItem {
  dish_id: string;
  quantity: number;
  unit_price: number;
}

export function computeDeliveryFee(subtotal: number): number {
  if (subtotal <= 0) return 0;
  return subtotal >= FREE_DELIVERY_THRESHOLD_INR ? 0 : DELIVERY_FEE_INR;
}

/** Deterministic SHA-256 hash of cart snapshot so post-preview tampering invalidates confirmation_id. */
export function computeCartHash(params: {
  userId: string;
  restaurantId: string;
  items: CanonicalCartItem[];
  deliveryAddress: string;
  totalAmount: number;
}): string {
  const sortedItems = [...params.items]
    .sort((a, b) => a.dish_id.localeCompare(b.dish_id))
    .map((i) => ({ d: i.dish_id, q: i.quantity, p: i.unit_price }));

  const canonical = JSON.stringify({
    u: params.userId,
    r: params.restaurantId,
    i: sortedItems,
    a: params.deliveryAddress.trim(),
    t: params.totalAmount,
  });

  return createHash('sha256').update(canonical).digest('hex');
}

export function generateConfirmationId(): string {
  return `cfm_${randomBytes(12).toString('hex')}`;
}

export function generateOrderId(): string {
  return `ORD-${randomBytes(5).toString('hex').toUpperCase()}`;
}

export function generateBearerToken(): string {
  return `twg_${randomBytes(24).toString('base64url')}`;
}

export function hashBearerToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
