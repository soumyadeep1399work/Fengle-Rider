import React from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fonts, status } from '../theme';
import { RiderDocuments } from '../types';

const DEFAULT_PORTAL_URL = 'https://partner.fengle.in';

interface Copy {
  title: string;
  body: string;
  /** Whether there is something for the rider to do on the portal. */
  action: boolean;
  /** Red-ish for a problem, gold for a nudge. */
  alert: boolean;
}

function copyFor(documents: RiderDocuments, host: string): Copy | null {
  switch (documents.status) {
    case 'missing': {
      const needsAadhaar = documents.missing.some((m) => m.toLowerCase().includes('aadhaar')) || documents.missing.length === 0;
      return {
        title: 'Upload your documents',
        body: needsAadhaar
          ? `Upload your Aadhaar (and optionally your driving licence) at ${host}.`
          : `Upload your documents at ${host}.`,
        action: true,
        alert: false,
      };
    }
    case 'rejected':
      return { title: 'A document was rejected', body: `Open ${host} to see why and upload it again.`, action: true, alert: true };
    case 'expired':
      return { title: 'A document has expired', body: `Upload a new one at ${host} to keep getting deliveries.`, action: true, alert: true };
    case 'expiring':
      return { title: 'A document expires soon', body: `Upload a renewed copy at ${host}.`, action: true, alert: false };
    case 'pending':
      return { title: 'Your documents are being reviewed', body: 'The Fengle team is checking them — nothing for you to do right now.', action: false, alert: false };
    default:
      return null; // complete
  }
}

/**
 * Nudges the rider to upload KYC documents on the partner portal. Shown whenever the backend
 * reports anything other than `complete`; once Fengle turns on enforcement, a rider without an
 * approved Aadhaar stops receiving deliveries, so this is how they find out why.
 */
export default function DocumentsBanner({ documents, portalUrl }: { documents: RiderDocuments | null; portalUrl: string | null }) {
  if (!documents) return null;
  const url = portalUrl || DEFAULT_PORTAL_URL;
  const host = url.replace(/^https?:\/\//, '').replace(/\/$/, '');
  const copy = copyFor(documents, host);
  if (!copy) return null;

  return (
    <View style={[styles.banner, copy.alert ? styles.bannerAlert : styles.bannerNudge]}>
      <Text style={[styles.title, { color: copy.alert ? status.newText : status.goldBannerText }]}>{copy.title}</Text>
      <Text style={styles.body}>{copy.body}</Text>
      {copy.action && (
        <Pressable onPress={() => Linking.openURL(url).catch(() => {})} style={styles.cta}>
          <Text style={styles.ctaText}>Open {host}</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { marginHorizontal: 20, marginBottom: 12, padding: 14, borderRadius: 14, borderWidth: 1 },
  bannerNudge: { backgroundColor: status.goldBannerBg, borderColor: status.goldBannerBorder },
  bannerAlert: { backgroundColor: status.newBg, borderColor: '#F0C9C9' },
  title: { fontFamily: fonts.bodyExtraBold, fontSize: 13.5 },
  body: { marginTop: 4, fontFamily: fonts.body, fontSize: 12.5, lineHeight: 18, color: colors.bodyMuted },
  cta: { marginTop: 10, alignSelf: 'flex-start', paddingHorizontal: 14, height: 36, borderRadius: 10, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  ctaText: { fontFamily: fonts.bodyExtraBold, fontSize: 12.5, color: colors.surfaceCream },
});
