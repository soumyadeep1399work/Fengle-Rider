import React, { useEffect, useState } from 'react';
import { BackHandler, Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { colors, fonts, status } from '../theme';
import { useRiderProfile } from '../context/RiderProfileContext';
import { MenuRow, PageHeader } from '../components/ui';
import { BankIcon, ChartIcon, DocIcon, LogoutIcon, NavProfileIcon, ReceiptIcon } from '../components/Icons';
import { maskedNumber } from '../utils/bank';
import { usePullRefresh } from '../utils/usePullRefresh';
import { DocumentsStatus } from '../types';
import OnboardingProfileScreen from './OnboardingProfileScreen';
import BankDetailsScreen from './BankDetailsScreen';

const ACCOUNT_DELETION_URL = 'https://fengle.in/data-deletion.html';
const VEHICLE_LABEL: Record<string, string> = { bike: 'Bike', scooter: 'Scooter', bicycle: 'Cycle', car: 'Car' };
const DOCUMENT_HINT: Record<DocumentsStatus, string> = {
  complete: 'All documents approved',
  expiring: 'A document expires soon',
  pending: 'Waiting for Fengle to check',
  rejected: 'A document was rejected',
  expired: 'A document has expired',
  missing: 'Documents still needed',
};

export default function ProfileScreen({ onBack, onOpenTrips, onOpenPayouts }: { onBack: () => void; onOpenTrips: () => void; onOpenPayouts: () => void }) {
  const { profile, refresh } = useRiderProfile();
  const [view, setView] = useState<'menu' | 'edit' | 'bank'>('menu');
  const pullRefresh = usePullRefresh(refresh);

  // The phone's back button steps out of the form first, before leaving the profile.
  useEffect(() => {
    if (view === 'menu') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setView('menu');
      return true;
    });
    return () => sub.remove();
  }, [view]);

  if (view === 'edit') {
    return (
      <View style={styles.flex}>
        <StatusBar style="dark" />
        <OnboardingProfileScreen onDone={() => setView('menu')} />
      </View>
    );
  }
  if (view === 'bank') {
    return (
      <SafeAreaView style={styles.flex} edges={['top', 'bottom']}>
        <StatusBar style="dark" />
        <BankDetailsScreen onBack={() => setView('menu')} />
      </SafeAreaView>
    );
  }

  const initial = (profile?.name || profile?.phone || '?').charAt(0).toUpperCase();
  const vehicle = profile
    ? [VEHICLE_LABEL[profile.vehicleType ?? ''] ?? profile.vehicleType, profile.vehicleNumber].filter(Boolean).join(' · ')
    : '';
  const bank = profile?.bankAccount ?? null;
  const documents = profile?.documents ?? null;
  const portal = profile?.documentsPortalUrl ?? null;

  return (
    <View style={styles.flex}>
      <PageHeader title="Rider Profile" onBack={onBack} />
      <ScrollView style={styles.flex} contentContainerStyle={styles.content} refreshControl={pullRefresh}>
        <View style={styles.top}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initial}</Text>
          </View>
          <Text style={styles.name}>{profile?.name || 'Rider'}</Text>
          {!!profile && <Text style={styles.id}>Rider ID: {profile.id}</Text>}
          {!!profile && <Text style={styles.sub}>+91 {profile.phone.replace(/^\+?91(?=\d{10}$)/, '')}</Text>}
          {!!vehicle && <Text style={styles.sub}>{vehicle}</Text>}
        </View>

        <MenuRow icon={<NavProfileIcon color={colors.primary} />} label="Personal Information" onPress={() => setView('edit')} />
        <MenuRow
          icon={<BankIcon color={colors.primary} />}
          label="Bank Account Details"
          hint={bank ? maskedNumber(bank.accountNumberLast4) : 'Add to get paid'}
          hintColor={bank ? undefined : colors.gold}
          onPress={() => setView('bank')}
        />
        {!!portal && (
          <MenuRow
            icon={<DocIcon color={colors.primary} />}
            label="Documents & KYC"
            hint={documents ? DOCUMENT_HINT[documents.status] : undefined}
            onPress={() => Linking.openURL(portal).catch(() => {})}
          />
        )}
        <MenuRow icon={<ChartIcon color={colors.primary} />} label="Earnings History" onPress={onOpenTrips} />
        <MenuRow icon={<ReceiptIcon color={colors.primary} />} label="Payout History" onPress={onOpenPayouts} />
        {/* Google Play requires a way to request account deletion from inside the app. */}
        <MenuRow icon={<LogoutIcon color={status.alert} />} label="Delete account" color={status.alert} onPress={() => Linking.openURL(ACCOUNT_DELETION_URL).catch(() => {})} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.surface },
  content: { padding: 16, paddingBottom: 32 },
  top: { alignItems: 'center', paddingBottom: 16 },
  avatar: { width: 72, height: 72, borderRadius: 36, backgroundColor: colors.primaryTint, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontFamily: fonts.heading, fontSize: 28, color: colors.primary },
  name: { marginTop: 10, fontFamily: fonts.bodyExtraBold, fontSize: 16, color: colors.ink },
  id: { marginTop: 2, fontFamily: fonts.bodyBold, fontSize: 12.5, color: colors.bodyMuted },
  sub: { marginTop: 2, fontFamily: fonts.body, fontSize: 12, color: colors.mutedLight },
});
