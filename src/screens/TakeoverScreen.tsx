import React, { useEffect } from 'react';
import { ScrollView, StyleSheet, Text, Vibration, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, fonts, gradient, status } from '../theme';
import { useDelivery } from '../context/DeliveryContext';
import { Delivery } from '../types';
import { formatMoney } from '../utils/money';
import { itemsSummary, shortArea } from '../utils/deliveryFormat';
import { expectedEarning } from '../utils/earnings';
import { formatTripDistance, tripDistance } from '../utils/geo';
import { startDeliveryAlarm, stopDeliveryAlarm } from '../utils/deliveryAlert';
import Button from '../components/Button';
import { BellIcon, PinIcon, ShopIcon } from '../components/Icons';
import { Card, DetailRow, StatBox } from '../components/ui';

// Full-screen "respond now" alert. It appears when a new assignment is found while the app is open (the push covers a closed
// app), and it sounds a looping siren and buzzes until the rider reacts.
// The design shows Accept / Reject with a countdown, but there's no rider-decline/reassign endpoint in the backend
// (auto-assignment picks exactly one rider per order), so this screen only offers a single way forward.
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
    <LinearGradient colors={gradient.splash} style={styles.flex}>
      <SafeAreaView style={styles.flex} edges={['top', 'bottom']}>
        <ScrollView contentContainerStyle={styles.center} showsVerticalScrollIndicator={false}>
          <View style={styles.bell}>
            <BellIcon size={40} color={colors.gold} />
          </View>
          <Text style={styles.title}>New Delivery Request!</Text>

          <Card style={styles.card}>
            <Text style={styles.orderId}>Order #{delivery.id}</Text>
            <DetailRow icon={<ShopIcon color={colors.primary} />} label="Pick up">
              <Text style={styles.name}>{delivery.restaurantName ?? 'Kitchen'}</Text>
              {!!delivery.restaurantAddress && <Text style={styles.sub} numberOfLines={3}>{delivery.restaurantAddress}</Text>}
            </DetailRow>
            <DetailRow icon={<PinIcon size={20} color={status.alert} />} label="Deliver to">
              <Text style={styles.name}>{delivery.deliveryArea ?? shortArea(delivery.deliveryAddress)}</Text>
              <Text style={styles.sub}>Full address and customer details appear after you pick up.</Text>
            </DetailRow>
            <Text style={styles.summary}>{itemsSummary(delivery.items)}</Text>
            {delivery.isClubbed && <Text style={styles.club}>Clubbed pickup — {delivery.categoriesLabel}</Text>}
            <View style={styles.stats}>
              {trip != null && <StatBox label={trip.approx ? 'Distance (approx.)' : 'Distance by road'} value={formatTripDistance(trip)} />}
              {earning != null && <StatBox label="Trip Income (est.)" value={formatMoney(earning)} color={status.doneText} />}
            </View>
            {cod && <Text style={styles.cod}>Cash on delivery: collect {formatMoney(delivery.grandTotal)}</Text>}
          </Card>
        </ScrollView>
        <View style={styles.actions}>
          <Button label="Stop alarm & view order" variant="gold" height={54} onPress={acknowledgeAssignment} />
        </View>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: 14, paddingHorizontal: 20, paddingVertical: 20 },
  bell: { width: 76, height: 76, borderRadius: 38, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: fonts.heading, fontSize: 23, letterSpacing: -0.5, color: colors.white, textAlign: 'center' },
  card: { alignSelf: 'stretch', borderWidth: 0 },
  orderId: { fontFamily: fonts.heading, fontSize: 18, color: colors.ink, textAlign: 'center' },
  name: { fontFamily: fonts.bodyExtraBold, fontSize: 14.5, color: colors.ink },
  sub: { marginTop: 2, fontFamily: fonts.body, fontSize: 12.5, lineHeight: 18, color: colors.bodyMuted },
  summary: { marginTop: 10, fontFamily: fonts.body, fontSize: 12.5, color: colors.bodyMuted, textAlign: 'center' },
  club: { marginTop: 4, fontFamily: fonts.bodyBold, fontSize: 12, color: colors.primaryMid, textAlign: 'center' },
  stats: { flexDirection: 'row', gap: 10, marginTop: 12 },
  cod: { marginTop: 10, fontFamily: fonts.bodyExtraBold, fontSize: 13, color: colors.goldChipText, textAlign: 'center' },
  actions: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 16 },
});
