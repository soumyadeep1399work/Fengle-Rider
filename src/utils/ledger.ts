import { LedgerReason } from '../types';

const LEDGER_LABEL: Record<LedgerReason, string> = {
  cod_collected: 'Cash collected (COD)',
  settlement_payout: 'Settlement payout',
  settlement_deduction: 'Settlement deduction',
  order_refund: 'Order refund',
  order_payment: 'Order payment',
  manual_adjustment: 'Manual adjustment',
  cash_handover: 'Cash handed over to Fengle',
  target_bonus: 'Target bonus',
};

/** A readable label for a wallet ledger reason; a reason the app doesn't know yet is prettified, never shown raw. */
export function ledgerLabel(reason: string): string {
  const known = LEDGER_LABEL[reason as LedgerReason];
  if (known) return known;
  const words = reason.replace(/_/g, ' ').trim();
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : 'Wallet entry';
}
