import { WalletLedgerEntry } from '../types';

/** Target bonuses the server added to the wallet inside a period (a `{ from, to }` range in ms, `to` excluded). */
export function bonusIn(ledger: WalletLedgerEntry[], range: { from: number; to: number }): number {
  return ledger.reduce((sum, e) => {
    if (e.reason !== 'target_bonus' || e.entryType !== 'credit') return sum;
    const at = Date.parse(e.createdAt);
    return at >= range.from && at < range.to ? sum + e.amount : sum;
  }, 0);
}
