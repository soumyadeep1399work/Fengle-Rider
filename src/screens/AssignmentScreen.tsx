import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, KeyboardAvoidingView, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts, status } from '../theme';
import { useDelivery } from '../context/DeliveryContext';
import { Delivery } from '../types';
import { ApiError } from '../api/client';
import { formatTripDistance, pickupDistance, tripDistance } from '../utils/geo';
import { formatMoney } from '../utils/money';
import { paymentLabel } from '../utils/deliveryFormat';
import { errorMessage } from '../utils/actions';
import { openMapsDirections } from '../utils/navigate';
import { expectedEarning } from '../utils/earnings';
import Button from '../components/Button';
import OtpBoxes from '../components/OtpBoxes';
import QrPaySheet from '../components/QrPaySheet';
import TrackingBanner from '../components/TrackingBanner';
import { Card, DetailRow, PageHeader, StatBox, Stepper } from '../components/ui';
import {
  BuildingIcon, CardIcon, CheckIcon, LandmarkIcon, NavProfileIcon, NoteIcon, PhoneIcon, PinIcon, ShopIcon,
} from '../components/Icons';
import { usePullRefresh } from '../utils/usePullRefresh';
import { useRiderPosition } from '../utils/useRiderPosition';

const CODE_LENGTH = 4;

type Step = 'to_restaurant' | 'at_restaurant' | 'to_customer' | 'at_customer';

/** How often the screen re-reads the order while the rider is on the way, to catch the server's automatic arrival. */
const ARRIVAL_POLL_MS = 5000;

/**
 * The delivery steps: head to the restaurant (Reached restaurant) -> collect the food (Picked up) -> head to the customer
 * (no button: the server records the arrival itself once the rider's location pings are near the address) -> hand over with
 * the customer's code (Complete delivery). `arrived.restaurant` carries an arrival already recorded on this phone, for when the
 * server hasn't answered yet (or is an older version without the arrival buttons).
 */
function stepFor(d: Delivery, arrived: { restaurant: boolean }): Step {
  if (d.status === 'accepted') return d.reachedRestaurantAt || arrived.restaurant ? 'at_restaurant' : 'to_restaurant';
  return d.reachedCustomerAt ? 'at_customer' : 'to_customer';
}

