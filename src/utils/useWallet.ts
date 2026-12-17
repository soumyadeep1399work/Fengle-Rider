import { useCallback, useEffect, useState } from 'react';
import { fetchBalance, fetchLedger } from '../api/wallet';
import { WalletLedgerEntry } from '../types';
import { errorMessage } from './actions';
import { DEFAULT_CASH_LIMIT } from './cashLimit';

/**
 * The rider's wallet balance and its entries, newest first. A positive balance is money Fengle owes the rider; a negative one is
 * cash-on-delivery money the rider is holding for Fengle.
 */
export function useWallet() {
  const [balance, setBalance] = useState<number | null>(null);
  const [ledger, setLedger] = useState<WalletLedgerEntry[]>([]);
  const [cashLimit, setCashLimit] = useState(DEFAULT_CASH_LIMIT);
  // A server that sends the cash limit is also one that takes online deposits.
  const [depositsSupported, setDepositsSupported] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const [{ balance: b, cash_limit: limit }, entries] = await Promise.all([fetchBalance(), fetchLedger(500)]);
      setBalance(Number(b));
      setCashLimit(Number(limit) > 0 ? Number(limit) : DEFAULT_CASH_LIMIT);
      setDepositsSupported(limit != null);
      setLedger(entries);
      setError('');
    } catch (e) {
      setError(errorMessage(e));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return { balance, cashLimit, depositsSupported, ledger, error, load };
}
