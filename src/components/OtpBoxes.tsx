import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, fonts } from '../theme';

/** A code shown as separate boxes, typed into one invisible field laid over them. */
export default function OtpBoxes({ value, onChange, length, editable = true }: {
  value: string; onChange: (code: string) => void; length: number; editable?: boolean;
}) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.wrap}>
      {Array.from({ length }, (_, i) => (
        <View key={i} style={[styles.box, focused && i === Math.min(value.length, length - 1) && styles.boxOn]}>
          <Text style={styles.digit}>{value[i] ?? ''}</Text>
        </View>
      ))}
      <TextInput
        value={value}
        onChangeText={(t) => onChange(t.replace(/\D/g, '').slice(0, length))}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        keyboardType="number-pad"
        maxLength={length}
        editable={editable}
        caretHidden
        accessibilityLabel={`${length}-digit delivery code`}
        style={styles.input}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', alignSelf: 'center', gap: 10 },
  box: { width: 52, height: 56, borderRadius: 12, borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  boxOn: { borderColor: colors.primaryMid },
  digit: { fontFamily: fonts.bodyExtraBold, fontSize: 24, color: colors.ink },
  // opacity 0, not just a transparent color: some Android phones still paint the typed text over the boxes otherwise.
  input: { ...StyleSheet.absoluteFill, opacity: 0, color: 'transparent', textAlign: 'center' },
});
