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
  | 'cash_handover';

export interface WalletLedgerEntry {
  id: number;
  entryType: 'credit' | 'debit';
  amount: number;
  /** A LedgerReason, or any newer reason the backend adds — see utils/ledger.ts for the label. */
  reason: string;
  notes: string | null;
  createdAt: string;
}
