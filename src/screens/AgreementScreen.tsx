import React, { useEffect, useRef, useState } from 'react';
import { Alert, Image, NativeScrollEvent, NativeSyntheticEvent, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, fonts, status } from '../theme';
import { AGREEMENT_VERSION, submitAgreement } from '../api/agreement';
import { useAuth } from '../context/AuthContext';
import { useRiderProfile } from '../context/RiderProfileContext';
import { errorMessage } from '../utils/actions';
import { recoverPendingSelfie, takeSelfie } from '../utils/photo';
import Button from '../components/Button';
import { PageHeader } from '../components/ui';
import { ShieldIcon } from '../components/Icons';

// Remembers that the rider already read and ticked the agreement, so if Android closes the app while the camera is
// open they land back on the photo step instead of having to start over.
const CONFIRMED_KEY = `fengle.rider.agreementConfirmed.v${AGREEMENT_VERSION}`;
// How far from the bottom still counts as "read it all" (phones round sizes, and a fling can stop a few pixels short).
const END_SLACK = 40;

// TODO(client): placeholder terms — the client must supply the real legal
// text before launch (same status as the invoice issuer fields).
const AGREEMENT_TEXT = `This Rider Agreement (the "Agreement") is entered into between Fengle and the delivery rider named on this account ("Rider").

1. Scope. Rider agrees to collect and deliver orders assigned through the Fengle Rider app promptly and safely, in line with the vehicle and license details Rider maintains in the app.

2. Delivery conduct. Rider will collect orders only after confirming pickup with the restaurant, deliver them to the address shown in the app without unauthorised stops, and hand them to the customer in the condition received.

3. Cash on delivery. For COD orders, Rider must collect the exact amount shown in the app and confirm it honestly at the "Mark Delivered" step — this creates a wallet record used for settlement, so the amount confirmed must match what was actually collected.

4. Delivery confirmation. Where a delivery code is shown, Rider must confirm it with the customer in person before marking an order delivered — this protects both the customer and Rider by confirming the right person received the order.

5. Compliance. Rider confirms the vehicle and license details on file are accurate and current, and will obey all applicable traffic and road safety laws while making deliveries on Fengle's behalf.

6. Payments. Rider's earnings are settled per the rate and schedule described in the app's Earnings tab; this in-app Agreement does not itself set or guarantee a rate.

7. Acceptance. By ticking the box below and completing photo verification, the person completing this step confirms they are Rider, and that they are personally accepting this Agreement.

This in-app Agreement governs Rider's use of the Fengle Rider app.`;

type Step = 'terms' | 'selfie';

function DeniedBanner({ reason }: { reason?: string | null }) {
  if (!reason) return null;
  return (
    <View style={bannerStyles.box}>
      <Text style={bannerStyles.title}>Your photo wasn’t approved</Text>
      <Text style={bannerStyles.text}>{reason}. Please read the agreement and take a new photo.</Text>
    </View>
  );
}

const bannerStyles = StyleSheet.create({
  box: { marginTop: 12, padding: 12, borderRadius: 12, backgroundColor: '#FBE9E7' },
  title: { fontFamily: fonts.bodyExtraBold, fontSize: 13, color: status.alert },
  text: { marginTop: 3, fontFamily: fonts.body, fontSize: 12.5, lineHeight: 18, color: colors.body },
});

