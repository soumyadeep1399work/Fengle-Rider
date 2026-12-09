import { useCallback, useEffect, useState } from 'react';
import { fetchBalance, fetchLedger } from '../api/wallet';
import { WalletLedgerEntry } from '../types';
import { errorMessage } from './actions';

/**
 * The rider's wallet balance and its entries, newest first. A positive balance is money Fengle owes the rider; a negative one is
 * cash-on-delivery money the rider is holding for Fengle.
 */
export function useWallet() {
  const [balance, setBalance] = useState<number | null>(null);
  const [ledger, setLedger] = useState<WalletLedgerEntry[]>([]);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const [{ balance: b }, entries] = await Promise.all([fetchBalance(), fetchLedger(500)]);
      setBalance(Number(b));
      setLedger(entries);
      setError('');
    } catch (e) {
      setError(errorMessage(e));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return { balance, ledger, error, load };
}
