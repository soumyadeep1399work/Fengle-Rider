import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts, status } from '../theme';
import { MoreIcon, NavEarningsIcon, NavHomeIcon, WalletIcon } from './Icons';

export type Tab = 'home' | 'earnings' | 'wallet' | 'more';

const TABS: { key: Tab; label: string; Icon: typeof NavHomeIcon }[] = [
  { key: 'home', label: 'Home', Icon: NavHomeIcon },
  { key: 'earnings', label: 'Earnings', Icon: NavEarningsIcon },
  { key: 'wallet', label: 'Wallet', Icon: WalletIcon },
  { key: 'more', label: 'More', Icon: MoreIcon },
];

interface Props {
  tab: Tab;
  onChange: (tab: Tab) => void;
  /** Dot on Home while an active delivery is collapsed to a card (see DeliveryContext). */
  homeAlert: boolean;
}

export default function BottomNav({ tab, onChange, homeAlert }: Props) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.bar, { height: 66 + insets.bottom, paddingBottom: insets.bottom }]}>
      {TABS.map(({ key, label, Icon }) => {
        const on = key === tab;
        const tint = on ? colors.primary : colors.mutedLight;
        return (
          <Pressable key={key} onPress={() => onChange(key)} style={styles.item} accessibilityRole="button" accessibilityState={{ selected: on }}>
            <Icon size={22} color={tint} strokeWidth={on ? 2.4 : 2} />
            <Text style={[styles.label, { color: tint }]}>{label}</Text>
            {key === 'home' && homeAlert && !on && <View style={styles.alertDot} />}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', backgroundColor: colors.white, borderTopWidth: 1, borderTopColor: colors.line },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 4 },
  label: { fontFamily: fonts.bodyBold, fontSize: 11 },
  alertDot: { position: 'absolute', top: 10, right: 24, width: 8, height: 8, borderRadius: 4, backgroundColor: status.alert },
});
