import { Delivery } from '../types';

// Mirrors fengle-backend/src/utils/geo.js's haversineDistanceKm exactly, so the
// client-side distance shown on the assignment screen matches what the server
// used to compute eta_minutes at pickup.
export function haversineDistanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export function formatDistance(km: number): string {
  return km < 10 ? `${km.toFixed(1)} km` : `${Math.round(km)} km`;
}

export interface TripDistance {
  km: number;
  /** True when this is NOT a confirmed road distance (no routing service yet, a fallback estimate, or the server sent none) — show it as approximate. */
  approx: boolean;
}

/**
 * The kitchen -> customer distance to show a rider. The server's road distance whenever it has one; otherwise the straight-line
 * distance, flagged approximate so it is never presented as the real route.
 */
export function tripDistance(d: Pick<Delivery, 'restaurantLat' | 'restaurantLng' | 'deliveryLat' | 'deliveryLng'> & Partial<Pick<Delivery, 'routeDistanceKm' | 'routeSource'>>): TripDistance | null {
  if (d.routeDistanceKm != null) return { km: d.routeDistanceKm, approx: d.routeSource !== 'road' };
  if (d.restaurantLat == null || d.restaurantLng == null) return null;
  return { km: haversineDistanceKm(d.restaurantLat, d.restaurantLng, d.deliveryLat, d.deliveryLng), approx: true };
}

/**
 * How far the rider is from the restaurant, as the crow flies (km), or null without a position or the restaurant's coordinates. It is
 * always approximate: the server works out road distance only for the restaurant -> customer leg.
 */
export function pickupDistanceKm(rider: { lat: number; lng: number } | null, d: Pick<Delivery, 'restaurantLat' | 'restaurantLng'>): number | null {
  if (!rider || d.restaurantLat == null || d.restaurantLng == null) return null;
  return haversineDistanceKm(rider.lat, rider.lng, d.restaurantLat, d.restaurantLng);
}

/**
 * The rider -> restaurant distance to show: the server's figure when it sends one (a real road route, or its padded estimate), otherwise
 * the phone's own straight-line figure. Only a server 'road' value is shown without the "~".
 */
export function pickupDistance(rider: { lat: number; lng: number } | null, d: Pick<Delivery, 'restaurantLat' | 'restaurantLng' | 'pickupRouteDistanceKm' | 'pickupRouteSource'>): TripDistance | null {
  if (d.pickupRouteDistanceKm != null) return { km: d.pickupRouteDistanceKm, approx: d.pickupRouteSource !== 'road' };
  const km = pickupDistanceKm(rider, d);
  return km == null ? null : { km, approx: true };
}

export function formatTripDistance(t: TripDistance): string {
  return `${t.approx ? '~' : ''}${formatDistance(t.km)}`;
}