export default function AgreementScreen({ onAccepted, deniedReason }: { onAccepted: () => void; deniedReason?: string | null }) {
  const { logout } = useAuth();
  const { markAgreementSubmitted } = useRiderProfile();
  const [step, setStep] = useState<Step>('terms');
  const [scrolledToEnd, setScrolledToEnd] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [selfieUri, setSelfieUri] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const sizes = useRef({ view: 0, content: 0 });

  function onScroll(e: NativeSyntheticEvent<NativeScrollEvent>) {
    if (scrolledToEnd) return;
    const { contentOffset, layoutMeasurement, contentSize } = e.nativeEvent;
    if (contentOffset.y + layoutMeasurement.height >= contentSize.height - END_SLACK) setScrolledToEnd(true);
  }

  // On a tall screen or a small text size the whole agreement fits without scrolling, so no scroll event ever fires and
  // the checkbox would stay locked forever. If it all fits, it counts as read.
  function checkFits() {
    const { view, content } = sizes.current;
    if (view > 0 && content > 0 && content <= view + END_SLACK) setScrolledToEnd(true);
  }

  // After Android closed the app behind the camera: pick up where the rider left off (ticked agreement + the photo).
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [remembered, recovered] = await Promise.all([AsyncStorage.getItem(CONFIRMED_KEY), recoverPendingSelfie()]);
        if (cancelled) return;
        if (remembered === '1' || recovered) {
          setScrolledToEnd(true);
          setConfirmed(true);
          setStep('selfie');
        }
        if (recovered) setSelfieUri(recovered);
      } catch {
        // Nothing to restore: the rider just starts at the agreement.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  function continueToPhoto() {
    AsyncStorage.setItem(CONFIRMED_KEY, '1').catch(() => {});
    setStep('selfie');
  }

  function backToAgreement() {
    AsyncStorage.removeItem(CONFIRMED_KEY).catch(() => {});
    setConfirmed(false);
    setStep('terms');
  }

  async function openCamera() {
    setError('');
    try {
      const uri = await takeSelfie();
      if (uri) setSelfieUri(uri);
    } catch (e) {
      Alert.alert('Couldn’t open the camera', errorMessage(e));
    }
  }

  async function submit() {
    if (!selfieUri) return;
    setBusy(true);
    setError('');
    try {
      const result = await submitAgreement(selfieUri);
      AsyncStorage.removeItem(CONFIRMED_KEY).catch(() => {});
      // The upload worked: open the next screen from the server's answer right away, then re-read the profile in the background.
      markAgreementSubmitted(result.verificationStatus);
      onAccepted();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  if (step === 'terms') {
    return (
      <View style={styles.screen}>
        <PageHeader title="Rider Agreement" />
        <SafeAreaView style={styles.safe} edges={['bottom']}>
        <View style={styles.badge}>
          <ShieldIcon size={30} color={colors.primary} />
        </View>
        <Text style={[styles.title, styles.centered]}>Rider Agreement{'\n'}(Terms & Conditions)</Text>
        <DeniedBanner reason={deniedReason} />
        <Text style={[styles.subtitle, styles.centered]}>Please read the agreement below before you start taking deliveries.</Text>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.termsBox}
          onScroll={onScroll}
          onScrollEndDrag={onScroll}
          onMomentumScrollEnd={onScroll}
          scrollEventThrottle={16}
          onLayout={(e) => { sizes.current.view = e.nativeEvent.layout.height; checkFits(); }}
          onContentSizeChange={(_w, h) => { sizes.current.content = h; checkFits(); }}
        >
          <Text style={styles.termsText}>{AGREEMENT_TEXT}</Text>
          {!scrolledToEnd && <Text style={styles.scrollHint}>Scroll to the end to continue</Text>}
        </ScrollView>
        <Pressable
          onPress={() => scrolledToEnd && setConfirmed((c) => !c)}
          style={[styles.checkboxRow, !scrolledToEnd && styles.checkboxRowDisabled]}
        >
          <View style={[styles.checkbox, confirmed && styles.checkboxOn]}>{confirmed && <Text style={styles.checkboxTick}>✓</Text>}</View>
          <Text style={styles.checkboxLabel}>I am this account's rider. I have read and accept the Rider Agreement.</Text>
        </Pressable>
        <Button label="Continue" height={52} disabled={!confirmed} onPress={continueToPhoto} style={styles.cta} />
        <Text style={styles.logout} onPress={() => logout()}>
          Not the right account? Log out
        </Text>
        </SafeAreaView>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <PageHeader title="Verify it’s you" onBack={busy ? undefined : backToAgreement} />
      <SafeAreaView style={styles.safe} edges={['bottom']}>
      <DeniedBanner reason={deniedReason} />
      <Text style={styles.subtitle}>
        Take a live photo to confirm you personally accepted this agreement. Photos from your gallery can’t be used — the camera opens
        directly.
      </Text>
      <View style={styles.selfieArea}>
        {selfieUri ? (
          <Image source={{ uri: selfieUri }} style={styles.selfiePreview} />
        ) : (
          <Pressable onPress={openCamera} style={styles.cameraBtn}>
            <Text style={styles.cameraBtnText}>Open camera</Text>
          </Pressable>
        )}
      </View>
      {!!error && <Text style={styles.error}>{error}</Text>}
      {selfieUri && (
        <View style={styles.selfieActions}>
          <Button label="Retake" variant="outline" height={50} disabled={busy} onPress={openCamera} style={styles.flex} />
          <Button label="Confirm & submit" height={52} loading={busy} onPress={submit} style={styles.flex} />
        </View>
      )}
      <Pressable onPress={backToAgreement} disabled={busy}>
        <Text style={styles.back}>Back to agreement</Text>
      </Pressable>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: colors.surface },
  safe: { flex: 1, paddingHorizontal: 22 },
  badge: { alignSelf: 'center', marginTop: 16, width: 62, height: 62, borderRadius: 31, backgroundColor: colors.primaryTint, alignItems: 'center', justifyContent: 'center' },
  centered: { textAlign: 'center' },
  title: { marginTop: 14, fontFamily: fonts.heading, fontSize: 22, letterSpacing: -0.5, color: colors.ink },
  subtitle: { marginTop: 8, fontFamily: fonts.body, fontSize: 13, lineHeight: 19, color: colors.bodyMuted },
  scroll: { flex: 1, marginTop: 16, borderRadius: 14, borderWidth: 1, borderColor: colors.borderAlt },
  termsBox: { padding: 16 },
  termsText: { fontFamily: fonts.body, fontSize: 13, lineHeight: 20, color: colors.body },
  scrollHint: { marginTop: 16, textAlign: 'center', fontFamily: fonts.bodyBold, fontSize: 11.5, color: colors.mutedLight },
  checkboxRow: { marginTop: 14, flexDirection: 'row', alignItems: 'flex-start', gap: 10, padding: 12, borderRadius: 12, backgroundColor: colors.primaryTint },
  checkboxRowDisabled: { opacity: 0.4 },
  checkbox: { width: 22, height: 22, borderRadius: 6, borderWidth: 1.5, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  checkboxOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  checkboxTick: { color: colors.surfaceCream, fontSize: 13, fontFamily: fonts.bodyExtraBold },
  checkboxLabel: { flex: 1, fontFamily: fonts.bodyBold, fontSize: 13, lineHeight: 19, color: colors.ink },
  cta: { marginTop: 16 },
  logout: { marginTop: 14, marginBottom: 10, textAlign: 'center', fontFamily: fonts.bodyBold, fontSize: 12.5, color: colors.mutedLight },
  selfieArea: { marginTop: 24, alignItems: 'center' },
  cameraBtn: { width: '100%', height: 220, borderRadius: 16, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.border, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F0E8E2' },
  cameraBtnText: { fontFamily: fonts.bodyExtraBold, fontSize: 14, color: colors.primaryMid },
  selfiePreview: { width: '100%', height: 320, borderRadius: 16 },
  error: { marginTop: 14, fontFamily: fonts.bodyBold, fontSize: 12.5, color: status.alert, textAlign: 'center' },
  selfieActions: { marginTop: 18, flexDirection: 'row', gap: 10 },
  back: { marginTop: 18, textAlign: 'center', fontFamily: fonts.bodyBold, fontSize: 12.5, color: colors.mutedLight },
});
