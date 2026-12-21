import { ApiError, apiFetch } from './client';

/** A UPI QR code for one cash-on-delivery order: the customer pays it instead of handing over cash. */
export interface PaymentQr {
  id: string;
  status: 'active' | 'paid' | 'closed' | 'expired';
  /** Razorpay's hosted picture of the QR code. */
  imageUrl: string;
  amount: number;
  expiresAt: string | null;
}

export type QrStatus = 'none' | 'active' | 'paid' | 'closed' | 'expired';

function mapQr(q: any): PaymentQr {
  return {
    id: String(q.id ?? ''),
    status: q.status === 'paid' || q.status === 'closed' || q.status === 'expired' ? q.status : 'active',
    imageUrl: String(q.image_url ?? ''),
    amount: Number(q.amount ?? 0),
    expiresAt: q.expires_at ?? null,
  };
}

/** The server's machine-readable error (`qr_unavailable`, `already_paid`, ...), if it sent one. */
export function qrErrorCode(e: unknown): string | null {
  if (!(e instanceof ApiError) || !e.body || typeof e.body !== 'object') return null;
  const code = (e.body as any).code;
  return typeof code === 'string' ? code : null;
}

/** Creates the QR (or returns the one already open for this order). */
export async function createPaymentQr(orderId: number): Promise<PaymentQr> {
  const { qr } = await apiFetch<{ qr: any }>(`/orders/${orderId}/payment-qr`, { method: 'POST', body: {} });
  return mapQr(qr);
}

/** Has the customer paid it yet? Only the server can say so (from Razorpay): the app never decides this. */
export async function fetchQrStatus(orderId: number): Promise<QrStatus> {
  const { status } = await apiFetch<{ status: string }>(`/orders/${orderId}/payment-qr`);
  return status === 'active' || status === 'paid' || status === 'closed' || status === 'expired' ? status : 'none';
}

/** Closes the QR so it can't be paid any more (the rider takes cash instead). `already_paid` = the customer got there first. */
export async function closePaymentQr(orderId: number): Promise<'closed' | 'already_paid'> {
  try {
    await apiFetch(`/orders/${orderId}/payment-qr`, { method: 'DELETE' });
    return 'closed';
  } catch (e) {
    if (e instanceof ApiError && e.status === 409 && qrErrorCode(e) === 'already_paid') return 'already_paid';
    throw e;
  }
}
