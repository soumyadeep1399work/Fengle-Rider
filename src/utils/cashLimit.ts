/** Used until the server sends its own `cash_limit` with the wallet balance. */
export const DEFAULT_CASH_LIMIT = 500;

/** Cash-on-delivery money the rider is holding for Fengle: the negative part of the wallet balance. */
export function cashHeld(balance: number | null): number {
  return balance != null && balance < 0 ? -balance : 0;
}

/** At or over the limit the rider is warned to hand the cash over. It is only a warning: orders keep coming. */
export function overCashLimit(balance: number | null, limit: number): boolean {
  return cashHeld(balance) >= limit;
}
