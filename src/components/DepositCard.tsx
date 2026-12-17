import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, fonts, status } from '../theme';
import { ApiError } from '../api/client';
import { createDeposit, verifyDeposit } from '../api/wallet';
import { useAuth } from '../context/AuthContext';
import { errorMessage } from '../utils/actions';
import { formatMoney } from '../utils/money';
import { openDepositCheckout, PaidResult } from '../utils/razorpay';
import Button from './Button';
import { Card } from './ui';

const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Pay the cash held on COD orders to Fengle online. The amount starts at everything held and can be lowered. `onPaid` re-reads the
 * wallet. Once Razorpay has taken a payment this never offers to pay again until the server has confirmed it.
 */
export default function DepositCard({ held, onPaid }: { held: number; onPaid: () => unknown }) {
  const { user } = useAuth();
  const [typed, setTyped] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const [unconfirmed, setUnconfirmed] = useState<PaidResult | null>(null);
  // The server can have online deposits switched off (503 with a JSON body): then the rider is just told to hand the cash over.
  const [unavailable, setUnavailable] = useState(false);

  const text = typed ?? String(round2(held));
  const amount = round2(Number(text));
  const valid = Number.isFinite(amount) && amount >= 1 && amount <= round2(held);

  async function confirm(result: PaidResult) {
    try {
      await verifyDeposit(result);
      setUnconfirmed(null);
      setTyped(null);
      setDone('Payment received. Your wallet is updated.');
      await onPaid();
    } catch {
      setUnconfirmed(result);
      setError('Razorpay has taken the payment, but we could not confirm it yet. Do not pay again. It will show in your wallet shortly.');
    }
  }

  async function pay() {
    setError('');
    setDone('');
    setBusy(true);
    try {
      const order = await createDeposit(amount);
      const result = await openDepositCheckout(order, user?.phone ?? '');
      if (result) await confirm(result);
    } catch (e) {
      if (e instanceof ApiError && e.status === 503 && e.body && typeof e.body === 'object') {
        setUnavailable(true);
        return;
      }
      setError(errorMessage(e));
      // The amount held may have changed since the screen loaded (an admin recorded a handover).
      await onPaid();
    } finally {
      setBusy(false);
    }
  }

  async function checkAgain() {
    if (!unconfirmed) return;
    setError('');
    setBusy(true);
    await confirm(unconfirmed);
    setBusy(false);
  }

  if (held < 1 && !done && !unconfirmed) return null;
  if (unavailable) {
    return (
      <Card style={styles.card}>
        <Text style={styles.heading}>Pay your cash online</Text>
        <Text style={styles.hint}>Online payment isn't available right now. Please hand the cash to Fengle.</Text>
      </Card>
    );
  }
  return (
    <Card style={styles.card}>
      <Text style={styles.heading}>Pay your cash online</Text>
      {unconfirmed ? (
        <Button label="Check again" height={46} loading={busy} onPress={checkAgain} />
      ) : (
        held >= 1 && (
          <>
            <View style={styles.field}>
              <Text style={styles.rupee}>₹</Text>
              <TextInput
                style={styles.input}
                value={text}
                onChangeText={(t) => setTyped(t.replace(/[^0-9.]/g, ''))}
                keyboardType="decimal-pad"
                editable={!busy}
                accessibilityLabel="Amount to pay"
              />
            </View>
            {!valid && <Text style={styles.hint}>Enter an amount from ₹1 to {formatMoney(held)}.</Text>}
            <Button label={valid ? `Pay ${formatMoney(amount)}` : 'Pay'} height={46} loading={busy} disabled={!valid} onPress={pay} />
          </>
        )
      )}
      {!!error && <Text style={styles.error}>{error}</Text>}
      {!!done && <Text style={styles.done}>{done}</Text>}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: 10, marginTop: 10 },
  heading: { fontFamily: fonts.bodyExtraBold, fontSize: 13.5, color: colors.ink },
  field: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1.5, borderColor: colors.line, borderRadius: 12, paddingHorizontal: 12 },
  rupee: { fontFamily: fonts.bodyExtraBold, fontSize: 18, color: colors.bodyMuted },
  input: { flex: 1, height: 46, fontFamily: fonts.bodyExtraBold, fontSize: 18, color: colors.ink },
  hint: { fontFamily: fonts.body, fontSize: 12, color: colors.bodyMuted },
  error: { fontFamily: fonts.bodyBold, fontSize: 12.5, lineHeight: 18, color: status.alert },
  done: { fontFamily: fonts.bodyBold, fontSize: 12.5, color: status.doneText },
});
