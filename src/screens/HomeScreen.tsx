import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, fonts, status } from '../theme';
import { useDelivery } from '../context/DeliveryContext';
import { useRiderProfile } from '../context/RiderProfileContext';
import Button from '../components/Button';
import DocumentsBanner from '../components/DocumentsBanner';
import AlertHealthBanner from '../components/AlertHealthBanner';
import TrackingBanner from '../components/TrackingBanner';
import { OfflineIcon } from '../components/Icons';
import { itemsSummary } from '../utils/deliveryFormat';
import { formatMoney } from '../utils/money';
import { expectedEarning } from '../utils/earnings';
import { usePullRefresh } from '../utils/usePullRefresh';

export default function HomeScreen({ onOpenSupport }: { onOpenSupport: () => void }) {
  const {
    online, togglingOnline, toggleOnline, activeDelivery, assignmentViewOpen, openAssignmentView, loadError, locationError,
    earnedNotice, dismissEarnedNotice, refresh: refreshDeliveries,
  } = useDelivery();
  const { profile, refresh: refreshProfile } = useRiderProfile();
  const pullRefresh = usePullRefresh(() => Promise.all([refreshDeliveries(), refreshProfile()]));

  const activeEarning = activeDelivery ? expectedEarning(activeDelivery) : null;
  let body: React.ReactNode;
  if (!online) {
    body = (
      <ScrollView contentContainerStyle={styles.centerFill} refreshControl={pullRefresh}>
        <View style={styles.offlineIconWrap}>
          <OfflineIcon />
        </View>
        <Text style={styles.title}>You're offline</Text>
        <Text style={styles.subtitle}>Go online to start receiving delivery requests near you.</Text>
        <Button label="Go online" variant="gold" height={48} style={styles.goOnlineBtn} loading={togglingOnline} onPress={toggleOnline} />
        {!!locationError && <Text style={styles.error}>{locationError}</Text>}
      </ScrollView>
    );
  } else if (activeDelivery && !assignmentViewOpen) {
    body = (
      <ScrollView contentContainerStyle={styles.content} refreshControl={pullRefresh}>
        <TrackingBanner />
        <Pressable onPress={openAssignmentView} style={styles.activeCard}>
          <Text style={styles.activeCardEyebrow}>Active delivery — Order #{activeDelivery.id}</Text>
          <Text style={styles.activeCardTitle}>{activeDelivery.restaurantName ?? 'Restaurant'}</Text>
          <Text style={styles.activeCardSummary}>{itemsSummary(activeDelivery.items)}</Text>
          {activeEarning != null && <Text style={styles.activeCardEarn}>You'll earn about {formatMoney(activeEarning)}</Text>}
          <Text style={styles.activeCardTap}>Tap to continue →</Text>
        </Pressable>
      </ScrollView>
    );
  } else {
    body = (
      <ScrollView contentContainerStyle={styles.centerFill} refreshControl={pullRefresh}>
        <View style={styles.dot} />
        <Text style={styles.title}>Looking for orders near you…</Text>
        <Text style={styles.subtitle}>We'll alert you the moment a delivery comes in.</Text>
        {!!loadError && <Text style={styles.error}>{loadError}</Text>}
      </ScrollView>
    );
  }

  return (
    <View style={styles.flex}>
      {earnedNotice && (
        <Pressable onPress={dismissEarnedNotice} style={styles.earned}>
          <Text style={styles.earnedTitle}>Order #{earnedNotice.orderId} delivered</Text>
          <Text style={styles.earnedAmount}>You earned {formatMoney(earnedNotice.amount)}</Text>
          <Text style={styles.earnedDismiss}>Tap to dismiss</Text>
        </Pressable>
      )}
      <DocumentsBanner documents={profile?.documents ?? null} portalUrl={profile?.documentsPortalUrl ?? null} />
      {online && <AlertHealthBanner />}
      <Pressable onPress={onOpenSupport} style={styles.supportRow} accessibilityRole="button">
        <Text style={styles.supportText}>Need help? <Text style={styles.supportLink}>Support ›</Text></Text>
      </Pressable>
      {body}
    </View>
  );
}

const styles = StyleSheet.create({
  supportRow: { alignSelf: 'flex-end', marginHorizontal: 20, marginBottom: 6, paddingVertical: 4 },
  supportText: { fontFamily: fonts.body, fontSize: 12.5, color: colors.mutedLight },
  supportLink: { fontFamily: fonts.bodyExtraBold, color: colors.primaryMid },
  flex: { flex: 1 },
  content: { padding: 20, paddingBottom: 100 },
  centerFill: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: 12, paddingHorizontal: 30, paddingTop: 40, paddingBottom: 100 },
  offlineIconWrap: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.greyChipBg, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 14, height: 14, borderRadius: 7, backgroundColor: status.online },
  title: { fontFamily: fonts.bodyExtraBold, fontSize: 16, color: colors.ink, textAlign: 'center' },
  subtitle: { fontFamily: fonts.body, fontSize: 13, color: colors.bodyMuted, textAlign: 'center', maxWidth: 240 },
  goOnlineBtn: { marginTop: 8, paddingHorizontal: 26, alignSelf: 'center', minWidth: 160 },
  error: { marginTop: 8, fontFamily: fonts.bodyBold, fontSize: 12.5, color: status.alert, textAlign: 'center' },
  activeCard: { padding: 16, borderRadius: 16, borderWidth: 1, borderColor: colors.borderAlt, backgroundColor: colors.surface, gap: 4 },
  activeCardEyebrow: { fontFamily: fonts.bodyExtraBold, fontSize: 11, letterSpacing: 0.8, textTransform: 'uppercase', color: colors.primaryMid },
  activeCardTitle: { fontFamily: fonts.heading, fontSize: 18, color: colors.ink },
  activeCardSummary: { fontFamily: fonts.body, fontSize: 13, color: colors.bodyMuted },
  activeCardEarn: { marginTop: 2, fontFamily: fonts.bodyExtraBold, fontSize: 13, color: status.doneText },
  activeCardTap: { marginTop: 6, fontFamily: fonts.bodyBold, fontSize: 12.5, color: colors.primaryMid },
  earned: { marginHorizontal: 20, marginBottom: 12, padding: 14, borderRadius: 14, borderWidth: 1, borderColor: '#CFE6D8', backgroundColor: status.doneBg },
  earnedTitle: { fontFamily: fonts.bodyBold, fontSize: 12, color: '#4A6B57' },
  earnedAmount: { marginTop: 2, fontFamily: fonts.heading, fontSize: 20, color: status.doneText },
  earnedDismiss: { marginTop: 4, fontFamily: fonts.body, fontSize: 11, color: '#4A6B57' },
});
