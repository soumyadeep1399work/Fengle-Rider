import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, fonts, status } from '../theme';
import { useDelivery } from '../context/DeliveryContext';
import { Card, HeroCard, PageHeader, SectionTitle, StatBox } from '../components/ui';
import { formatMoney } from '../utils/money';
import { deliveryEarning } from '../utils/earnings';
import { deliveredIn } from '../utils/period';
import { formatFullDate } from '../utils/time';
import { useWallet } from '../utils/useWallet';
import { usePullRefresh } from '../utils/usePullRefresh';

/**
 * Earnings that Fengle has settled into the rider's wallet. The server records settlements, not bank transfers, so nothing here
 * claims money has reached the bank.
 */
export default function PayoutsScreen({ onBack }: { onBack: () => void }) {
  const { historyDeliveries, refresh } = useDelivery();
  const { balance, ledger, error, load } = useWallet();
  const pullRefresh = usePullRefresh(() => Promise.all([load(), refresh()]));

  const bonuses = ledger.reduce((sum, e) => (e.reason === 'target_bonus' && e.entryType === 'credit' ? sum + e.amount : sum), 0);
  const earned = deliveredIn(historyDeliveries).reduce((sum, d) => sum + (deliveryEarning(d)?.amount ?? 0), 0) + bonuses;
  const settlements = ledger.filter((e) => e.reason === 'settlement_payout' || e.reason === 'settlement_deduction');
  // Target bonuses go straight into the wallet (no settlement row), so they count here too.
  const settled = settlements.reduce((sum, e) => sum + (e.entryType === 'credit' ? e.amount : -e.amount), 0) + bonuses;

  return (
    <View style={styles.flex}>
      <PageHeader title="Payouts" onBack={onBack} />
      <ScrollView style={styles.flex} contentContainerStyle={styles.content} refreshControl={pullRefresh}>
        <HeroCard label="Total Earnings" value={formatMoney(earned)} sub="All your deliveries and target bonuses" />
        <View style={styles.stats}>
          <StatBox label="Added to wallet" value={formatMoney(settled)} />
          <StatBox label="Wallet balance owed to you" value={balance == null ? '—' : formatMoney(Math.max(0, balance))} color={status.doneText} />
        </View>
        <Text style={styles.note}>
          Fengle adds your earnings to your wallet when it settles your account. Cash you collected on COD orders is taken from the same
          balance. Bank transfers aren’t listed in the app yet.
        </Text>

        <SectionTitle>Settlement History</SectionTitle>
        {!!error && <Text style={styles.error}>{error}</Text>}
        {settlements.length === 0 ? (
          <Text style={styles.empty}>No settlements yet.</Text>
        ) : (
          settlements.map((e) => (
            <Card key={e.id} style={styles.item}>
              <View style={styles.row}>
                <View style={styles.flex}>
                  <Text style={styles.title}>Settlement #{e.id}</Text>
                  <Text style={styles.sub}>{formatFullDate(e.createdAt)}</Text>
                </View>
                <Text style={[styles.amount, e.entryType === 'debit' && { color: status.alert }]}>
                  {e.entryType === 'debit' ? '−' : ''}{formatMoney(e.amount)}
                </Text>
              </View>
              {!!e.notes && <Text style={styles.sub}>{e.notes}</Text>}
            </Card>
          ))
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 16, paddingBottom: 32 },
  stats: { flexDirection: 'row', gap: 10, marginTop: 10 },
  note: { marginTop: 10, fontFamily: fonts.body, fontSize: 12, lineHeight: 17, color: colors.bodyMuted },
  item: { marginBottom: 8, gap: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { fontFamily: fonts.bodyExtraBold, fontSize: 13.5, color: colors.ink },
  sub: { marginTop: 2, fontFamily: fonts.body, fontSize: 11.5, color: colors.mutedLight },
  amount: { fontFamily: fonts.bodyExtraBold, fontSize: 14, color: colors.ink },
  empty: { fontFamily: fonts.body, fontSize: 13, color: colors.bodyMuted },
  error: { marginBottom: 8, fontFamily: fonts.bodyBold, fontSize: 12.5, color: status.alert },
});
