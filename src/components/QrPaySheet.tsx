import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Image, Modal, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts, status } from '../theme';
import { ApiError } from '../api/client';
import { closePaymentQr, createPaymentQr, fetchQrStatus, PaymentQr, qrErrorCode } from '../api/paymentQr';
import { errorMessage } from '../utils/actions';
import { formatMoney } from '../utils/money';
import { CheckIcon } from './Icons';
import Button from './Button';

type Phase = 'loading' | 'active' | 'paid' | 'ended' | 'error';

/** How often the sheet asks the server whether the customer has paid. */
const POLL_MS = 3000;

interface Props {
  visible: boolean;
  orderId: number;
  amount: number;
  /** Closes the sheet. */
  onClose: () => void;
  /** The server says the customer paid: the screen behind re-reads the order so it stops asking for cash. */
  onPaid: () => void;
  /** The server has UPI QR switched off (or not set up): the screen behind hides the option. */
  onUnavailable: () => void;
}

/**
 * Shows a QR code the customer scans with any UPI app. The order is marked paid only by the server (from Razorpay), so this sheet
 * just waits and asks; there is no "mark as paid" button, so a rider can't claim a payment that never happened.
 */
export default function QrPaySheet({ visible, orderId, amount, onClose, onPaid, onUnavailable }: Props) {
  const insets = useSafeAreaInsets();
  const [phase, setPhase] = useState<Phase>('loading');
  const [qr, setQr] = useState<PaymentQr | null>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const paidTold = useRef(false);
  // The latest callback without making `start` change (a new `start` would re-open the QR).
  const unavailableRef = useRef(onUnavailable);
  unavailableRef.current = onUnavailable;

  const start = useCallback(async () => {
    setPhase('loading');
    setMessage('');
    setImageFailed(false);
    try {
      const q = await createPaymentQr(orderId);
      setQr(q);
      setPhase(q.status === 'paid' ? 'paid' : q.status === 'active' ? 'active' : 'ended');
    } catch (e) {
      const code = qrErrorCode(e);
      // 404 = an older server without UPI QR: same as switched off.
      if (code === 'qr_unavailable' || (e instanceof ApiError && e.status === 404)) {
        unavailableRef.current();
        return;
      }
      if (code === 'already_paid') {
        setPhase('paid');
        return;
      }
      setMessage(errorMessage(e));
      setPhase('error');
    }
  }, [orderId]);

  // Each time the sheet opens: get (or re-open) the QR for this order.
  useEffect(() => {
    if (!visible) return;
    paidTold.current = false;
    start();
  }, [visible, start]);

  // While the QR is showing: ask the server every few seconds whether it was paid.
  useEffect(() => {
    if (!visible || phase !== 'active') return;
    let stopped = false;
    const id = setInterval(async () => {
      if (AppState.currentState !== 'active') return;
      try {
        const s = await fetchQrStatus(orderId);
        if (stopped) return;
        if (s === 'paid') setPhase('paid');
        else if (s === 'closed' || s === 'expired') setPhase('ended');
      } catch {
        // A dropped connection: keep waiting, the next check will catch up.
      }
    }, POLL_MS);
    return () => {
      stopped = true;
      clearInterval(id);
    };
  }, [visible, phase, orderId]);

  // Tell the screen behind once, the moment the payment is confirmed.
  useEffect(() => {
    if (phase === 'paid' && !paidTold.current) {
      paidTold.current = true;
      onPaid();
    }
  }, [phase, onPaid]);

  async function cashInstead() {
    if (phase !== 'active') return onClose();
    setBusy(true);
    setMessage('');
    try {
      // Close the QR first, so the customer can't pay it after handing over cash.
      const result = await closePaymentQr(orderId);
      if (result === 'already_paid') setPhase('paid');
      else onClose();
    } catch (e) {
      setMessage(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={phase === 'active' ? () => {} : onClose} statusBarTranslucent>
      <View style={styles.backdrop}>
        <View style={[styles.sheet, { paddingBottom: 18 + insets.bottom }]}>
          <Text style={styles.title}>Customer pays by UPI</Text>
          <Text style={styles.amount}>{formatMoney(amount)}</Text>

          {phase === 'loading' && (
            <View style={styles.box}>
              <ActivityIndicator color={colors.primary} />
            </View>
          )}

          {phase === 'active' && qr && (
            <>
              <View style={styles.box}>
                {imageFailed ? (
                  <Text style={styles.note}>The QR code couldn’t be shown. Check your connection, then close this and try again.</Text>
                ) : (
                  <Image source={{ uri: qr.imageUrl }} style={styles.qr} resizeMode="contain" onError={() => setImageFailed(true)} accessibilityLabel="UPI QR code" />
                )}
              </View>
              <Text style={styles.note}>Ask the customer to scan this with any UPI app (Google Pay, PhonePe, Paytm...). This screen updates by itself when the payment arrives.</Text>
              <View style={styles.waiting}>
                <ActivityIndicator size="small" color={colors.primary} />
                <Text style={styles.waitingText}>Waiting for payment</Text>
              </View>
            </>
          )}

          {phase === 'paid' && (
            <View style={styles.paid}>
              <View style={styles.tick}>
                <CheckIcon size={26} color={colors.white} strokeWidth={3} />
              </View>
              <Text style={styles.paidTitle}>Payment received</Text>
              <Text style={styles.note}>The customer paid {formatMoney(amount)} online. You don’t need to collect any cash. Ask for the delivery code to finish.</Text>
            </View>
          )}

          {phase === 'ended' && <Text style={styles.noteCenter}>This QR code is no longer open (it expired or was closed). Show a new one, or collect cash.</Text>}
          {phase === 'error' && <Text style={styles.noteCenter}>{message || 'Couldn’t show the QR code.'}</Text>}
          {!!message && phase === 'active' && <Text style={styles.error}>{message}</Text>}

          <View style={styles.actions}>
            {phase === 'paid' ? (
              <Button label="Done" onPress={onClose} height={52} />
            ) : (
              <>
                {(phase === 'ended' || phase === 'error') && <Button label="Show a new QR code" onPress={start} height={50} />}
                <Button
                  label={phase === 'active' ? 'Customer will pay cash instead' : 'Collect cash instead'}
                  variant="outline"
                  loading={busy}
                  onPress={cashInstead}
                />
              </>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const QR_SIZE = 230;

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(37,28,33,0.55)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: colors.surface, borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 18, gap: 10 },
  title: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.ink, textAlign: 'center' },
  amount: { fontFamily: fonts.bodyExtraBold, fontSize: 28, color: colors.primary, textAlign: 'center' },
  box: { height: QR_SIZE + 20, alignItems: 'center', justifyContent: 'center' },
  qr: { width: QR_SIZE, height: QR_SIZE },
  note: { fontFamily: fonts.body, fontSize: 13, lineHeight: 19, color: colors.bodyMuted, textAlign: 'center' },
  noteCenter: { fontFamily: fonts.body, fontSize: 13.5, lineHeight: 20, color: colors.bodyMuted, textAlign: 'center', paddingVertical: 18 },
  waiting: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  waitingText: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.primary },
  paid: { alignItems: 'center', gap: 8, paddingVertical: 14 },
  tick: { width: 52, height: 52, borderRadius: 26, backgroundColor: status.doneText, alignItems: 'center', justifyContent: 'center' },
  paidTitle: { fontFamily: fonts.bodyExtraBold, fontSize: 18, color: status.doneText },
  error: { fontFamily: fonts.bodyBold, fontSize: 12.5, color: status.alert, textAlign: 'center' },
  actions: { gap: 8, marginTop: 4 },
});
