import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, fonts, status } from '../theme';
import { useDelivery } from '../context/DeliveryContext';
import { CheckIcon } from '../components/Icons';
import { Card, PageHeader, Segmented } from '../components/ui';
import { Delivery } from '../types';
import { formatMoney } from '../utils/money';
import { deliveryEarning } from '../utils/earnings';
import { periodRange } from '../utils/period';
import { formatClock, formatDay } from '../utils/time';
import { usePullRefresh } from '../utils/usePullRefresh';

type Filter = 'week' | 'month' | 'all';

const FILTERS: { key: Filter; label: string }[] = [
  { key: 'week', label: 'This week' },
  { key: 'month', label: 'This month' },
  { key: 'all', label: 'All' },
];

const finishedAt = (d: Delivery) => d.deliveredAt ?? d.createdAt;

/** How the server worked a payout out, when it sent the breakdown. */
function breakdownText(d: Delivery): string {
  const b = d.riderPayoutBreakdown;
  if (!b) return '';
  return [
    b.distanceKm != null ? `${b.distanceKm.toFixed(1)} km` : null,
    b.minApplied ? `minimum ${formatMoney(b.minPayout)} applied` : null,
    b.incentive > 0 ? `includes ${formatMoney(b.incentive)} incentive` : null,
  ]
    .filter(Boolean)
    .join(' · ');
}

/** What each trip paid. Cancelled orders are listed too (without an amount) so the history is complete. */
export default function TripIncomeScreen({ onBack }: { onBack: () => void }) {
  const { historyDeliveries, refresh } = useDelivery();
  const pullRefresh = usePullRefresh(refresh);
  const [filter, setFilter] = useState<Filter>('week');
  const [openId, setOpenId] = useState<number | null>(null);

  const range = filter === 'all' ? null : periodRange(filter, 0);
  const trips = historyDeliveries
    .filter((d) => {
      const t = Date.parse(finishedAt(d));
      return !range || (t >= range.from && t < range.to);
    })
    .sort((a, b) => Date.parse(finishedAt(b)) - Date.parse(finishedAt(a)));
  const total = trips.reduce((sum, d) => sum + (d.status === 'delivered' ? deliveryEarning(d)?.amount ?? 0 : 0), 0);

  return (
    <View style={styles.flex}>
      <PageHeader title="Trip Income" onBack={onBack} />
      <ScrollView style={styles.flex} contentContainerStyle={styles.content} refreshControl={pullRefresh}>
        <Segmented options={FILTERS} value={filter} onChange={setFilter} />
        {trips.length === 0 && <Text style={styles.empty}>No deliveries in this period.</Text>}
        {trips.map((d) => {
          const delivered = d.status === 'delivered';
          const earning = delivered ? deliveryEarning(d) : null;
          const open = openId === d.id;
          return (
            <Pressable key={d.id} onPress={() => setOpenId(open ? null : d.id)} accessibilityRole="button">
              <Card style={styles.trip}>
                <View style={styles.row}>
                  <View style={[styles.mark, !delivered && styles.markOff]}>
                    {delivered ? <CheckIcon size={12} color={colors.white} strokeWidth={3.4} /> : <Text style={styles.cross}>✕</Text>}
                  </View>
                  <View style={styles.flex}>
                    <Text style={styles.id}>Order #{d.id}</Text>
                    <Text style={styles.when}>
                      {formatDay(finishedAt(d))}, {formatClock(finishedAt(d))}
                      {delivered ? '' : ' · Cancelled'}
                    </Text>
                  </View>
                  <Text style={[styles.amount, !delivered && styles.amountOff]}>
                    {earning ? `${earning.estimated ? '~' : ''}${formatMoney(earning.amount)}` : '—'}
                  </Text>
                  <Text style={styles.chevron}>{open ? '⌃' : '›'}</Text>
                </View>
                {open && (
                  <View style={styles.more}>
                    {!!d.restaurantName && <Text style={styles.moreText}>From {d.restaurantName}</Text>}
                    {!!d.deliveryAddress && <Text style={styles.moreText}>To {d.deliveryArea ?? d.deliveryAddress}</Text>}
                    {!!breakdownText(d) && <Text style={styles.moreText}>{breakdownText(d)}</Text>}
                  </View>
                )}
              </Card>
            </Pressable>
          );
        })}
      </ScrollView>
      <View style={styles.total}>
        <Text style={styles.totalLabel}>Total Trip Income</Text>
        <Text style={styles.totalValue}>{formatMoney(total)}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 16, paddingBottom: 24, gap: 8 },
  empty: { marginTop: 8, fontFamily: fonts.body, fontSize: 13, color: colors.bodyMuted },
  trip: { padding: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  mark: { width: 20, height: 20, borderRadius: 10, backgroundColor: colors.veg, alignItems: 'center', justifyContent: 'center' },
  markOff: { backgroundColor: colors.faint },
  cross: { fontSize: 11, color: colors.white },
  id: { fontFamily: fonts.bodyExtraBold, fontSize: 13.5, color: colors.ink },
  when: { marginTop: 2, fontFamily: fonts.body, fontSize: 11.5, color: colors.mutedLight },
  amount: { fontFamily: fonts.bodyExtraBold, fontSize: 14, color: status.doneText },
  amountOff: { color: colors.mutedLight },
  chevron: { width: 14, textAlign: 'center', fontSize: 18, color: colors.faint },
  more: { marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: colors.line, gap: 3 },
  moreText: { fontFamily: fonts.body, fontSize: 12.5, lineHeight: 18, color: colors.bodyMuted },
  total: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', margin: 12, padding: 14, borderRadius: 12, backgroundColor: colors.primaryTint },
  totalLabel: { fontFamily: fonts.bodyExtraBold, fontSize: 14, color: colors.ink },
  totalValue: { fontFamily: fonts.heading, fontSize: 20, color: colors.primary },
});
