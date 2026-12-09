import React, { useEffect, useRef, useState } from 'react';
import { BackHandler, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import {
  Manrope_400Regular,
  Manrope_500Medium,
  Manrope_600SemiBold,
  Manrope_700Bold,
  Manrope_800ExtraBold,
} from '@expo-google-fonts/manrope';
import {
  BricolageGrotesque_700Bold,
  BricolageGrotesque_800ExtraBold,
} from '@expo-google-fonts/bricolage-grotesque';

import { AuthProvider, useAuth } from './src/context/AuthContext';
import { RiderProfileProvider, useRiderProfile } from './src/context/RiderProfileContext';
import { DeliveryProvider, useDelivery } from './src/context/DeliveryContext';
import BottomNav, { Tab } from './src/components/BottomNav';
import TrackingConsent from './src/components/TrackingConsent';
import LoginScreen from './src/screens/LoginScreen';
import OnboardingProfileScreen from './src/screens/OnboardingProfileScreen';
import AgreementScreen from './src/screens/AgreementScreen';
import ProfileLoadFailedScreen from './src/screens/ProfileLoadFailedScreen';
import VerificationPendingScreen from './src/screens/VerificationPendingScreen';
import HomeScreen from './src/screens/HomeScreen';
import EarningsScreen from './src/screens/EarningsScreen';
import WalletScreen from './src/screens/WalletScreen';
import MoreScreen, { MorePage } from './src/screens/MoreScreen';
import TripIncomeScreen from './src/screens/TripIncomeScreen';
import PayoutsScreen from './src/screens/PayoutsScreen';
import ProfileScreen from './src/screens/ProfileScreen';
import SupportScreen from './src/screens/SupportScreen';
import TakeoverScreen from './src/screens/TakeoverScreen';
import AssignmentScreen from './src/screens/AssignmentScreen';
import DeliveryCompletedScreen from './src/screens/DeliveryCompletedScreen';
import { colors } from './src/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

function Shell() {
  const [tab, setTab] = useState<Tab>('home');
  // Screens opened on top of the tabs, last one showing (e.g. More -> Rider Profile -> Trip Income).
  const [pages, setPages] = useState<MorePage[]>([]);
  const { newAssignment, activeDelivery, assignmentViewOpen, closeAssignmentView, completedDelivery, dismissCompleted } = useDelivery();

  const open = (page: MorePage) => setPages((p) => [...p, page]);
  const back = () => setPages((p) => p.slice(0, -1));
  const goTab = (next: Tab) => {
    setPages([]);
    setTab(next);
  };

  // Subscribed once, so that a screen's own back handler (added later) always gets the button first.
  const onBack = useRef<() => boolean>(() => false);
  onBack.current = () => {
    if (newAssignment) return true; // no decline — an unanswered assignment can't be dismissed
    if (completedDelivery) {
      dismissCompleted();
      goTab('home');
      return true;
    }
    if (activeDelivery && assignmentViewOpen) {
      closeAssignmentView();
      return true;
    }
    if (pages.length > 0) {
      back();
      return true;
    }
    if (tab !== 'home') {
      setTab('home');
      return true;
    }
    return false;
  };
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => onBack.current());
    return () => sub.remove();
  }, []);

  if (newAssignment) {
    return (
      <>
        <StatusBar style="light" />
        <TakeoverScreen key={newAssignment.id} delivery={newAssignment} />
      </>
    );
  }

  if (completedDelivery) {
    return (
      <>
        <StatusBar style="light" />
        <DeliveryCompletedScreen
          delivery={completedDelivery}
          onViewIncome={() => {
            dismissCompleted();
            setTab('home');
            setPages(['trips']);
          }}
          onHome={() => {
            dismissCompleted();
            goTab('home');
          }}
        />
      </>
    );
  }

  if (activeDelivery && assignmentViewOpen) {
    return (
      <>
        <StatusBar style="light" />
        <AssignmentScreen key={activeDelivery.id} delivery={activeDelivery} />
      </>
    );
  }

  const page = pages[pages.length - 1];
  if (page) {
    return (
      <View style={styles.page}>
        <StatusBar style="light" />
        {page === 'profile' && <ProfileScreen onBack={back} onOpenTrips={() => open('trips')} onOpenPayouts={() => open('payouts')} />}
        {page === 'wallet' && <WalletScreen onBack={back} onOpenPayouts={() => open('payouts')} />}
        {page === 'earnings' && <EarningsScreen onBack={back} onOpenTrips={() => open('trips')} />}
        {page === 'trips' && <TripIncomeScreen onBack={back} />}
        {page === 'payouts' && <PayoutsScreen onBack={back} />}
        {page === 'support' && <SupportScreen onExit={back} />}
      </View>
    );
  }

  return (
    <View style={styles.page}>
      <StatusBar style="light" />
      <View style={styles.flex}>
        {tab === 'home' && <HomeScreen onOpenSupport={() => open('support')} onOpenEarnings={() => setTab('earnings')} />}
        {tab === 'earnings' && <EarningsScreen onOpenTrips={() => open('trips')} />}
        {tab === 'wallet' && <WalletScreen onOpenPayouts={() => open('payouts')} />}
        {tab === 'more' && <MoreScreen onOpen={open} />}
      </View>
      <BottomNav tab={tab} onChange={goTab} homeAlert={!!activeDelivery && !assignmentViewOpen} />
    </View>
  );
}

