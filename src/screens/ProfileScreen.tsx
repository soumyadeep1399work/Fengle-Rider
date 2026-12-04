import React, { useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, fonts } from '../theme';
import { useAuth } from '../context/AuthContext';
import { useRiderProfile } from '../context/RiderProfileContext';
import { maskedNumber } from '../utils/bank';
import OnboardingProfileScreen from './OnboardingProfileScreen';
import BankDetailsScreen from './BankDetailsScreen';
import { usePullRefresh } from '../utils/usePullRefresh';

const ACCOUNT_DELETION_URL = 'https://fengle.in/data-deletion.html';
const VEHICLE_LABEL: Record<string, string> = { bike: 'Bike', scooter: 'Scooter', bicycle: 'Cycle', car: 'Car' };

export default function ProfileScreen({ onOpenSupport }: { onOpenSupport: () => void }) {
  const { logout } = useAuth();
  const { profile, refresh: refreshProfile } = useRiderProfile();
  const [editing, setEditing] = useState(false);
  const [bankOpen, setBankOpen] = useState(false);
  const pullRefresh = usePullRefresh(refreshProfile);

  if (editing) return <OnboardingProfileScreen onDone={() => setEditing(false)} />;
  if (bankOpen) return <BankDetailsScreen onBack={() => setBankOpen(false)} />;

  const initial = (profile?.name || profile?.phone || '?').charAt(0).toUpperCase();
  const vehicleSummary = profile
    ? [VEHICLE_LABEL[profile.vehicleType ?? ''] ?? profile.vehicleType, profile.vehicleNumber].filter(Boolean).join(' · ')
    : '';

  const bank = profile?.bankAccount ?? null;
  const rows: { label: string; hint?: string; hintColor?: string; color?: string; onPress: () => void }[] = [
    { label: 'Edit profile', onPress: () => setEditing(true) },
    {
      label: 'Bank details',
      hint: bank ? maskedNumber(bank.accountNumberLast4) : 'Add to get paid',
      hintColor: bank ? undefined : colors.gold,
      onPress: () => setBankOpen(true),
    },
    { label: 'Support', hint: 'Call, WhatsApp or raise a complaint', onPress: onOpenSupport },
    // Google Play requires a way to request account deletion from inside the app.
    { label: 'Delete account', onPress: () => Linking.openURL(ACCOUNT_DELETION_URL).catch(() => {}) },
    { label: 'Log out', color: '#8E3A62', onPress: () => Alert.alert('Log out?', undefined, [{ text: 'Cancel', style: 'cancel' }, { text: 'Log out', style: 'destructive', onPress: logout }]) },
  ];

  return (
    <ScrollView contentContainerStyle={styles.content} refreshControl={pullRefresh}>
      <View style={styles.headerRow}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{initial}</Text>
        </View>
        <View>
          <Text style={styles.name}>{profile?.name || 'Rider'}</Text>
          <Text style={styles.vehicle}>{vehicleSummary || 'Vehicle not set'}</Text>
        </View>
      </View>
      {rows.map((r) => (
        <Pressable key={r.label} onPress={r.onPress} style={styles.row}>
          <Text style={[styles.rowLabel, r.color ? { color: r.color } : null]}>{r.label}</Text>
          <View style={styles.rowEnd}>
            {!!r.hint && <Text style={[styles.rowHint, r.hintColor ? { color: r.hintColor } : null]}>{r.hint}</Text>}
            <Text style={styles.chevron}>›</Text>
          </View>
        </Pressable>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, paddingBottom: 100 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingBottom: 18 },
  avatar: { width: 52, height: 52, borderRadius: 26, backgroundColor: '#F4E3EB', alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontFamily: fonts.bodyExtraBold, fontSize: 19, color: '#8E3A62' },
  name: { fontFamily: fonts.bodyExtraBold, fontSize: 15.5, color: colors.ink },
  vehicle: { marginTop: 2, fontFamily: fonts.body, fontSize: 12, color: colors.mutedLight },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 15, paddingHorizontal: 2, borderBottomWidth: 1, borderBottomColor: colors.borderLight },
  rowLabel: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.ink },
  rowEnd: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rowHint: { fontFamily: fonts.bodyBold, fontSize: 12.5, color: colors.mutedLight },
  chevron: { fontSize: 17, color: '#B9ABB1' },
});
