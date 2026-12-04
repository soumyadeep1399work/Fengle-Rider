import React, { useEffect } from 'react';
import { ScrollView, StyleSheet, Text, Vibration, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, fonts, status } from '../theme';
import { useDelivery } from '../context/DeliveryContext';
import { Delivery } from '../types';
import { formatMoney } from '../utils/money';
import { itemsSummary, shortArea } from '../utils/deliveryFormat';
import { expectedEarning } from '../utils/earnings';
import { formatTripDistance, tripDistance } from '../utils/geo';
import { startDeliveryAlarm, stopDeliveryAlarm } from '../utils/deliveryAlert';
import Button from '../components/Button';

// Full-screen "respond now" alert. It appears when a new assignment is found while the app is open (the push covers a closed
// app), and it sounds a looping siren and buzzes until the rider reacts.
// The flatboard has a "Decline" button here, but there's no rider-decline/reassign endpoint in the backend (auto-assignment
// picks exactly one rider per order), so this screen only offers a single way forward.
export default function TakeoverScreen({ delivery }: { delivery: Delivery }) {
  const { acknowledgeAssignment } = useDelivery();

  useEffect(() => {
    Vibration.vibrate([0, 700, 500], true);
    startDeliveryAlarm();
    return () => {
      Vibration.cancel();
      stopDeliveryAlarm();
    };
  }, []);

  const trip = tripDistance(delivery);
  const earning = expectedEarning(delivery);
  const cod = delivery.paymentMethod === 'cod';

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.center} showsVerticalScrollIndicator={false}>
        <Text style={styles.eyebrow}>New delivery request · Order #{delivery.id}</Text>
        <Text style={styles.title}>{delivery.restaurantName ?? `Order #${delivery.id}`}</Text>
        <Text style={styles.summary}>{itemsSummary(delivery.items)}</Text>
        {delivery.isClubbed && <Text style={styles.club}>Clubbed pickup — {delivery.categoriesLabel}</Text>}

        <View style={styles.statsRow}>
          {earning != null && (
            <View>
              <Text style={styles.statValue}>{formatMoney(earning)}</Text>
              <Text style={styles.statLabel}>you’ll earn (est.)</Text>
            </View>
          )}
          {trip != null && (
            <View>
              <Text style={styles.statValue}>{formatTripDistance(trip)}</Text>
              <Text style={styles.statLabel}>{trip.approx ? 'pickup to drop (approx.)' : 'pickup to drop, by road'}</Text>
            </View>
          )}
        </View>

        <View style={styles.route}>
          <View style={styles.stop}>
            <Text style={styles.stopLabel}>Pickup</Text>
            <Text style={styles.stopName}>{delivery.restaurantName ?? 'Kitchen'}</Text>
            {!!delivery.restaurantAddress && <Text style={styles.stopAddress} numberOfLines={3}>{delivery.restaurantAddress}</Text>}
          </View>
          <View style={styles.stop}>
            <Text style={styles.stopLabel}>Drop-off</Text>
            <Text style={styles.stopAddress} numberOfLines={2}>{delivery.deliveryArea ?? shortArea(delivery.deliveryAddress)}</Text>
            <Text style={styles.stopNote}>Full address and customer details appear after you pick up.</Text>
          </View>
        </View>

        {cod && <Text style={styles.cod}>Cash on delivery: collect {formatMoney(delivery.grandTotal)}</Text>}
      </ScrollView>
      <View style={styles.actions}>
        <Button label="Stop alarm & view assignment" variant="gold" height={54} onPress={acknowledgeAssignment} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: status.takeoverBg },
  center: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: 14, paddingHorizontal: 28, paddingVertical: 20 },
  eyebrow: { fontFamily: fonts.bodyExtraBold, fontSize: 11.5, letterSpacing: 1.6, textTransform: 'uppercase', color: colors.gold },
  title: { fontFamily: fonts.heading, fontSize: 26, letterSpacing: -0.6, color: colors.surfaceCream, textAlign: 'center' },
  summary: { fontFamily: fonts.body, fontSize: 13.5, color: 'rgba(255,248,244,0.8)', textAlign: 'center' },
  club: { fontFamily: fonts.bodyBold, fontSize: 12, color: colors.gold, textAlign: 'center' },
  statsRow: { flexDirection: 'row', gap: 26, marginTop: 4 },
  statValue: { fontFamily: fonts.bodyExtraBold, fontSize: 22, color: colors.surfaceCream, textAlign: 'center' },
  statLabel: { fontFamily: fonts.body, fontSize: 11, color: 'rgba(255,248,244,0.65)', textAlign: 'center' },
  route: { alignSelf: 'stretch', marginTop: 8, borderRadius: 14, backgroundColor: 'rgba(255,248,244,0.08)', padding: 14, gap: 12 },
  stop: { gap: 2 },
  stopLabel: { fontFamily: fonts.bodyExtraBold, fontSize: 10.5, letterSpacing: 1.3, textTransform: 'uppercase', color: colors.gold },
  stopName: { fontFamily: fonts.bodyExtraBold, fontSize: 14.5, color: colors.surfaceCream },
  stopNote: { marginTop: 4, fontFamily: fonts.body, fontSize: 11.5, color: 'rgba(255,248,244,0.6)' },
  stopAddress: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18, color: 'rgba(255,248,244,0.85)' },
  cod: { fontFamily: fonts.bodyExtraBold, fontSize: 13, color: colors.gold, textAlign: 'center' },
  actions: { paddingHorizontal: 24, paddingTop: 12, paddingBottom: 16 },
});
