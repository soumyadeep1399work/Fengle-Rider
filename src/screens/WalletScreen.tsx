import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, fonts, status } from '../theme';
import { Card, MenuRow, PageHeader, Segmented, SectionTitle } from '../components/ui';
import CashLimitBanner from '../components/CashLimitBanner';
import DepositCard from '../components/DepositCard';
import { ReceiptIcon } from '../components/Icons';
import { cashHeld, overCashLimit } from '../utils/cashLimit';
import { formatMoney } from '../utils/money';
import { ledgerLabel } from '../utils/ledger';
import { formatDay } from '../utils/time';
import { useWallet } from '../utils/useWallet';
import { usePullRefresh } from '../utils/usePullRefresh';

type Filter = 'all' | 'credit' | 'debit';

const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'credit', label: 'Credit' },
  { key: 'debit', label: 'Debit' },
];

export default function WalletScreen({ onBack, onOpenPayouts }: { onBack?: () => void; onOpenPayouts: () => void }) {
  const { balance, cashLimit, depositsSupported, ledger, error, load } = useWallet();
  const pullRefresh = usePullRefresh(load);
  const [filter, setFilter] = useState<Filter>('all');

  const entries = ledger.filter((e) => filter === 'all' || e.entryType === filter);
  const owed = cashHeld(balance);

  return (
    <View style={styles.flex}>
      <PageHeader title="Wallet" onBack={onBack} />
      <ScrollView style={styles.flex} contentContainerStyle={styles.content} refreshControl={pullRefresh}>
        <View style={styles.balanceCard}>
          <Text style={styles.balanceLabel}>Wallet Balance</Text>
          <Text style={styles.balanceValue}>{balance == null ? '—' : formatMoney(Math.max(0, balance))}</Text>
          <Text style={styles.balanceNote}>Money Fengle owes you</Text>
        </View>

        <View style={[styles.cod, owed === 0 && styles.codClear]}>
          <Text style={[styles.codLabel, owed === 0 && styles.codClearText]}>COD cash to hand over</Text>
          <Text style={[styles.codValue, owed === 0 && styles.codClearText]}>{balance == null ? '—' : formatMoney(owed)}</Text>
        </View>
        {owed > 0 && !overCashLimit(balance, cashLimit) && <Text style={styles.codNote}>Hand this cash to Fengle. It shows here as soon as Fengle records it.</Text>}
        <View style={styles.limit}>
          <CashLimitBanner balance={balance} limit={cashLimit} />
        </View>
        {depositsSupported && <DepositCard held={owed} onPaid={load} />}

        <View style={styles.payouts}>
          <MenuRow icon={<ReceiptIcon color={colors.primary} />} label="Payouts" hint="Earnings added to your wallet" onPress={onOpenPayouts} />
        </View>

        <SectionTitle>Transaction History</SectionTitle>
        <Segmented options={FILTERS} value={filter} onChange={setFilter} />
        {!!error && <Text style={styles.error}>{error}</Text>}
        {entries.length === 0 ? (
          <Text style={styles.empty}>Nothing yet.</Text>
        ) : (
          <Card style={styles.list}>
            {entries.map((e, i) => (
              <View key={e.id} style={[styles.row, i > 0 && styles.rowLine]}>
                <View style={styles.rowText}>
                  <Text style={styles.rowTitle}>{ledgerLabel(e.reason)}</Text>
                  <Text style={styles.rowSub} numberOfLines={2}>
                    {formatDay(e.createdAt)}{e.notes ? ` · ${e.notes}` : ''}
                  </Text>
                </View>
                <Text style={[styles.rowAmount, { color: e.entryType === 'credit' ? status.doneText : status.alert }]}>
                  {e.entryType === 'credit' ? '+' : '−'}{formatMoney(e.amount)}
                </Text>
              </View>
            ))}
          </Card>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 16, paddingBottom: 32 },
  balanceCard: { alignItems: 'center', paddingVertical: 18, borderRadius: 14, backgroundColor: colors.primaryTint },
  balanceLabel: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.bodyMuted },
  balanceValue: { marginTop: 2, fontFamily: fonts.heading, fontSize: 32, color: colors.primary },
  balanceNote: { marginTop: 2, fontFamily: fonts.body, fontSize: 11.5, color: colors.bodyMuted },
  cod: { marginTop: 10, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 14, borderRadius: 12, backgroundColor: status.newBg },
  codClear: { backgroundColor: status.doneBg },
  codLabel: { fontFamily: fonts.bodyExtraBold, fontSize: 13.5, color: status.newText },
  codValue: { fontFamily: fonts.heading, fontSize: 18, color: status.newText },
  codClearText: { color: status.doneText },
  codNote: { marginTop: 6, fontFamily: fonts.body, fontSize: 12, lineHeight: 17, color: colors.bodyMuted },
  limit: { marginTop: 10 },
  payouts: { marginTop: 12 },
  list: { marginTop: 10, paddingVertical: 4 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 11 },
  rowLine: { borderTopWidth: 1, borderTopColor: colors.line },
  rowText: { flex: 1, paddingRight: 12 },
  rowTitle: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.ink },
  rowSub: { marginTop: 2, fontFamily: fonts.body, fontSize: 11, color: colors.mutedLight },
  rowAmount: { fontFamily: fonts.bodyExtraBold, fontSize: 13.5 },
  empty: { marginTop: 10, fontFamily: fonts.body, fontSize: 13, color: colors.bodyMuted },
  error: { marginTop: 10, fontFamily: fonts.bodyBold, fontSize: 12.5, color: status.alert },
});
