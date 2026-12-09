import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, fonts } from '../theme';
import { useDelivery } from '../context/DeliveryContext';
import TargetsCard from '../components/TargetsCard';
import { Card, HeroCard, PageHeader, Segmented, SectionTitle, StatBox } from '../components/ui';
import { formatMoney } from '../utils/money';
import { deliveryEarning } from '../utils/earnings';
import { deliveredIn, Period, periodRange } from '../utils/period';
import { bonusIn } from '../utils/bonus';
import { usePullRefresh } from '../utils/usePullRefresh';
import { useTargets } from '../utils/useTargets';
import { useWallet } from '../utils/useWallet';

const PERIODS: { key: Period; label: string }[] = [
  { key: 'day', label: 'Daily' },
  { key: 'week', label: 'Weekly' },
  { key: 'month', label: 'Monthly' },
];

export default function EarningsScreen({ onBack, onOpenTrips }: { onBack?: () => void; onOpenTrips: () => void }) {
  const { historyDeliveries, refresh } = useDelivery();
  const { ledger, load: loadWallet } = useWallet();
  const { targets, load: loadTargets } = useTargets(historyDeliveries.length);
  const pullRefresh = usePullRefresh(() => Promise.all([refresh(), loadTargets(), loadWallet()]));
  // A finished delivery can pay a target bonus into the wallet, so read the wallet again when one completes.
  useEffect(() => {
    loadWallet();
  }, [historyDeliveries.length, loadWallet]);
  const [period, setPeriod] = useState<Period>('day');
  const [offset, setOffset] = useState(0);

  const range = periodRange(period, offset);
  const delivered = deliveredIn(historyDeliveries, range);
  const bonus = bonusIn(ledger, range);
  const total = delivered.reduce((sum, d) => sum + (deliveryEarning(d)?.amount ?? 0), 0) + bonus;
  const incentive = delivered.reduce((sum, d) => sum + (d.riderPayoutBreakdown?.incentive ?? 0), 0);
  // Each delivery's pay is fixed by the server at delivery; only very old orders are worked out on the phone.
  const estimated = delivered.some((d) => deliveryEarning(d)?.estimated);

  return (
    <View style={styles.flex}>
      <PageHeader title="My Earnings" onBack={onBack} />
      <ScrollView style={styles.flex} contentContainerStyle={styles.content} refreshControl={pullRefresh}>
        <Segmented
          options={PERIODS}
          value={period}
          onChange={(p) => {
            setPeriod(p);
            setOffset(0);
          }}
        />
        <View style={styles.nav}>
          <Pressable onPress={() => setOffset((o) => o + 1)} hitSlop={14} accessibilityRole="button" accessibilityLabel="Earlier">
            <Text style={styles.arrow}>‹</Text>
          </Pressable>
          <Text style={styles.navLabel}>{range.label}</Text>
          <Pressable onPress={() => setOffset((o) => Math.max(0, o - 1))} hitSlop={14} disabled={offset === 0} accessibilityRole="button" accessibilityLabel="Later">
            <Text style={[styles.arrow, offset === 0 && styles.arrowOff]}>›</Text>
          </Pressable>
        </View>

        <HeroCard label="Total Earnings" value={formatMoney(total)} sub={estimated ? 'Includes some estimated amounts' : undefined} />
        <View style={styles.stats}>
          <StatBox label="Deliveries" value={String(delivered.length)} />
          <StatBox label="Incentive" value={formatMoney(incentive)} />
          <StatBox label="Target bonus" value={formatMoney(bonus)} />
        </View>
        {offset === 0 && <View style={styles.targets}><TargetsCard targets={targets} /></View>}

        <SectionTitle>Earnings Breakdown</SectionTitle>
        {delivered.length === 0 ? (
          <Text style={styles.empty}>No deliveries in this period.</Text>
        ) : (
          <Card style={styles.list}>
            {delivered.map((d, i) => {
              const earning = deliveryEarning(d);
              return (
                <View key={d.id} style={[styles.row, i > 0 && styles.rowLine]}>
                  <Text style={styles.rowTitle}>Order #{d.id}</Text>
                  <Text style={styles.rowAmount}>{earning ? `${earning.estimated ? '~' : ''}${formatMoney(earning.amount)}` : '—'}</Text>
                </View>
              );
            })}
          </Card>
        )}

        <Pressable onPress={onOpenTrips} style={styles.report} accessibilityRole="button">
          <Text style={styles.reportText}>View Detailed Report</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 16, paddingBottom: 32 },
  nav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 12, paddingHorizontal: 6 },
  arrow: { fontSize: 26, lineHeight: 28, color: colors.primary },
  arrowOff: { color: colors.faint },
  navLabel: { fontFamily: fonts.bodyBold, fontSize: 13.5, color: colors.ink },
  stats: { flexDirection: 'row', gap: 10, marginTop: 10 },
  targets: { marginTop: 12 },
  list: { paddingVertical: 4 },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 11 },
  rowLine: { borderTopWidth: 1, borderTopColor: colors.line },
  rowTitle: { fontFamily: fonts.body, fontSize: 13.5, color: colors.body },
  rowAmount: { fontFamily: fonts.bodyExtraBold, fontSize: 13.5, color: colors.ink },
  empty: { fontFamily: fonts.body, fontSize: 13, color: colors.bodyMuted },
  report: { marginTop: 16, alignSelf: 'center', paddingVertical: 8 },
  reportText: { fontFamily: fonts.bodyExtraBold, fontSize: 13.5, color: colors.primaryMid },
});
