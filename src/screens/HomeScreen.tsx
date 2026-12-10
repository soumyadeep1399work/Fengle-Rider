import React, { useEffect } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, fonts, status } from '../theme';
import { useDelivery } from '../context/DeliveryContext';
import { useRiderProfile } from '../context/RiderProfileContext';
import Button from '../components/Button';
import DocumentsBanner from '../components/DocumentsBanner';
import AlertHealthBanner from '../components/AlertHealthBanner';
import TrackingBanner from '../components/TrackingBanner';
import HomeMap, { mapsAvailable } from '../components/HomeMap';
import CashLimitBanner from '../components/CashLimitBanner';
import TargetsCard from '../components/TargetsCard';
import { OfflineIcon } from '../components/Icons';
import { Card, PageHeader, StatBox } from '../components/ui';
import { itemsSummary } from '../utils/deliveryFormat';
import { formatMoney } from '../utils/money';
import { deliveryEarning, expectedEarning } from '../utils/earnings';
import { deliveredIn, periodRange } from '../utils/period';
import { bonusIn } from '../utils/bonus';
import { usePullRefresh } from '../utils/usePullRefresh';
import { useRiderPosition } from '../utils/useRiderPosition';
import { useTargets } from '../utils/useTargets';
import { useWallet } from '../utils/useWallet';

function greeting(): string {
  const h = new Date().getHours();
  return h < 12 ? 'Good Morning' : h < 17 ? 'Good Afternoon' : 'Good Evening';
}

function OnlineToggle() {
  const { online, togglingOnline, toggleOnline } = useDelivery();
  return (
    <Pressable
      onPress={togglingOnline ? undefined : toggleOnline}
      style={styles.toggle}
      accessibilityRole="switch"
      accessibilityState={{ checked: online }}
    >
      {togglingOnline ? (
        <ActivityIndicator size="small" color={colors.primary} />
      ) : (
        <Text style={[styles.toggleText, { color: online ? status.doneText : colors.bodyMuted }]}>{online ? 'Online' : 'Offline'}</Text>
      )}
      <View style={[styles.dot, { backgroundColor: online ? status.online : status.trackOff }]} />
    </Pressable>
  );
}

