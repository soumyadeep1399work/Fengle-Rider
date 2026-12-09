import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts, status } from '../theme';
import Button from '../components/Button';
import { CheckIcon } from '../components/Icons';
import { Card, PageHeader, Stepper } from '../components/ui';
import { Delivery } from '../types';
import { formatMoney } from '../utils/money';
import { formatTripDistance, tripDistance } from '../utils/geo';

function Row({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={[styles.rowValue, color ? { color } : null]}>{value}</Text>
    </View>
  );
}

/** Shown right after a delivery is confirmed, with what the server froze as this delivery's pay. */
export default function DeliveryCompletedScreen({ delivery, onViewIncome, onHome }: {
  delivery: Delivery; onViewIncome: () => void; onHome: () => void;
}) {
  const insets = useSafeAreaInsets();
  const trip = tripDistance(delivery);
  const cod = delivery.paymentMethod === 'cod';

  return (
    <View style={styles.screen}>
      <PageHeader title={`Order #${delivery.id}`} onBack={onHome} />
      <ScrollView style={styles.flex} contentContainerStyle={styles.content}>
        <Stepper current={2} />
        <View style={styles.tick}>
          <CheckIcon size={46} color={colors.white} strokeWidth={3} />
        </View>
        <Text style={styles.title}>Delivery Completed</Text>
        <Text style={styles.sub}>Order #{delivery.id}</Text>

        <Card style={styles.card}>
          <Row label="Trip Income" value={delivery.riderPayout != null ? formatMoney(delivery.riderPayout) : '—'} color={status.doneText} />
          <Row label="Payment" value={cod ? `${formatMoney(delivery.grandTotal)} cash collected` : 'Paid online'} />
          {trip != null && <Row label={trip.approx ? 'Distance (approx.)' : 'Distance'} value={formatTripDistance(trip)} />}
        </Card>
      </ScrollView>
      <View style={[styles.footer, { paddingBottom: 14 + insets.bottom }]}>
        <Button label="View Trip Income" variant="outline" color={colors.primaryMid} height={48} onPress={onViewIncome} />
        <Button label="Back to Home" height={52} onPress={onHome} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: colors.surface },
  content: { padding: 16 },
  tick: { alignSelf: 'center', marginTop: 24, width: 92, height: 92, borderRadius: 46, backgroundColor: colors.veg, alignItems: 'center', justifyContent: 'center' },
  title: { marginTop: 18, textAlign: 'center', fontFamily: fonts.heading, fontSize: 22, color: colors.ink },
  sub: { marginTop: 4, textAlign: 'center', fontFamily: fonts.bodyBold, fontSize: 13, color: colors.bodyMuted },
  card: { marginTop: 22, paddingVertical: 4 },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 11 },
  rowLabel: { fontFamily: fonts.body, fontSize: 13.5, color: colors.bodyMuted },
  rowValue: { fontFamily: fonts.bodyExtraBold, fontSize: 13.5, color: colors.ink },
  footer: { gap: 8, paddingHorizontal: 16, paddingTop: 10 },
});
