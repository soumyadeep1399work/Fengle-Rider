import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, fonts } from '../theme';
import { useDelivery } from '../context/DeliveryContext';
import { Delivery } from '../types';
import { ApiError } from '../api/client';
import { formatTripDistance, tripDistance } from '../utils/geo';
import { formatMoney } from '../utils/money';
import { paymentLabel } from '../utils/deliveryFormat';
import { errorMessage } from '../utils/actions';
import { openMapsDirections } from '../utils/navigate';
import { expectedEarning } from '../utils/earnings';
import Button from '../components/Button';
import DeliverySheet from '../components/DeliverySheet';
import TrackingBanner from '../components/TrackingBanner';
import { BackIcon } from '../components/Icons';
import { usePullRefresh } from '../utils/usePullRefresh';

type Step = 'to_restaurant' | 'at_restaurant' | 'to_customer' | 'at_customer';

interface Stage {
  step: Step;
  stageLabel: string;
  locationLabel: string;
  locationName: string | null;
  locationAddress: string | null;
  lat: number | null;
  lng: number | null;
  primaryLabel: string;
}

/** How often the screen re-reads the order while the rider is on the way, to catch the server's automatic arrival. */
const ARRIVAL_POLL_MS = 5000;

/**
 * The delivery steps: head to the restaurant (Reached restaurant) -> collect the food (Picked up) -> head to the customer
 * (no button: the server records the arrival itself once the rider's location pings are near the address) -> hand over with
 * the customer's code (Confirm delivery). `arrived.restaurant` carries an arrival already recorded on this phone, for when the
 * server hasn't answered yet (or is an older version without the arrival button).
 */
function stageFor(d: Delivery, arrived: { restaurant: boolean }): Stage {
  if (d.status === 'accepted') {
    const atRestaurant = !!d.reachedRestaurantAt || arrived.restaurant;
    return {
      step: atRestaurant ? 'at_restaurant' : 'to_restaurant',
      stageLabel: atRestaurant ? 'At restaurant' : 'To restaurant',
      locationLabel: 'Pick up from',
      locationName: d.restaurantName,
      locationAddress: d.restaurantAddress,
      lat: d.restaurantLat,
      lng: d.restaurantLng,
      primaryLabel: atRestaurant ? 'Picked up' : 'Reached restaurant',
    };
  }
  const atCustomer = !!d.reachedCustomerAt;
  return {
    step: atCustomer ? 'at_customer' : 'to_customer',
    stageLabel: atCustomer ? 'At customer' : 'To customer',
    locationLabel: 'Deliver to',
    // The customer's name, building/floor, landmark and instructions come with the order once it is picked up.
    locationName: d.customerName,
    locationAddress: d.deliveryAddress,
    lat: d.deliveryLat,
    lng: d.deliveryLng,
    primaryLabel: 'Confirm delivery',
  };
}

