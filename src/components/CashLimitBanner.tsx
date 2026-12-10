import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, fonts, status } from '../theme';
import { cashHeld, overCashLimit } from '../utils/cashLimit';
import { formatMoney } from '../utils/money';

/** The warning shown while the rider holds Fengle's limit of cash or more. Renders nothing below it. */
export default function CashLimitBanner({ balance, limit }: { balance: number | null; limit: number }) {
  if (!overCashLimit(balance, limit)) return null;
  return (
    <View style={styles.wrap} accessibilityRole="alert">
      <Text style={styles.title}>Hand over your cash</Text>
      <Text style={styles.body}>
        You are holding {formatMoney(cashHeld(balance))} of cash-on-delivery money. The limit is {formatMoney(limit)}. Please hand it over to Fengle.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 3, padding: 14, borderRadius: 14, borderWidth: 1.5, borderColor: status.alert, backgroundColor: colors.surface },
  title: { fontFamily: fonts.bodyExtraBold, fontSize: 14, color: status.alert },
  body: { fontFamily: fonts.body, fontSize: 13, lineHeight: 19, color: colors.ink },
});
