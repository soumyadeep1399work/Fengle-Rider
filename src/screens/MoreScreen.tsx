import React from 'react';
import { Alert, Linking, ScrollView, StyleSheet, View } from 'react-native';
import { colors, status } from '../theme';
import { useAuth } from '../context/AuthContext';
import { MenuRow, PageHeader } from '../components/ui';
import {
  ChartIcon, DocIcon, HelpIcon, LogoutIcon, NavProfileIcon, NavEarningsIcon, ReceiptIcon, ShieldIcon, WalletIcon,
} from '../components/Icons';

const TERMS_URL = 'https://fengle.in/terms.html';
const PRIVACY_URL = 'https://fengle.in/privacy-policy.html';

export type MorePage = 'profile' | 'wallet' | 'earnings' | 'trips' | 'payouts' | 'support';

export default function MoreScreen({ onOpen }: { onOpen: (page: MorePage) => void }) {
  const { logout } = useAuth();
  const open = (url: string) => Linking.openURL(url).catch(() => {});
  const confirmLogout = () =>
    Alert.alert('Log out?', undefined, [{ text: 'Cancel', style: 'cancel' }, { text: 'Log out', style: 'destructive', onPress: logout }]);

  return (
    <View style={styles.flex}>
      <PageHeader title="More" />
      <ScrollView style={styles.flex} contentContainerStyle={styles.content}>
        <MenuRow icon={<NavProfileIcon color={colors.primary} />} label="Rider Profile" onPress={() => onOpen('profile')} />
        <MenuRow icon={<WalletIcon color={colors.primary} />} label="Wallet" onPress={() => onOpen('wallet')} />
        <MenuRow icon={<NavEarningsIcon color={colors.primary} />} label="My Earnings" onPress={() => onOpen('earnings')} />
        <MenuRow icon={<ChartIcon color={colors.primary} />} label="Trip Income" onPress={() => onOpen('trips')} />
        <MenuRow icon={<ReceiptIcon color={colors.primary} />} label="Payouts" onPress={() => onOpen('payouts')} />
        <MenuRow icon={<HelpIcon color={colors.primary} />} label="Support & Complaints" onPress={() => onOpen('support')} />
        <MenuRow icon={<DocIcon color={colors.primary} />} label="Terms & Conditions" onPress={() => open(TERMS_URL)} />
        <MenuRow icon={<ShieldIcon color={colors.primary} />} label="Privacy Policy" onPress={() => open(PRIVACY_URL)} />
        <MenuRow icon={<LogoutIcon color={status.alert} />} label="Logout" color={status.alert} onPress={confirmLogout} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 16, paddingBottom: 32 },
});
