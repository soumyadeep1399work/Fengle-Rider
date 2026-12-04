import React from 'react';
import { Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts } from '../theme';
import { useDelivery } from '../context/DeliveryContext';
import Button from './Button';

/**
 * Said in the app, in plain words, before location sharing is used for the first time (Google Play requires this for location
 * that keeps running when the app isn't on screen). Nothing is shared unless the rider taps Allow.
 */
export default function TrackingConsent() {
  const { consentVisible, acceptTracking, dismissConsent } = useDelivery();
  const insets = useSafeAreaInsets();

  return (
    <Modal visible={consentVisible} transparent animationType="slide" onRequestClose={dismissConsent} statusBarTranslucent>
      <View style={styles.backdrop}>
        <View style={[styles.sheet, { paddingBottom: 18 + insets.bottom }]}>
          <ScrollView bounces={false}>
            <Text style={styles.title}>Share your location during deliveries</Text>
            <Text style={styles.body}>
              While you have a delivery, Fengle Rider collects your location and sends it to Fengle, so the customer can follow you
              on a map. This continues when the app is in the background, when Google Maps is open and when the screen is locked.
            </Text>
            <Text style={styles.body}>
              A notification stays on your phone while it is sharing. It stops when the order is delivered or cancelled, or when you
              log out.
            </Text>
            <Text style={styles.tip}>
              If your phone’s battery saver stops it, set the battery use for Fengle Rider to “Unrestricted” in your phone’s settings.
            </Text>
          </ScrollView>
          <Button label="Allow location sharing" onPress={acceptTracking} height={52} fontSize={15} style={styles.allow} />
          <Button label="Not now" variant="outline" onPress={dismissConsent} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(20, 8, 40, 0.55)' },
  sheet: { maxHeight: '88%', backgroundColor: colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 22, paddingTop: 22 },
  title: { fontFamily: fonts.heading, fontSize: 21, lineHeight: 27, letterSpacing: -0.4, color: colors.ink },
  body: { marginTop: 12, fontFamily: fonts.body, fontSize: 14.5, lineHeight: 21, color: colors.body },
  tip: { marginTop: 14, padding: 12, borderRadius: 12, backgroundColor: colors.goldChipBg, fontFamily: fonts.bodyBold, fontSize: 13, lineHeight: 19, color: colors.goldChipText },
  allow: { marginTop: 18, marginBottom: 10 },
});
