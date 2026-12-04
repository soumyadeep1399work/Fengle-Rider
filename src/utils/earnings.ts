import { Delivery } from '../types';
import { fetchRate } from '../api/riders';
import { tripDistance } from './geo';

// What a delivery pays is set by an admin and FROZEN on the order when it's delivered
// (`rider_payout`) — that figure is the real one, and is what the app shows once it exists.
// The numbers below only power a forecast for deliveries that haven't been paid yet (the
// new-assignment alert) and for old orders delivered before rider pay existed.
// Defaults mirror the seeded config; loadRate() replaces them with the live settings from
// GET /riders/me/rate so the forecast follows whatever the admin sets.
//   payout = max(min_payout, base_payout + distance_pay) + incentive_per_delivery
//   distance_pay = per_km_rate × distance_km — or, with a tier, per_km_rate up to tier_km and per_km_rate_after_tier beyond it
let ratePerKm = 8;
let minEarningPerDelivery = 15;
let basePayout = 0;
let incentivePerDelivery = 0;
// Two-rate pay: ratePerKm up to tierKm, ratePerKmAfterTier beyond it. tierKm 0 = one rate for the whole distance.
let tierKm = 0;
let ratePerKmAfterTier = 0;

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Call once (e.g. on app start) to sync with the server's live settings. Safe to ignore failures — falls back to the defaults above. */
export async function loadRate(): Promise<void> {
  try {
    const r = await fetchRate();
    ratePerKm = Number(r.rate_per_km);
    minEarningPerDelivery = Number(r.min_earning_per_delivery);
    basePayout = Number(r.base_payout ?? 0);
    incentivePerDelivery = Number(r.incentive_per_delivery ?? 0);
    tierKm = Number(r.tier_km ?? 0);
    ratePerKmAfterTier = Number(r.per_km_rate_after_tier ?? 0);
  } catch {
    // keep defaults
  }
}

/** A forecast; null when the delivery has no restaurant coordinates. */
export function estimateEarning(d: Pick<Delivery, 'restaurantLat' | 'restaurantLng' | 'deliveryLat' | 'deliveryLng'> & Partial<Pick<Delivery, 'routeDistanceKm' | 'routeSource'>>): number | null {
  // Rider pay follows the server's road distance; the straight-line figure is only a fallback for an order that has none yet.
  const trip = tripDistance(d);
  if (!trip) return null;
  const km = trip.km;
  const distancePay = tierKm > 0 ? ratePerKm * Math.min(km, tierKm) + ratePerKmAfterTier * Math.max(0, km - tierKm) : ratePerKm * km;
  return round2(Math.max(minEarningPerDelivery, round2(basePayout + distancePay)) + incentivePerDelivery);
}

/**
 * What to show a rider as the expected earning for a delivery that isn't done yet: the server's own
 * estimate when it sends one, otherwise the local forecast. Always presented as an estimate — the
 * final payout is frozen at delivery using the pay settings live at that moment.
 */
export function expectedEarning(d: Delivery): number | null {
  return d.estimatedPayout ?? estimateEarning(d);
}

export interface Earning {
  amount: number;
  /** True when this is a local forecast (an order delivered before rider pay existed), not the server's frozen payout. */
  estimated: boolean;
}

/** What a delivered order earned: the payout the server froze at delivery, else a forecast. */
export function deliveryEarning(d: Delivery): Earning | null {
  if (d.riderPayout != null) return { amount: d.riderPayout, estimated: false };
  const forecast = estimateEarning(d);
  return forecast == null ? null : { amount: forecast, estimated: true };
}