function ProfileGate() {
  const { loading, profile, loadError, needsOnboarding, needsAgreement, needsReview, refresh } = useRiderProfile();
  if (loading) return null;
  // Signed in but the profile couldn't be read: it decides every gate below, so ask for a retry rather than guess.
  if (!profile) {
    return (
      <View style={styles.root}>
        <StatusBar style="dark" />
        <ProfileLoadFailedScreen message={loadError} onRetry={refresh} />
      </View>
    );
  }
  if (needsOnboarding) {
    return (
      <View style={styles.root}>
        <StatusBar style="dark" />
        <OnboardingProfileScreen />
      </View>
    );
  }
  // Checked after onboarding, before deliveries — has no effect until the
  // backend ships `agreementRequired` (see RiderProfileContext).
  if (needsAgreement) {
    return (
      <View style={styles.root}>
        <StatusBar style="light" />
        <AgreementScreen deniedReason={profile?.verificationStatus === 'denied' ? profile.verificationDeniedReason : null} onAccepted={refresh} />
      </View>
    );
  }
  // Selfie submitted, waiting for an admin to approve it — nothing else works until then.
  if (needsReview) {
    return (
      <View style={styles.root}>
        <StatusBar style="dark" />
        <VerificationPendingScreen onCheck={refresh} />
      </View>
    );
  }
  return (
    <DeliveryProvider>
      <Shell />
      <TrackingConsent />
    </DeliveryProvider>
  );
}

function Main() {
  const [fontsLoaded, fontError] = useFonts({
    Manrope_400Regular,
    Manrope_500Medium,
    Manrope_600SemiBold,
    Manrope_700Bold,
    Manrope_800ExtraBold,
    BricolageGrotesque_700Bold,
    BricolageGrotesque_800ExtraBold,
  });
  const { isLoading: authLoading, isLoggedIn } = useAuth();
  const ready = (fontsLoaded || fontError) && !authLoading;

  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);

  if (!ready) return null;

  if (!isLoggedIn) {
    return (
      <View style={styles.root}>
        <StatusBar style="light" />
        <LoginScreen />
      </View>
    );
  }

  // Profile (and deliveries/polling within it) only exist while signed in;
  // remounting on login/logout gives every session a clean slate.
  return (
    <View style={styles.root}>
      <RiderProfileProvider>
        <ProfileGate />
      </RiderProfileProvider>
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <Main />
      </AuthProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  root: { flex: 1, backgroundColor: colors.surface },
  page: { flex: 1, backgroundColor: colors.page },
});
