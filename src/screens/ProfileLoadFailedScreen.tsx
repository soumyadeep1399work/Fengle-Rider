import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, fonts } from '../theme';
import { useAuth } from '../context/AuthContext';
import Button from '../components/Button';

/**
 * Shown when the rider is signed in but their profile couldn't be read (no signal, server
 * restarting). The profile decides which gate comes next (vehicle details, agreement, admin
 * review), so guessing would let a rider past a gate — better to ask them to try again.
 */
export default function ProfileLoadFailedScreen({ message, onRetry }: { message: string | null; onRetry: () => Promise<void> | void }) {
  const { logout } = useAuth();
  const [retrying, setRetrying] = useState(false);

  async function retry() {
    setRetrying(true);
    try {
      await onRetry();
    } finally {
      setRetrying(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.body}>
        <Text style={styles.title}>Couldn’t load your account</Text>
        <Text style={styles.text}>{message ?? 'Something went wrong while loading your account.'}</Text>
        <Button label="Try again" height={52} loading={retrying} onPress={retry} style={styles.cta} />
      </View>
      <Text style={styles.logout} onPress={() => logout()}>
        Not the right account? Log out
      </Text>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.surface, paddingHorizontal: 22 },
  body: { flex: 1, justifyContent: 'center' },
  title: { fontFamily: fonts.heading, fontSize: 24, letterSpacing: -0.5, color: colors.ink },
  text: { marginTop: 10, fontFamily: fonts.body, fontSize: 14, lineHeight: 21, color: colors.bodyMuted },
  cta: { marginTop: 26 },
  logout: { marginBottom: 12, textAlign: 'center', fontFamily: fonts.bodyBold, fontSize: 12.5, color: colors.mutedLight },
});