export default function AssignmentScreen({ delivery }: { delivery: Delivery }) {
  const { closeAssignmentView, markPickedUp, markOnTheWay, markReachedRestaurant, markDelivered, refresh } = useDelivery();
  const pullRefresh = usePullRefresh(refresh);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [deliverOpen, setDeliverOpen] = useState(false);
  const [arrived, setArrived] = useState({ restaurant: false });

  const stage = stageFor(delivery, arrived);

  // On the way: re-read the order every few seconds so the screen flips to the delivery step as soon as the server records the arrival.
  useEffect(() => {
    if (stage.step !== 'to_customer') return;
    const id = setInterval(() => {
      if (AppState.currentState === 'active') refresh();
    }, ARRIVAL_POLL_MS);
    return () => clearInterval(id);
  }, [stage.step, refresh]);

  // "On the way" normally follows pickup by itself; if that call was missed, retry it once so the arrival can be recorded.
  const onTheWayTried = useRef<number | null>(null);
  useEffect(() => {
    if (delivery.status !== 'picked_up' || onTheWayTried.current === delivery.id) return;
    onTheWayTried.current = delivery.id;
    markOnTheWay(delivery.id).catch(() => {});
  }, [delivery.status, delivery.id, markOnTheWay]);
  const trip = tripDistance(delivery);
  const customerStep = stage.step === 'to_customer' || stage.step === 'at_customer';
  const earning = expectedEarning(delivery);
  // Only on the "to customer" leg — the customer's phone has no reason to
  // exist on the "to restaurant" one, and the backend doesn't send it there.
  const canCallCustomer = delivery.status !== 'accepted' && !!delivery.customerPhone;

  function callCustomer() {
    if (delivery.customerPhone) Linking.openURL(`tel:${delivery.customerPhone}`).catch(() => {});
  }

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (e) {
      setError(errorMessage(e));
      // 409 = the order isn't in the state this phone thought: re-read it so the screen matches the server.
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

  function onPrimaryAction() {
    if (stage.step === 'to_restaurant') return run(recordRestaurantArrival);
    if (stage.step === 'at_restaurant') return run(() => markPickedUp(delivery.id));
    if (stage.step === 'to_customer') return; // no button on this step: arrival is automatic
    // Delivery always goes through the sheet: it collects the customer's code (and the COD cash confirmation).
    return setDeliverOpen(true);
  }

  return (
    <View style={styles.flex}>
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View style={styles.header}>
          <Pressable onPress={closeAssignmentView} style={styles.backBtn}>
            <BackIcon />
          </Pressable>
          <Text style={styles.headerTitle}>Order #{delivery.id}</Text>
        </View>
        <ScrollView style={styles.flex} contentContainerStyle={styles.content} refreshControl={pullRefresh}>
          <TrackingBanner />
          <View style={styles.stageChip}>
            <Text style={styles.stageChipText}>{stage.stageLabel}</Text>
          </View>
          {(stage.step === 'to_restaurant' || stage.step === 'at_restaurant') && (
            <View style={styles.orderCard}>
              <Text style={styles.orderCardLabel}>Order number</Text>
              <Text style={styles.orderCardNumber}>#{delivery.id}</Text>
              <Text style={styles.orderCardNote}>Check this number with the kitchen before you take the food.</Text>
            </View>
          )}
          {delivery.isClubbed && <Text style={styles.club}>Clubbed pickup — {delivery.categoriesLabel}, one kitchen</Text>}

          <View style={styles.locationCard}>
            <Text style={styles.locationLabel}>{stage.locationLabel}</Text>
            {stage.locationName && <Text style={styles.locationName}>{stage.locationName}</Text>}
            <Text style={styles.locationAddress}>
              {stage.locationAddress ?? (stage.locationLabel === 'Pick up from' ? "Kitchen address isn't available yet — check with support if you can't find it." : '')}
            </Text>
            {customerStep && !!delivery.deliveryBuilding && (
              <Text style={styles.locationExtra}>
                <Text style={styles.locationExtraLabel}>Flat / building / floor: </Text>
                {delivery.deliveryBuilding}
              </Text>
            )}
            {customerStep && !!delivery.deliveryLandmark && (
              <Text style={styles.locationExtra}>
                <Text style={styles.locationExtraLabel}>Landmark: </Text>
                {delivery.deliveryLandmark}
              </Text>
            )}
          </View>

          {customerStep && !!delivery.deliveryInstructions && (
            <View style={styles.instructions}>
              <Text style={styles.instructionsLabel}>Delivery instructions</Text>
              <Text style={styles.instructionsText}>{delivery.deliveryInstructions}</Text>
            </View>
          )}

          {canCallCustomer && (
            <Pressable onPress={callCustomer} style={styles.phoneRow} accessibilityRole="link">
              <Text style={styles.phoneLabel}>Customer phone</Text>
              <Text style={styles.phoneValue}>{delivery.customerPhone}</Text>
            </Pressable>
          )}

          {trip != null && (
            <View style={styles.tripRow}>
              <Text style={styles.tripLabel}>Restaurant to customer</Text>
              <Text style={styles.tripValue}>
                {formatTripDistance(trip)}
                {delivery.routeDurationMin != null && !trip.approx ? ` · ${Math.round(delivery.routeDurationMin)} min` : ''}
              </Text>
              <Text style={styles.tripNote}>{trip.approx ? 'Approximate straight-line distance' : 'Distance by road'}</Text>
            </View>
          )}

          {earning != null && (
            <View style={styles.earningCard}>
              <View style={styles.flex}>
                <Text style={styles.earningLabel}>You'll earn (estimated)</Text>
                <Text style={styles.earningNote}>The final amount is confirmed when you deliver.</Text>
              </View>
              <Text style={styles.earningValue}>{formatMoney(earning)}</Text>
            </View>
          )}

          <Text style={styles.sectionLabel}>Items</Text>
          {delivery.items.map((it) => (
            <View key={it.itemId} style={styles.itemRow}>
              <Text style={styles.itemName}>{it.name}</Text>
              <Text style={styles.itemQty}>× {it.quantity}</Text>
            </View>
          ))}
          <View style={styles.paymentRow}>
            <Text style={styles.paymentLabel}>Payment</Text>
            <Text style={styles.paymentValue}>
              {paymentLabel(delivery.paymentMethod)} · {formatMoney(delivery.grandTotal)}
            </Text>
          </View>

          {!!error && <Text style={styles.error}>{error}</Text>}
        </ScrollView>
        <View style={styles.footer}>
          <View style={styles.footerRow}>
            <Button
              label="Navigate"
              variant="outline"
              color={colors.primaryMid}
              height={48}
              disabled={stage.lat == null && !stage.locationAddress}
              onPress={() => openMapsDirections({ lat: stage.lat, lng: stage.lng, address: stage.locationAddress, label: stage.locationLabel })}
              style={canCallCustomer ? styles.flex : undefined}
            />
            {canCallCustomer && (
              <Button label="Call customer" variant="outline" color={colors.veg} height={48} onPress={callCustomer} style={styles.flex} />
            )}
          </View>
          {stage.step === 'to_customer' ? (
            <View style={styles.onTheWay}>
              <ActivityIndicator size="small" color={colors.primary} />
              <Text style={styles.onTheWayText}>
                On the way to the customer. This screen moves on by itself when you reach the address.
              </Text>
            </View>
          ) : (
            <Button label={stage.primaryLabel} height={50} loading={busy} onPress={onPrimaryAction} />
          )}
        </View>
      </SafeAreaView>
      {deliverOpen && (
        <DeliverySheet
          codAmount={delivery.paymentMethod === 'cod' ? delivery.grandTotal : undefined}
          onClose={() => setDeliverOpen(false)}
          onConfirm={async (code) => {
            try {
              if (delivery.status === 'picked_up') await markOnTheWay(delivery.id);
              await markDelivered(delivery.id, code, delivery.paymentMethod === 'cod' ? delivery.grandTotal : undefined);
            } catch (e) {
              if (e instanceof ApiError && e.status === 409) refresh();
              throw e;
            }
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  locationExtra: { marginTop: 6, fontFamily: fonts.body, fontSize: 13.5, lineHeight: 19, color: colors.body },
  locationExtraLabel: { fontFamily: fonts.bodyBold, color: colors.mutedLight },
  instructions: { marginTop: 10, padding: 14, borderRadius: 14, backgroundColor: colors.goldChipBg, borderWidth: 1, borderColor: '#F0DCAE' },
  instructionsLabel: { fontFamily: fonts.bodyBold, fontSize: 11, letterSpacing: 1, textTransform: 'uppercase', color: colors.goldChipText },
  instructionsText: { marginTop: 4, fontFamily: fonts.bodyBold, fontSize: 14.5, lineHeight: 21, color: colors.ink },
  phoneRow: { marginTop: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 14, borderRadius: 14, borderWidth: 1, borderColor: colors.borderAlt, backgroundColor: colors.surface },
  phoneLabel: { fontFamily: fonts.bodyBold, fontSize: 11, letterSpacing: 1, textTransform: 'uppercase', color: colors.mutedLight },
  phoneValue: { fontFamily: fonts.bodyExtraBold, fontSize: 15, color: colors.veg },
  orderCard: { marginTop: 10, padding: 16, borderRadius: 14, backgroundColor: colors.primary, alignItems: 'center' },
  orderCardLabel: { fontFamily: fonts.bodyBold, fontSize: 11, letterSpacing: 1.4, textTransform: 'uppercase', color: 'rgba(255,248,244,0.75)' },
  orderCardNumber: { marginTop: 2, fontFamily: fonts.heading, fontSize: 40, letterSpacing: -1, color: colors.surfaceCream },
  orderCardNote: { marginTop: 4, fontFamily: fonts.body, fontSize: 12.5, lineHeight: 18, color: 'rgba(255,248,244,0.85)', textAlign: 'center' },
  tripRow: { marginTop: 10, padding: 14, borderRadius: 14, borderWidth: 1, borderColor: colors.borderAlt, backgroundColor: colors.surface },
  tripLabel: { fontFamily: fonts.bodyBold, fontSize: 11, letterSpacing: 1, textTransform: 'uppercase', color: colors.mutedLight },
  tripValue: { marginTop: 4, fontFamily: fonts.bodyExtraBold, fontSize: 20, color: colors.ink },
  tripNote: { marginTop: 2, fontFamily: fonts.body, fontSize: 12, color: colors.bodyMuted },
  safe: { flex: 1, backgroundColor: colors.surfaceAlt },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18, paddingTop: 18, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: colors.borderAlt },
  backBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(37,28,33,0.06)', alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontFamily: fonts.heading, fontSize: 19, color: colors.ink },
  content: { padding: 20, paddingBottom: 24, gap: 4 },
  stageChip: { alignSelf: 'flex-start', paddingHorizontal: 11, paddingVertical: 5, borderRadius: 99, backgroundColor: colors.primaryTint },
  stageChipText: { fontFamily: fonts.bodyExtraBold, fontSize: 11, color: colors.primaryMid },
  club: { marginTop: 8, fontFamily: fonts.bodyBold, fontSize: 11.5, color: colors.primaryMid },
  locationCard: { marginTop: 16, padding: 15, borderRadius: 14, borderWidth: 1, borderColor: colors.borderAlt },
  locationLabel: { fontFamily: fonts.bodyBold, fontSize: 11, letterSpacing: 1, textTransform: 'uppercase', color: colors.mutedLight },
  locationName: { marginTop: 5, fontFamily: fonts.bodyExtraBold, fontSize: 15, color: colors.ink },
  locationAddress: { marginTop: 3, fontFamily: fonts.body, fontSize: 12.5, lineHeight: 18, color: colors.bodyMuted },
  earningCard: { marginTop: 12, padding: 14, borderRadius: 14, borderWidth: 1, borderColor: '#CFE6D8', backgroundColor: '#E8F3EC', flexDirection: 'row', alignItems: 'center', gap: 12 },
  earningLabel: { fontFamily: fonts.bodyExtraBold, fontSize: 13, color: '#2F7D4F' },
  earningNote: { marginTop: 2, fontFamily: fonts.body, fontSize: 11, color: '#4A6B57' },
  earningValue: { fontFamily: fonts.heading, fontSize: 22, color: '#2F7D4F' },
  sectionLabel: { marginTop: 16, fontFamily: fonts.bodyBold, fontSize: 11, letterSpacing: 1.2, textTransform: 'uppercase', color: colors.mutedLight },
  itemRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.borderLight },
  itemName: { fontFamily: fonts.body, fontSize: 13.5, color: colors.ink },
  itemQty: { fontFamily: fonts.body, fontSize: 13.5, color: colors.bodyMuted },
  paymentRow: { marginTop: 14, flexDirection: 'row', justifyContent: 'space-between' },
  paymentLabel: { fontFamily: fonts.bodyExtraBold, fontSize: 13.5, color: colors.ink },
  paymentValue: { fontFamily: fonts.bodyExtraBold, fontSize: 13.5, color: colors.ink },
  error: { marginTop: 14, fontFamily: fonts.bodyBold, fontSize: 12.5, color: '#C0524A' },
  footer: { flexDirection: 'column', gap: 10, padding: 14, paddingHorizontal: 18, borderTopWidth: 1, borderTopColor: colors.borderAlt, backgroundColor: colors.surface },
  footerRow: { flexDirection: 'row', gap: 10 },
  onTheWay: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, minHeight: 50, paddingHorizontal: 14, borderRadius: 14, backgroundColor: colors.primaryTint },
  onTheWayText: { flex: 1, fontFamily: fonts.bodyBold, fontSize: 12.5, lineHeight: 18, color: colors.primaryMid },
});