export default function HomeScreen({ onOpenSupport, onOpenEarnings }: { onOpenSupport: () => void; onOpenEarnings: () => void }) {
  const {
    online, togglingOnline, toggleOnline, activeDelivery, assignmentViewOpen, openAssignmentView, historyDeliveries, loadError,
    locationError, refresh: refreshDeliveries,
  } = useDelivery();
  const { profile, refresh: refreshProfile } = useRiderProfile();
  const { balance, cashLimit, ledger, load: loadWallet } = useWallet();
  const { targets, load: loadTargets } = useTargets(historyDeliveries.length);
  const pullRefresh = usePullRefresh(() => Promise.all([refreshDeliveries(), refreshProfile(), loadTargets(), loadWallet()]));
  // A finished delivery can pay a target bonus into the wallet, so read the wallet again when one completes.
  useEffect(() => {
    loadWallet();
  }, [historyDeliveries.length, loadWallet]);

  const today = deliveredIn(historyDeliveries, periodRange('day', 0));
  const todayEarnings = today.reduce((sum, d) => sum + (deliveryEarning(d)?.amount ?? 0), 0) + bonusIn(ledger, periodRange('day', 0));
  const activeEarning = activeDelivery ? expectedEarning(activeDelivery) : null;
  const firstName = profile?.name?.trim().split(/\s+/)[0] || 'Rider';
  const position = useRiderPosition(mapsAvailable);
  // The stop being headed to: the restaurant until the food is picked up, then the customer.
  const stop =
    activeDelivery == null ? null
    : activeDelivery.status === 'accepted'
      ? activeDelivery.restaurantLat != null && activeDelivery.restaurantLng != null
        ? { lat: activeDelivery.restaurantLat, lng: activeDelivery.restaurantLng, title: 'Pick up' }
        : null
      : { lat: activeDelivery.deliveryLat, lng: activeDelivery.deliveryLng, title: 'Deliver' };

  return (
    <View style={styles.flex}>
      <PageHeader title="Fengle Rider" right={<OnlineToggle />} />
      <ScrollView style={styles.flex} contentContainerStyle={styles.content} refreshControl={pullRefresh}>
        <Text style={styles.greeting}>{greeting()}, {firstName}!</Text>
        <View style={styles.stats}>
          <Pressable style={styles.flex} onPress={onOpenEarnings} accessibilityRole="button">
            <StatBox label="Today's Earnings" value={formatMoney(todayEarnings)} />
          </Pressable>
          <View style={styles.flex}>
            <StatBox label="Completed" value={String(today.length)} />
          </View>
        </View>

        {mapsAvailable && position && <HomeMap rider={position} stop={stop} />}
        <TargetsCard targets={targets} />

        <CashLimitBanner balance={balance} limit={cashLimit} />
        <DocumentsBanner documents={profile?.documents ?? null} portalUrl={profile?.documentsPortalUrl ?? null} />
        {online && <AlertHealthBanner />}
        <TrackingBanner />

        {activeDelivery && !assignmentViewOpen && (
          <Pressable onPress={openAssignmentView} accessibilityRole="button">
            <Card style={styles.activeCard}>
              <Text style={styles.activeEyebrow}>Active delivery · Order #{activeDelivery.id}</Text>
              <Text style={styles.activeTitle}>{activeDelivery.restaurantName ?? 'Restaurant'}</Text>
              <Text style={styles.activeSummary}>{itemsSummary(activeDelivery.items)}</Text>
              {activeEarning != null && <Text style={styles.activeEarn}>Trip income about {formatMoney(activeEarning)}</Text>}
              <Text style={styles.activeTap}>Tap to continue →</Text>
            </Card>
          </Pressable>
        )}

        {!online ? (
          <Card style={styles.statusCard}>
            <View style={styles.offlineIcon}>
              <OfflineIcon />
            </View>
            <Text style={styles.statusTitle}>You're offline</Text>
            <Text style={styles.statusBody}>Go online to start receiving new orders near you.</Text>
            <Button label="Go online" height={48} loading={togglingOnline} onPress={toggleOnline} style={styles.goOnline} />
            {!!locationError && <Text style={styles.error}>{locationError}</Text>}
          </Card>
        ) : (
          !activeDelivery && (
            <Card style={styles.statusCard}>
              <ActivityIndicator size="large" color={colors.primary} />
              <Text style={styles.statusTitle}>Searching for orders…</Text>
              <Text style={styles.statusBody}>You will be notified when a new order is available.</Text>
            </Card>
          )
        )}
        {!!loadError && <Text style={styles.error}>{loadError}</Text>}

        <Pressable onPress={onOpenSupport} style={styles.supportRow} accessibilityRole="button">
          <Text style={styles.supportText}>Need help? <Text style={styles.supportLink}>Support ›</Text></Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 16, paddingBottom: 32, gap: 12 },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: 7, height: 30, paddingLeft: 12, paddingRight: 7, borderRadius: 99, backgroundColor: colors.white },
  toggleText: { fontFamily: fonts.bodyExtraBold, fontSize: 12 },
  dot: { width: 16, height: 16, borderRadius: 8 },
  greeting: { fontFamily: fonts.heading, fontSize: 19, letterSpacing: -0.4, color: colors.ink },
  stats: { flexDirection: 'row', gap: 10 },
  activeCard: { gap: 3, borderColor: colors.primaryMid, borderWidth: 1.5 },
  activeEyebrow: { fontFamily: fonts.bodyExtraBold, fontSize: 11.5, color: colors.primaryMid },
  activeTitle: { fontFamily: fonts.heading, fontSize: 18, color: colors.ink },
  activeSummary: { fontFamily: fonts.body, fontSize: 13, color: colors.bodyMuted },
  activeEarn: { marginTop: 2, fontFamily: fonts.bodyExtraBold, fontSize: 13, color: status.doneText },
  activeTap: { marginTop: 6, fontFamily: fonts.bodyBold, fontSize: 12.5, color: colors.primaryMid },
  statusCard: { alignItems: 'center', gap: 8, paddingVertical: 34, paddingHorizontal: 20 },
  offlineIcon: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.primaryTint, alignItems: 'center', justifyContent: 'center' },
  statusTitle: { fontFamily: fonts.bodyExtraBold, fontSize: 16, color: colors.ink, textAlign: 'center' },
  statusBody: { fontFamily: fonts.body, fontSize: 13, lineHeight: 19, color: colors.bodyMuted, textAlign: 'center' },
  goOnline: { marginTop: 6, alignSelf: 'stretch' },
  error: { fontFamily: fonts.bodyBold, fontSize: 12.5, color: status.alert, textAlign: 'center' },
  supportRow: { alignSelf: 'center', paddingVertical: 6 },
  supportText: { fontFamily: fonts.body, fontSize: 12.5, color: colors.mutedLight },
  supportLink: { fontFamily: fonts.bodyExtraBold, color: colors.primaryMid },
});
