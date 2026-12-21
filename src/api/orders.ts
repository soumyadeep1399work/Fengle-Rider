import { apiFetch } from './client';
import { Delivery, DeliveryItem, OrderStatus, PaymentMethod, RiderPayoutBreakdown } from '../types';

// Money columns arrive as decimal strings.
const num = (v: unknown) => Number(v ?? 0);

/** `rider_payout_breakdown` arrives as an object (or, defensively, a JSON string); null if absent or unreadable. */
function mapBreakdown(raw: unknown): RiderPayoutBreakdown | null {
  let b: any = raw;
  if (typeof b === 'string') {
    try {
      b = JSON.parse(b);
    } catch {
      return null;
    }
  }
  if (!b || typeof b !== 'object') return null;
  return {
    distanceKm: b.distance_km != null ? num(b.distance_km) : null,
    basePayout: num(b.base_payout),
    perKmRate: num(b.per_km_rate),
    distancePay: num(b.distance_pay),
    minPayout: num(b.min_payout),
    minApplied: Boolean(b.min_applied),
    incentive: num(b.incentive_per_delivery),
  };
}

function mapDelivery(o: any): Delivery {
  const items: DeliveryItem[] = (o.items ?? [])
    .filter((i: any) => i.status === undefined || i.status === 'confirmed')
    .map((i: any) => ({
      itemId: Number(i.item_id),
      name: String(i.name),
      quantity: Number(i.quantity),
      categoryName: String(i.category_name ?? ''),
    }));
  return {
    id: Number(o.id),
    status: o.status as OrderStatus,
    isClubbed: Boolean(o.is_clubbed),
    categoriesLabel: String(o.category_name ?? ''),
    itemTotal: num(o.item_total),
    grandTotal: num(o.grand_total),
    paymentMethod: o.payment_method as PaymentMethod,
    deliveryAddress: String(o.delivery_address ?? ''),
    deliveryLat: num(o.delivery_lat),
    deliveryLng: num(o.delivery_lng),
    createdAt: String(o.created_at),
    readyAt: o.ready_at ?? null,
    pickedUpAt: o.picked_up_at ?? null,
    deliveredAt: o.delivered_at ?? null,
    etaMinutes: o.eta_minutes ?? null,
    // Not on the order payload yet — see reference-backend-dev-tools memory.
    // Mapped optimistically so the UI lights up the moment the backend adds them.
    restaurantName: o.restaurant_name ?? null,
    restaurantAddress: o.restaurant_address ?? null,
    restaurantLat: o.restaurant_lat != null ? num(o.restaurant_lat) : null,
    restaurantLng: o.restaurant_lng != null ? num(o.restaurant_lng) : null,
    customerPhone: o.customer_phone ?? null,
    riderPayout: o.rider_payout != null ? num(o.rider_payout) : null,
    estimatedPayout: o.estimated_rider_payout != null ? num(o.estimated_rider_payout) : null,
    riderPayoutBreakdown: mapBreakdown(o.rider_payout_breakdown),
    routeDistanceKm: o.route_distance_km != null ? num(o.route_distance_km) : null,
    routeDurationMin: o.route_duration_min != null ? num(o.route_duration_min) : null,
    routeSource: o.route_source === 'road' || o.route_source === 'estimate' || o.route_source === 'straight' ? o.route_source : null,
    pickupRouteDistanceKm: o.pickup_route_distance_km != null ? num(o.pickup_route_distance_km) : null,
    pickupRouteDurationMin: o.pickup_route_duration_min != null ? num(o.pickup_route_duration_min) : null,
    pickupRouteSource: o.pickup_route_source === 'road' || o.pickup_route_source === 'estimate' ? o.pickup_route_source : null,
    customerName: o.customer_name ?? null,
    deliveryBuilding: o.delivery_building ?? null,
    deliveryLandmark: o.delivery_landmark ?? null,
    deliveryInstructions: o.delivery_instructions ?? null,
    deliveryArea: o.delivery_area ?? null,
    // An older server doesn't say: it never hid anything, so treat anything past pickup as visible.
    customerDetailsVisible: o.customer_details_visible != null ? Boolean(o.customer_details_visible) : o.status === 'picked_up' || o.status === 'on_the_way',
    reachedRestaurantAt: o.reached_restaurant_at ?? null,
    reachedCustomerAt: o.reached_customer_at ?? null,
    paidViaQr: Boolean(o.paid_via_qr),
    items,
  };
}

/** All of this rider's orders (any status) — filtered client-side into active/history. */
export async function fetchMyDeliveries(): Promise<Delivery[]> {
  const { orders } = await apiFetch<{ orders: any[] }>('/orders');
  return orders.map(mapDelivery);
}

/** Just the statuses of the orders this rider is currently carrying (empty = none). Used by the background location task. */
export async function fetchActiveOrderStatuses(): Promise<string[]> {
  const { orders } = await apiFetch<{ orders: { status: string }[] }>('/riders/me/orders', { timeoutMs: 10000 });
  return orders.map((o) => o.status);
}

/** Tells the server the rider has seen the new-delivery alert, which stops the repeating reminders. A 404 just means an older server. */
export function acknowledgeDelivery(id: number) {
  return apiFetch<{ message: string }>(`/orders/${id}/rider-acknowledge`, { method: 'POST', body: {} });
}

/** Where the phone was when the rider pressed an arrival button; null/absent when GPS wasn't available (a manual arrival). */
export interface ArrivalFix {
  lat: number;
  lng: number;
  accuracyM: number | null;
}

function arrivalBody(fix: ArrivalFix | null) {
  return fix
    ? { lat: fix.lat, lng: fix.lng, ...(fix.accuracyM != null ? { accuracy_m: Math.round(fix.accuracyM) } : {}) }
    : { manual: true };
}

export function markReachedRestaurant(id: number, fix: ArrivalFix | null) {
  return apiFetch<{ message?: string }>(`/orders/${id}/reached-restaurant`, { method: 'POST', body: arrivalBody(fix) });
}

export function markPickedUp(id: number) {
  return apiFetch<{ message: string; eta_minutes: number }>(`/orders/${id}/picked-up`, { method: 'POST', body: {} });
}

export function markOnTheWay(id: number) {
  return apiFetch<{ message: string }>(`/orders/${id}/on-the-way`, { method: 'POST', body: {} });
}

/**
 * `deliveryOtp` is the code the customer reads out at drop-off (never sent to the rider).
 * `codAmountCollected` is required and must exactly equal grandTotal for a COD order.
 */
export function markDelivered(id: number, deliveryOtp: string, codAmountCollected?: number) {
  return apiFetch<{ message: string }>(`/orders/${id}/delivered`, {
    method: 'POST',
    body: {
      delivery_otp: deliveryOtp,
      ...(codAmountCollected != null ? { cod_amount_collected: codAmountCollected } : {}),
    },
  });
}
