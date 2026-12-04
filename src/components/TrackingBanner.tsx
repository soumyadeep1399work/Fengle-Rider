import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fonts, status } from '../theme';
import { useDelivery } from '../context/DeliveryContext';
import { TrackingState } from '../utils/tracking';

type Message = { title: string; body: string; action: string };

const MESSAGES: Partial<Record<TrackingState, Message>> = {
  'needs-consent': {
    title: 'Location sharing is off',
    body: 'The customer can’t see you on the map for this delivery.',
    action: 'Turn on',
  },
  permission: {
    title: 'Location permission is off',
    body: 'Allow location for Fengle Rider so the customer can see you on the map.',
    action: 'Allow location',
  },
  imprecise: {
    title: 'Turn on precise location',
    body: 'Only your approximate location is allowed, so the customer sees you in the wrong place.',
    action: 'Fix it',
  },
  failed: {
    title: 'Location sharing didn’t start',
    body: 'Check that location (GPS) is switched on, then try again.',
    action: 'Try again',
  },
};

const INTERRUPTED: Message = {
  title: 'Location sharing was interrupted',
  body: 'Your location stopped reaching Fengle for a while. If your signal was fine, set the battery use for Fengle Rider to “Unrestricted”.',
  action: 'Open settings',
};

/** Shown only when something is wrong with location sharing during a delivery; tapping it fixes it. */
export default function TrackingBanner() {
  const { activeDelivery, tracking, trackingInterrupted, fixTracking } = useDelivery();
  if (!activeDelivery) return null;
  const message = MESSAGES[tracking] ?? (trackingInterrupted ? INTERRUPTED : null);
  if (!message) return null;

  return (
    <Pressable onPress={fixTracking} style={styles.banner} accessibilityRole="button">
      <View style={styles.bar} />
      <View style={styles.flex}>
        <Text style={styles.title}>{message.title}</Text>
        <Text style={styles.body}>{message.body}</Text>
        <Text style={styles.link}>{message.action} ›</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  banner: { marginBottom: 12, borderRadius: 12, borderWidth: 1, borderColor: '#E3A9A9', backgroundColor: status.newBg, flexDirection: 'row', overflow: 'hidden' },
  bar: { width: 4, backgroundColor: status.alert },
  title: { marginTop: 10, marginHorizontal: 12, fontFamily: fonts.bodyExtraBold, fontSize: 12.5, color: status.newText },
  body: { marginTop: 2, marginHorizontal: 12, fontFamily: fonts.body, fontSize: 12, lineHeight: 17, color: colors.body },
  link: { marginTop: 6, marginBottom: 10, marginHorizontal: 12, fontFamily: fonts.bodyExtraBold, fontSize: 12, color: status.newText },
});
