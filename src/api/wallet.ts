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
