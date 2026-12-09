import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fonts } from '../theme';
import { fetchSupportContact } from '../api/support';
import { SupportContact } from '../types';
import { PhoneIcon } from './Icons';

const digits = (v: string) => v.replace(/[^\d+]/g, '');

/**
 * Fengle's phone / WhatsApp / email, as set by Fengle on the server (public, so it also works on the login screen).
 * Shows only what is set; if nothing is, says so and points to raising a complaint instead.
 */
export default function SupportContactCard({ onRaiseComplaint, tiles }: { onRaiseComplaint?: () => void; tiles?: boolean }) {
  const [contact, setContact] = useState<SupportContact | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetchSupportContact()
      .then((c) => !cancelled && setContact(c))
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, []);

  const open = (url: string) => Linking.openURL(url).catch(() => {});

  if (!contact && !failed) return <ActivityIndicator style={styles.loading} color={colors.primary} />;

  const rows: { label: string; value: string; onPress: () => void }[] = [];
  if (contact?.phone) rows.push({ label: 'Call Support', value: contact.phone, onPress: () => open(`tel:${digits(contact.phone!)}`) });
  if (contact?.whatsapp) {
    rows.push({ label: 'WhatsApp Support', value: contact.whatsapp, onPress: () => open(`https://wa.me/${digits(contact.whatsapp!).replace('+', '')}`) });
  }
  if (contact?.email) rows.push({ label: 'Email', value: contact.email, onPress: () => open(`mailto:${contact.email}`) });

  // On the Support screen the call and WhatsApp rows are two big side-by-side tiles; anything else stays a row under them.
  const big = tiles ? rows.filter((r) => r.label !== 'Email') : [];
  const small = rows.filter((r) => !big.includes(r));

  return (
    <View style={styles.box}>
      {big.length > 0 && (
        <View style={styles.tiles}>
          {big.map((r) => (
            <Pressable key={r.label} onPress={r.onPress} style={styles.tile} accessibilityRole="link">
              <PhoneIcon size={24} color={r.label === 'WhatsApp Support' ? colors.veg : colors.primary} />
              <Text style={styles.tileLabel}>{r.label}</Text>
              <Text style={styles.tileValue}>{r.value}</Text>
            </Pressable>
          ))}
        </View>
      )}
      {small.map((r) => (
        <Pressable key={r.label} onPress={r.onPress} style={styles.row} accessibilityRole="link">
          <Text style={styles.rowLabel}>{r.label}</Text>
          <Text style={styles.rowValue}>{r.value}</Text>
        </Pressable>
      ))}
      {!!contact?.hours && <Text style={styles.hours}>{contact.hours}</Text>}
      {rows.length === 0 && (
        <Text style={styles.empty}>
          {failed ? 'Couldn’t load Fengle’s contact details. Check your connection and try again.' : 'Fengle’s contact details aren’t set up yet.'}
          {onRaiseComplaint ? ' Raise a complaint and the Fengle team will reply here.' : ''}
        </Text>
      )}
      {rows.length === 0 && !!onRaiseComplaint && (
        <Text style={styles.link} onPress={onRaiseComplaint}>
          Raise a complaint ›
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  loading: { marginVertical: 14 },
  box: { marginTop: 4 },
  tiles: { flexDirection: 'row', gap: 10, marginBottom: 6 },
  tile: { flex: 1, alignItems: 'center', gap: 6, paddingVertical: 14, paddingHorizontal: 6, borderRadius: 14, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface },
  tileLabel: { fontFamily: fonts.bodyExtraBold, fontSize: 13, color: colors.ink, textAlign: 'center' },
  tileValue: { fontFamily: fonts.body, fontSize: 11.5, color: colors.mutedLight, textAlign: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 12, borderTopWidth: 1, borderTopColor: colors.borderLight },
  rowLabel: { fontFamily: fonts.bodyBold, fontSize: 13.5, color: colors.primaryMid },
  rowValue: { fontFamily: fonts.bodyBold, fontSize: 13.5, color: colors.ink },
  hours: { marginTop: 4, fontFamily: fonts.body, fontSize: 12, color: colors.mutedLight },
  empty: { paddingTop: 10, fontFamily: fonts.body, fontSize: 12.5, lineHeight: 18, color: colors.bodyMuted },
  link: { marginTop: 8, fontFamily: fonts.bodyBold, fontSize: 12.5, color: colors.primaryMid },
});
