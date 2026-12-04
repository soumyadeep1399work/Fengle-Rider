import { apiFetch } from './client';
import { RiderProfile, RiderStatus, VehicleType } from '../types';

function mapProfile(r: any): RiderProfile {
  return {
    id: Number(r.id),
    name: r.name ?? null,
    phone: String(r.phone),
    vehicleType: r.vehicle_type ?? null,
    vehicleNumber: r.vehicle_number ?? null,
    status: r.status,
    walletBalance: Number(r.wallet_balance ?? 0),
    agreementRequired: Boolean(r.agreementRequired),
    verificationStatus: r.verificationStatus ?? 'approved',
    verificationDeniedReason: r.verificationDeniedReason ?? null,
    documents: r.documents
      ? {
          status: r.documents.status,
          missing: Array.isArray(r.documents.missing) ? r.documents.missing.map(String) : [],
          validUntil: r.documents.validUntil ?? null,
          pendingCount: Number(r.documents.pendingCount ?? 0),
        }
      : null,
    documentsPortalUrl: r.documentsPortalUrl ?? null,
    bankAccount: r.bank_account
      ? {
          accountHolderName: String(r.bank_account.account_holder_name ?? ''),
          accountNumberLast4: String(r.bank_account.account_number_last4 ?? ''),
          ifsc: String(r.bank_account.ifsc ?? ''),
          bankName: r.bank_account.bank_name ?? null,
          upiId: r.bank_account.upi_id ?? null,
          updatedAt: r.bank_account.updated_at ?? null,
        }
      : null,
  };
}

export async function fetchMyProfile(): Promise<RiderProfile> {
  const { rider } = await apiFetch<{ rider: any }>('/riders/me');
  return mapProfile(rider);
}

export interface ProfileUpdate {
  name?: string;
  vehicleType?: VehicleType | null;
  vehicleNumber?: string | null;
}

export async function updateMyProfile(update: ProfileUpdate): Promise<RiderProfile> {
  const { rider } = await apiFetch<{ rider: any }>('/riders/me', {
    method: 'PATCH',
    body: {
      ...(update.name !== undefined ? { name: update.name } : {}),
      ...(update.vehicleType !== undefined ? { vehicle_type: update.vehicleType } : {}),
      ...(update.vehicleNumber !== undefined ? { vehicle_number: update.vehicleNumber } : {}),
    },
  });
  return mapProfile(rider);
}

export interface BankAccountInput {
  accountHolderName: string;
  accountNumber: string;
  ifsc: string;
  upiId?: string | null;
}

/** Saves (or replaces) the account weekly payouts are sent to. The server answers with the masked profile. */
export async function saveBankAccount(input: BankAccountInput): Promise<RiderProfile> {
  const { rider } = await apiFetch<{ rider: any }>('/riders/me/bank-account', {
    method: 'PUT',
    body: {
      account_holder_name: input.accountHolderName,
      account_number: input.accountNumber,
      ifsc: input.ifsc,
      upi_id: input.upiId || null,
    },
  });
  return mapProfile(rider);
}

/** The live admin-set rider pay settings (what new deliveries are paid with) — see utils/earnings.ts. */
export function fetchRate() {
  return apiFetch<{
    rate_per_km: number;
    min_earning_per_delivery: number;
    base_payout?: number;
    incentive_per_delivery?: number;
    /** Distance at the first rate; beyond it `per_km_rate_after_tier` applies. Absent/0 = a single rate. */
    tier_km?: number | null;
    per_km_rate_after_tier?: number | null;
  }>('/riders/me/rate');
}

export function setAvailability(status: RiderStatus) {
  return apiFetch<{ message: string }>('/riders/me/availability', { method: 'PATCH', body: { status } });
}

// The once-a-minute ping while online with nothing to deliver (during a delivery utils/tracking.ts takes over). A rider
// needs at least one successful ping before they're eligible for auto-assignment
// (autoAssignRider filters on last_known_lat/lng being non-null).
export function updateLocation(lat: number, lng: number) {
  return apiFetch<{ message: string }>('/riders/me/location', { method: 'PATCH', body: { lat, lng } });
}

export interface LiveFix {
  lat: number;
  lng: number;
  heading: number | null;
  speed: number | null;
  accuracy: number | null;
  /** The phone's time for this position; the server ignores one that arrives out of order. */
  recordedAt: string;
}

/** One position during a delivery, for the customer's live map. */
export function sendLiveLocation(fix: LiveFix) {
  return apiFetch<{ message: string }>('/riders/me/location', {
    method: 'PATCH',
    timeoutMs: 10000,
    body: {
      lat: fix.lat,
      lng: fix.lng,
      ...(fix.heading != null ? { heading: fix.heading } : {}),
      ...(fix.speed != null ? { speed: fix.speed } : {}),
      ...(fix.accuracy != null ? { accuracy: fix.accuracy } : {}),
      recorded_at: fix.recordedAt,
    },
  });
}
