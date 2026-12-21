export type OrderStatus = 'placed' | 'accepted' | 'picked_up' | 'on_the_way' | 'delivered' | 'cancelled';

export type PaymentMethod = 'upi' | 'card' | 'netbanking' | 'cod' | 'wallet';

export interface DeliveryItem {
  itemId: number;
  name: string;
  quantity: number;
  categoryName: string;
}

/** A delivery the rider is (or was) assigned to — an order, from the rider's side. */
export interface Delivery {
  id: number;
  status: OrderStatus;
  isClubbed: boolean;
  categoriesLabel: string;
  itemTotal: number;
  grandTotal: number;
  paymentMethod: PaymentMethod;
  deliveryAddress: string;
  deliveryLat: number;
  deliveryLng: number;
  createdAt: string;
  readyAt: string | null;
  pickedUpAt: string | null;
  deliveredAt: string | null;
  etaMinutes: number | null;
  /** Undefined until the backend exposes it — see reference-backend-dev-tools. */
  restaurantName: string | null;
  restaurantAddress: string | null;
  restaurantLat: number | null;
  restaurantLng: number | null;
  /** Real number, no masking vendor — same caveat as the rider's own phone shown to the customer. Null until the backend ships it (see reference-backend-dev-tools / project-rider-app-status). */
  customerPhone: string | null;
  /** What this delivery pays, frozen by the server at delivery. Null until delivered (and for orders delivered before rider pay existed). */
  riderPayout: number | null;
  /** The server's estimate of what this delivery will pay (`estimated_rider_payout`), for an active order. Null until the backend sends it. */
  estimatedPayout: number | null;
  riderPayoutBreakdown: RiderPayoutBreakdown | null;
  /** Kitchen -> drop-off by ROAD, worked out by the server (the distance rider pay follows). Null until the server sends it. */
  routeDistanceKm: number | null;
  routeDurationMin: number | null;
  /** 'road' = a real route; 'estimate' = the routing service failed and the server padded the straight line; 'straight' = no routing service is set up yet. */
  routeSource: 'road' | 'estimate' | 'straight' | null;
  /** Rider -> restaurant distance, only while the order is accepted (the server hides it after pickup). 'road' is a real route; 'estimate' is a padded straight line. */
  pickupRouteDistanceKm: number | null;
  pickupRouteDurationMin: number | null;
  pickupRouteSource: 'road' | 'estimate' | null;
  /**
   * Customer details the server only releases once the order is picked up (and hides again after delivery). Before that,
   * deliveryAddress is just the area and these are null.
   */
  customerName: string | null;
  deliveryBuilding: string | null;
  deliveryLandmark: string | null;
  deliveryInstructions: string | null;
  /** The area of the drop-off (end of the address), always available. */
  deliveryArea: string | null;
  /** False while the server is still holding the customer's details back. */
  customerDetailsVisible: boolean;
  /** When the rider marked arrival (server clock). Null until they do. */
  reachedRestaurantAt: string | null;
  reachedCustomerAt: string | null;
  /** True once the customer has paid this COD order by UPI QR (only the server sets it): there is no cash to collect. */
  paidViaQr: boolean;
  items: DeliveryItem[];
}

/** How a frozen payout was worked out (`rider_payout_breakdown` on the order). */
export interface RiderPayoutBreakdown {
  distanceKm: number | null;
  basePayout: number;
  perKmRate: number;
  distancePay: number;
  minPayout: number;
  minApplied: boolean;
  incentive: number;
}

export type RiderStatus = 'active' | 'inactive' | 'suspended';

export type VehicleType = 'bike' | 'scooter' | 'bicycle' | 'car';

export interface RiderProfile {
  id: number;
  name: string | null;
  phone: string;
  vehicleType: VehicleType | null;
  vehicleNumber: string | null;
  status: RiderStatus;
  walletBalance: number;
  /** Undefined until the backend ships this field — see fails-open note in RiderProfileContext. */
  agreementRequired: boolean;
  /** Admin's review of the selfie: only 'approved' riders can use the app. Treated as approved if the backend doesn't send it. */
  verificationStatus: 'pending' | 'approved' | 'denied';
  /** Why the photo was denied (shown on the agreement screen). */
  verificationDeniedReason: string | null;
  /** KYC documents (Aadhaar etc.) uploaded on the partner portal. Null if the backend doesn't send it. */
  documents: RiderDocuments | null;
  documentsPortalUrl: string | null;
  /** Where weekly payouts go. Masked by the server (only the last 4 digits); null until the rider adds one. */
  bankAccount: BankAccount | null;
}

export interface BankAccount {
  accountHolderName: string;
  accountNumberLast4: string;
  ifsc: string;
  bankName: string | null;
  upiId: string | null;
  updatedAt: string | null;
}

export type DocumentsStatus = 'complete' | 'expiring' | 'pending' | 'rejected' | 'expired' | 'missing';

export interface RiderDocuments {
  status: DocumentsStatus;
  /** Document types still needed, e.g. ['aadhaar']. */
  missing: string[];
  validUntil: string | null;
  pendingCount: number;
}

export type LedgerReason =
  | 'cod_collected'
  | 'settlement_payout'
  | 'settlement_deduction'
  | 'order_refund'
  | 'order_payment'
  | 'manual_adjustment'
  | 'cash_handover'
  | 'target_bonus';

export interface WalletLedgerEntry {
  id: number;
  entryType: 'credit' | 'debit';
  amount: number;
  /** A LedgerReason, or any newer reason the backend adds — see utils/ledger.ts for the label. */
  reason: string;
  notes: string | null;
  createdAt: string;
}

// ---- Support (complaints with a reference number, status and a reply thread) ----------------------------------------------

export type SupportCategory = 'order_issue' | 'payment_settlement' | 'technical' | 'login_problem' | 'complaint' | 'other';

export type SupportStatus = 'open' | 'in_progress' | 'resolved';

export interface SupportTicket {
  id: number;
  /** The complaint number the rider quotes, e.g. "FPS-…". */
  reference: string;
  category: SupportCategory;
  orderId: number | null;
  status: SupportStatus;
  /** The complaint's first message. */
  message: string;
  messageCount: number;
  /** Who wrote last: 'admin' means Fengle has replied and is waiting on the rider. */
  lastMessageBy: 'partner' | 'admin';
  lastMessageAt: string | null;
  createdAt: string;
  resolvedAt: string | null;
}

export interface SupportAttachment {
  id: number;
  name: string;
  contentType: string;
  size: number;
}

export interface SupportMessage {
  id: number;
  author: 'partner' | 'admin';
  body: string;
  createdAt: string;
  attachments: SupportAttachment[];
}

export interface SupportContact {
  phone: string | null;
  whatsapp: string | null;
  email: string | null;
  hours: string | null;
}

/** One admin-set target bonus (for example "10 deliveries today = ₹100") with this rider's progress in the current day or week. */
export interface RiderTarget {
  ruleId: number;
  name: string | null;
  period: 'daily' | 'weekly';
  targetOrders: number;
  bonusAmount: number;
  completedOrders: number;
  achieved: boolean;
  /** 0 until the bonus has been added to the wallet. */
  bonusPaid: number;
  periodStart: string;
  periodEnd: string;
}