export default function AssignmentScreen({ delivery }: { delivery: Delivery }) {
  const { closeAssignmentView, markPickedUp, markOnTheWay, markReachedRestaurant, markDelivered, refresh } = useDelivery();
  const pullRefresh = usePullRefresh(refresh);
  const insets = useSafeAreaInsets();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [code, setCode] = useState('');
  const [arrived, setArrived] = useState({ restaurant: false });
  const [qrOpen, setQrOpen] = useState(false);
  // Set when the server says UPI QR is switched off: the option disappears for this screen.
  const [qrUnavailable, setQrUnavailable] = useState(false);
  const onQrUnavailable = useCallback(() => {
    setQrUnavailable(true);
    setQrOpen(false);
  }, []);

  const step = stepFor(delivery, arrived);

  // On the way: re-read the order every few seconds so the screen flips to the OTP step as soon as the server records the arrival.
  useEffect(() => {
    if (step !== 'to_customer') return;
    const id = setInterval(() => {
      if (AppState.currentState === 'active') refresh();
    }, ARRIVAL_POLL_MS);
    return () => clearInterval(id);
  }, [step, refresh]);

  // "On the way" normally follows pickup by itself; if that call was missed, retry it once so the arrival can be recorded.
  const onTheWayTried = useRef<number | null>(null);
  useEffect(() => {
    if (delivery.status !== 'picked_up' || onTheWayTried.current === delivery.id) return;
    onTheWayTried.current = delivery.id;
    markOnTheWay(delivery.id).catch(() => {});
  }, [delivery.status, delivery.id, markOnTheWay]);
  const pickup = step === 'to_restaurant' || step === 'at_restaurant';
  const trip = tripDistance(delivery);
  // On the way to the restaurant: how far away it is from here (a straight-line estimate, so always marked approximate).
  const riderPosition = useRiderPosition(step === 'to_restaurant');
  const toRestaurant = step === 'to_restaurant' ? pickupDistance(riderPosition, delivery) : null;
  const earning = expectedEarning(delivery);
  const cod = delivery.paymentMethod === 'cod';
  // A COD order the customer already paid by UPI QR: no cash to collect and nothing to confirm.
  const cashDue = cod && !delivery.paidViaQr;
  const payment = `${paymentLabel(delivery.paymentMethod)} · ${formatMoney(delivery.grandTotal)}`;
  // Only after pickup: the customer's phone has no reason to exist on the restaurant leg, and the backend doesn't send it there.
  const canCallCustomer = delivery.status !== 'accepted' && !!delivery.customerPhone;

  function callCustomer() {
    if (delivery.customerPhone) Linking.openURL(`tel:${delivery.customerPhone}`).catch(() => {});
  }

  function navigate() {
    openMapsDirections(
      pickup
        ? { lat: delivery.restaurantLat, lng: delivery.restaurantLng, address: delivery.restaurantAddress, label: 'Pick up from' }
        : { lat: delivery.deliveryLat, lng: delivery.deliveryLng, address: delivery.deliveryAddress, label: 'Deliver to' }
    );
  }
  const canNavigate = pickup
    ? delivery.restaurantLat != null || !!delivery.restaurantAddress
    : delivery.deliveryLat != null || !!delivery.deliveryAddress;

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (e) {
      setError(errorMessage(e));
      // 409 = the order isn't in the state this phone thought (e.g. "not at the customer yet"): re-read it so the screen matches the server.
      if (e instanceof ApiError && e.status === 409) refresh();
    } finally {
      setBusy(false);
    }
  }

  // An older server has no arrival route (404): don't strand the rider, just carry on to the next step on this phone.
  async function recordRestaurantArrival() {
    try {
      await markReachedRestaurant(delivery.id);
    } catch (e) {
      if (!(e instanceof ApiError && e.status === 404)) throw e;
    }
    setArrived({ restaurant: true });
  }

  // "On the way" normally follows pickup by itself; if that call was missed, do it before the next step so delivery stays possible.
  async function ensureOnTheWay() {
    if (delivery.status === 'picked_up') await markOnTheWay(delivery.id);
  }

  function onPrimaryAction() {
    if (step === 'to_restaurant') return run(recordRestaurantArrival);
    if (step === 'at_restaurant') return run(() => markPickedUp(delivery.id));
    if (step === 'to_customer') return Promise.resolve(); // no button on this step: arrival is automatic
    return run(async () => {
      await ensureOnTheWay();
      await markDelivered(delivery.id, code, cashDue ? delivery.grandTotal : undefined);
    });
  }

  const primaryLabel =
    step === 'to_restaurant' ? 'Reached restaurant'
      : step === 'at_restaurant' ? 'Picked up the order'
        : cashDue ? `Complete delivery · ${formatMoney(delivery.grandTotal)} collected`
            : 'Complete delivery';

  const callButton = canCallCustomer ? (
    <Pressable onPress={callCustomer} style={styles.call} accessibilityRole="button" accessibilityLabel="Call customer">
      <PhoneIcon size={18} color={colors.white} />
    </Pressable>
  ) : undefined;

  return (
    <View style={styles.screen}>
      <PageHeader title={`Order #${delivery.id}`} onBack={closeAssignmentView} />
      <KeyboardAvoidingView style={styles.flex} behavior="padding">
        <ScrollView style={styles.flex} contentContainerStyle={styles.content} refreshControl={pullRefresh} keyboardShouldPersistTaps="handled">
          <Stepper current={pickup ? 0 : step === 'to_customer' ? 1 : 2} />
          <TrackingBanner />
          {delivery.isClubbed && <Text style={styles.club}>Clubbed pickup — {delivery.categoriesLabel}, one kitchen</Text>}

          {pickup && (
            <>
              <View style={styles.orderCard}>
                <Text style={styles.orderCardLabel}>Order number</Text>
                <Text style={styles.orderCardNumber}>#{delivery.id}</Text>
                <Text style={styles.orderCardNote}>Check this number with the kitchen before you take the food.</Text>
              </View>

              <Text style={styles.heading}>{step === 'to_restaurant' ? 'Reach the restaurant' : 'You are at the restaurant'}</Text>
              {step === 'at_restaurant' && (
                <View style={styles.reached}>
                  <CheckIcon size={15} color={status.doneText} strokeWidth={3} />
                  <Text style={styles.reachedText}>Reached restaurant</Text>
                </View>
              )}

              <Card style={styles.rows}>
                <DetailRow icon={<ShopIcon color={colors.primary} />} label="Restaurant">
                  <Text style={styles.name}>{delivery.restaurantName ?? 'Kitchen'}</Text>
                  <Text style={styles.sub}>
                    {delivery.restaurantAddress ?? 'Kitchen address isn’t available yet — check with support if you can’t find it.'}
                  </Text>
                </DetailRow>
                <DetailRow icon={<PinIcon size={20} color={status.alert} />} label="Delivery area">
                  <Text style={styles.name}>{delivery.deliveryArea ?? 'Shown after pickup'}</Text>
                  <Text style={styles.sub}>Full address and customer details appear after you pick up.</Text>
                </DetailRow>
                <DetailRow icon={<CardIcon color={colors.primary} />} label="Payment method">{payment}</DetailRow>
              </Card>
            </>
          )}

          {step === 'to_customer' && (
            <>
              <Text style={styles.heading}>Customer details</Text>
              <Card style={styles.rows}>
                <DetailRow icon={<NavProfileIcon color={colors.primary} />} label="Name">{delivery.customerName ?? 'Customer'}</DetailRow>
                {canCallCustomer && (
                  <DetailRow icon={<PhoneIcon color={colors.primary} />} label="Phone" right={callButton}>{delivery.customerPhone as string}</DetailRow>
                )}
                <DetailRow icon={<PinIcon size={20} color={status.alert} />} label="Address">{delivery.deliveryAddress ?? '—'}</DetailRow>
                {!!delivery.deliveryBuilding && (
                  <DetailRow icon={<BuildingIcon color={colors.primary} />} label="Flat / building / floor">{delivery.deliveryBuilding}</DetailRow>
                )}
                {!!delivery.deliveryLandmark && (
                  <DetailRow icon={<LandmarkIcon color={colors.primary} />} label="Landmark">{delivery.deliveryLandmark}</DetailRow>
                )}
                {!!delivery.deliveryInstructions && (
                  <DetailRow icon={<NoteIcon color={colors.gold} />} label="Delivery instruction">
                    <Text style={styles.instruction}>{delivery.deliveryInstructions}</Text>
                  </DetailRow>
                )}
                <DetailRow icon={<CardIcon color={colors.primary} />} label="Payment method">{payment}</DetailRow>
              </Card>
            </>
          )}

          {step === 'at_customer' && (
            <>
              <Text style={styles.heading}>You’ve reached the customer location</Text>
              <View style={styles.reached}>
                <CheckIcon size={15} color={status.doneText} strokeWidth={3} />
                <Text style={styles.reachedText}>Reached customer</Text>
              </View>
              <Card style={styles.rows}>
                <DetailRow icon={<NavProfileIcon color={colors.primary} />} label={delivery.customerName ?? 'Customer'} right={callButton}>
                  <Text style={styles.sub}>
                    {[delivery.deliveryBuilding, delivery.deliveryAddress].filter(Boolean).join(', ')}
                  </Text>
                </DetailRow>
                {!!delivery.deliveryInstructions && (
                  <DetailRow icon={<NoteIcon color={colors.gold} />} label="Delivery instruction">
                    <Text style={styles.instruction}>{delivery.deliveryInstructions}</Text>
                  </DetailRow>
                )}
              </Card>

              <Text style={styles.otpTitle}>Enter Delivery OTP</Text>
              <Text style={styles.otpBody}>Ask the customer for the {CODE_LENGTH}-digit delivery code shown in their app.</Text>
              <OtpBoxes
                value={code}
                length={CODE_LENGTH}
                editable={!busy}
                onChange={(c) => {
                  setCode(c);
                  setError('');
                }}
              />
              {cashDue && (
                <>
                  <View style={styles.codNote}>
                    <Text style={styles.codNoteText}>
                      Please collect <Text style={styles.codAmount}>{formatMoney(delivery.grandTotal)}</Text> in cash from the customer before completing.
                    </Text>
                  </View>
                  {!qrUnavailable && (
                    <Button label="Customer pays by UPI QR instead" variant="outline" color={colors.primaryMid} height={46} onPress={() => setQrOpen(true)} />
                  )}
                </>
              )}
              {cod && delivery.paidViaQr && (
                <View style={styles.paidNote}>
                  <CheckIcon size={15} color={status.doneText} strokeWidth={3} />
                  <Text style={styles.paidNoteText}>Paid by UPI · {formatMoney(delivery.grandTotal)}. No cash to collect.</Text>
                </View>
              )}
            </>
          )}

          <View style={styles.stats}>
            {toRestaurant != null && <StatBox label="To restaurant" value={formatTripDistance(toRestaurant)} />}
            {trip != null && <StatBox label={trip.approx ? 'Distance (approx.)' : 'Distance by road'} value={formatTripDistance(trip)} />}
            {earning != null && <StatBox label="Trip Income (est.)" value={formatMoney(earning)} color={status.doneText} />}
          </View>

          <Text style={styles.heading}>Items</Text>
          <Card style={styles.rows}>
            {delivery.items.map((it) => (
              <View key={it.itemId} style={styles.itemRow}>
                <Text style={styles.itemName}>{it.name}</Text>
                <Text style={styles.itemQty}>× {it.quantity}</Text>
              </View>
            ))}
          </Card>
        </ScrollView>

        <View style={[styles.footer, { paddingBottom: 12 + insets.bottom }]}>
          {!!error && <Text style={styles.error}>{error}</Text>}
          {step !== 'at_customer' && (
            <Button
              label={pickup ? 'Navigate to restaurant' : 'Navigate to customer'}
              variant="outline"
              color={colors.primaryMid}
              height={48}
              disabled={!canNavigate}
              onPress={navigate}
            />
          )}
          {step === 'to_customer' ? (
            <View style={styles.onTheWay}>
              <ActivityIndicator size="small" color={colors.primary} />
              <Text style={styles.onTheWayText}>
                On the way to the customer. This screen moves on by itself when you reach the address.
              </Text>
            </View>
          ) : (
            <Button
              label={primaryLabel}
              height={52}
              loading={busy}
              disabled={step === 'at_customer' && code.length !== CODE_LENGTH}
              onPress={onPrimaryAction}
            />
          )}
        </View>
      </KeyboardAvoidingView>
      <QrPaySheet
        visible={qrOpen}
        orderId={delivery.id}
        amount={delivery.grandTotal}
        onClose={() => setQrOpen(false)}
        onPaid={refresh}
        onUnavailable={onQrUnavailable}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: colors.page },
  content: { padding: 16, paddingBottom: 24, gap: 10 },
  club: { fontFamily: fonts.bodyBold, fontSize: 12, color: colors.primaryMid },
  orderCard: { padding: 14, borderRadius: 14, backgroundColor: colors.primaryTint, alignItems: 'center' },
  orderCardLabel: { fontFamily: fonts.bodyBold, fontSize: 11.5, color: colors.primaryMid },
  orderCardNumber: { fontFamily: fonts.heading, fontSize: 38, letterSpacing: -1, color: colors.primary },
  orderCardNote: { fontFamily: fonts.body, fontSize: 12.5, lineHeight: 18, color: colors.bodyMuted, textAlign: 'center' },
  heading: { marginTop: 6, fontFamily: fonts.bodyExtraBold, fontSize: 15, color: colors.ink },
  reached: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 11, borderRadius: 12, backgroundColor: status.doneBg },
  reachedText: { fontFamily: fonts.bodyExtraBold, fontSize: 13.5, color: status.doneText },
  rows: { paddingVertical: 2 },
  name: { fontFamily: fonts.bodyExtraBold, fontSize: 14.5, color: colors.ink },
  sub: { marginTop: 2, fontFamily: fonts.body, fontSize: 12.5, lineHeight: 18, color: colors.bodyMuted },
  instruction: { fontFamily: fonts.bodyExtraBold, fontSize: 14.5, lineHeight: 21, color: colors.ink },
  call: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.veg, alignItems: 'center', justifyContent: 'center' },
  otpTitle: { marginTop: 6, textAlign: 'center', fontFamily: fonts.bodyExtraBold, fontSize: 15, color: colors.ink },
  otpBody: { marginBottom: 2, textAlign: 'center', fontFamily: fonts.body, fontSize: 12.5, lineHeight: 18, color: colors.bodyMuted },
  codNote: { padding: 12, borderRadius: 12, backgroundColor: colors.goldChipBg },
  codNoteText: { fontFamily: fonts.bodyBold, fontSize: 13, lineHeight: 19, color: colors.goldChipText, textAlign: 'center' },
  paidNote: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, padding: 12, borderRadius: 12, backgroundColor: status.doneBg },
  paidNoteText: { fontFamily: fonts.bodyBold, fontSize: 13, color: status.doneText },
  codAmount: { fontFamily: fonts.bodyExtraBold, color: colors.ink },
  stats: { flexDirection: 'row', gap: 10 },
  itemRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 9 },
  itemName: { flex: 1, paddingRight: 10, fontFamily: fonts.body, fontSize: 13.5, color: colors.ink },
  itemQty: { fontFamily: fonts.body, fontSize: 13.5, color: colors.bodyMuted },
  footer: { gap: 8, paddingTop: 10, paddingHorizontal: 16, borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.surface },
  error: { fontFamily: fonts.bodyBold, fontSize: 12.5, color: status.alert, textAlign: 'center' },
  onTheWay: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, minHeight: 52, paddingHorizontal: 14, borderRadius: 14, backgroundColor: colors.primaryTint },
  onTheWayText: { flex: 1, fontFamily: fonts.bodyBold, fontSize: 12.5, lineHeight: 18, color: colors.primaryMid },
});
