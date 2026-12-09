import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, fonts, status } from '../theme';
import { RiderTarget } from '../types';
import { formatMoney } from '../utils/money';
import { Card } from './ui';

const plural = (n: number) => (n === 1 ? 'delivery' : 'deliveries');

function title(t: RiderTarget): string {
  return t.name?.trim() || (t.period === 'daily' ? 'Daily target' : 'Weekly target');
}

/** Progress towards each target bonus an admin has switched on. Shows nothing when there are none. */
export default function TargetsCard({ targets }: { targets: RiderTarget[] }) {
  if (targets.length === 0) return null;
  return (
    <Card style={styles.card}>
      <Text style={styles.heading}>Target bonus</Text>
      {targets.map((t, i) => {
        const done = Math.min(t.completedOrders, t.targetOrders);
        const pct = t.targetOrders > 0 ? Math.min(1, done / t.targetOrders) : 0;
        const left = Math.max(0, t.targetOrders - t.completedOrders);
        return (
          <View key={t.ruleId} style={[styles.item, i > 0 && styles.itemLine]}>
            <View style={styles.row}>
              <Text style={styles.name}>{title(t)} · {t.period === 'daily' ? 'today' : 'this week'}</Text>
              <Text style={styles.bonus}>{formatMoney(t.bonusAmount)}</Text>
            </View>
            <View style={styles.track} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: t.targetOrders, now: done }}>
              <View style={[styles.fill, { width: `${pct * 100}%` }, t.achieved && styles.fillDone]} />
            </View>
            <Text style={[styles.sub, t.achieved && styles.subDone]}>
              {t.achieved
                ? t.bonusPaid > 0
                  ? `Target reached. ${formatMoney(t.bonusPaid)} added to your wallet.`
                  : 'Target reached. Your bonus is being added to your wallet.'
                : `${t.completedOrders} of ${t.targetOrders} ${plural(t.targetOrders)} · ${left} more to earn ${formatMoney(t.bonusAmount)}`}
            </Text>
          </View>
        );
      })}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: 4 },
  heading: { fontFamily: fonts.bodyExtraBold, fontSize: 11.5, color: colors.primaryMid },
  item: { paddingTop: 6, gap: 6 },
  itemLine: { marginTop: 8, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 12 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 },
  name: { flex: 1, fontFamily: fonts.bodyBold, fontSize: 14, color: colors.ink },
  bonus: { fontFamily: fonts.heading, fontSize: 16, color: status.doneText },
  track: { height: 8, borderRadius: 4, backgroundColor: colors.primaryTint, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4, backgroundColor: colors.primaryMid },
  fillDone: { backgroundColor: status.online },
  sub: { fontFamily: fonts.body, fontSize: 12.5, color: colors.bodyMuted },
  subDone: { fontFamily: fonts.bodyBold, color: status.doneText },
});
