import { apiFetch } from './client';
import { WalletLedgerEntry } from '../types';

export function fetchBalance() {
  // `cash_limit` is sent only by a server that has the rider cash limit.
  return apiFetch<{ balance: string | number; cash_limit?: string | number | null }>('/wallet/balance');
}

function mapEntry(e: any): WalletLedgerEntry {
  return {
    id: Number(e.id),
    entryType: e.entry_type,
    amount: Number(e.amount ?? 0),
    reason: e.reason,
    notes: e.notes ?? null,
    createdAt: String(e.created_at),
  };
}

export async function fetchLedger(limit = 50): Promise<WalletLedgerEntry[]> {
  const { ledger } = await apiFetch<{ ledger: any[] }>('/wallet/ledger', { query: { limit } });
  return ledger.map(mapEntry);
}

/** A Razorpay order for paying some of the held cash to Fengle. `amount` comes back in paise, as the checkout wants it. */
export interface DepositOrder {
  deposit_id: number;
  razorpay_order_id: string;
  key_id: string;
  amount: number;
  currency: string;
}

export function createDeposit(rupees: number) {
  return apiFetch<DepositOrder>('/wallet/deposits', { method: 'POST', body: { amount: rupees } });
}

/** Tells the server the checkout succeeded so the wallet is credited now (Razorpay's webhook also credits it, only once). */
export function verifyDeposit(result: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) {
  return apiFetch<{ already_credited: boolean }>('/wallet/deposits/verify', { method: 'POST', body: result });
}
