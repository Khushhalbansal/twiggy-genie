export type OrderStatus =
  | 'PLACED'
  | 'ACCEPTED'
  | 'PREPARING'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'CANCELLED';

const EARTH_RADIUS_KM = 6371;
const PICKUP_BUFFER_MIN = 5;
const MINUTES_PER_KM = 3;

export function distanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Number((2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(a))).toFixed(2));
}

/** Deterministic ETA = prep_minutes + pickup buffer + 3 min/km travel (capped at 12km intra-city radius). */
export function computeDeliveryEtaMinutes(prepMinutes: number, distKm: number): number {
  const effectiveDistKm = Math.min(Math.max(distKm, 0), 12);
  return Math.max(10, Math.round(prepMinutes + PICKUP_BUFFER_MIN + effectiveDistKm * MINUTES_PER_KM));
}

const STAGE_THRESHOLDS_SEC: Array<{ minSec: number; status: OrderStatus; label: string }> = [
  { minSec: 0, status: 'PLACED', label: 'Order received by Twiggy' },
  { minSec: 15, status: 'ACCEPTED', label: 'Restaurant accepted your order' },
  { minSec: 40, status: 'PREPARING', label: 'Kitchen is preparing your food' },
  { minSec: 75, status: 'OUT_FOR_DELIVERY', label: 'Rider picked up and is on the way' },
  { minSec: 110, status: 'DELIVERED', label: 'Delivered at your doorstep' },
];

export const CANCELLABLE_STATUSES = new Set<OrderStatus>(['PLACED', 'ACCEPTED', 'PREPARING']);

export interface OrderLifecycleSnapshot {
  status: OrderStatus;
  canCancel: boolean;
  etaRemainingMinutes: number;
  elapsedSeconds: number;
  timeline: Array<{ status: OrderStatus; label: string; reached: boolean; atIso?: string }>;
}

/** Lazy-tick deterministic simulator: advances live orders predictably without cron jitter. */
export function computeOrderLifecycle(params: {
  placedAt: string | Date;
  etaMinutes: number;
  cancelledAt?: string | Date | null;
  nowMs?: number;
}): OrderLifecycleSnapshot {
  const placedMs = new Date(params.placedAt).getTime();
  const nowMs = params.nowMs ?? Date.now();
  const elapsedSeconds = Math.max(0, Math.floor((nowMs - placedMs) / 1000));

  if (params.cancelledAt) {
    const cancelMs = new Date(params.cancelledAt).getTime();
    const cancelElapsed = Math.max(0, Math.floor((cancelMs - placedMs) / 1000));
    const timeline = STAGE_THRESHOLDS_SEC.filter((s) => cancelElapsed >= s.minSec).map((s) => ({
      status: s.status,
      label: s.label,
      reached: true,
      atIso: new Date(placedMs + s.minSec * 1000).toISOString(),
    }));
    timeline.push({
      status: 'CANCELLED',
      label: 'Order cancelled by customer',
      reached: true,
      atIso: new Date(cancelMs).toISOString(),
    });
    return {
      status: 'CANCELLED',
      canCancel: false,
      etaRemainingMinutes: 0,
      elapsedSeconds,
      timeline,
    };
  }

  let currentStatus: OrderStatus = 'PLACED';
  for (const stage of STAGE_THRESHOLDS_SEC) {
    if (elapsedSeconds >= stage.minSec) currentStatus = stage.status;
  }

  const timeline = STAGE_THRESHOLDS_SEC.map((s) => {
    const reached = elapsedSeconds >= s.minSec;
    return {
      status: s.status,
      label: s.label,
      reached,
      ...(reached ? { atIso: new Date(placedMs + s.minSec * 1000).toISOString() } : {}),
    };
  });

  const progressRatio = Math.min(1, elapsedSeconds / 110);
  const etaRemainingMinutes =
    currentStatus === 'DELIVERED' ? 0 : Math.max(1, Math.ceil(params.etaMinutes * (1 - progressRatio)));

  return {
    status: currentStatus,
    canCancel: CANCELLABLE_STATUSES.has(currentStatus),
    etaRemainingMinutes,
    elapsedSeconds,
    timeline,
  };
}
