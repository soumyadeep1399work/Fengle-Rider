import React from 'react';
import { Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts, gradient } from '../theme';
import { BackIcon, CheckIcon } from './Icons';

/** The purple bar at the top of every screen in the new design. Pads itself below the phone's status bar. */
export function PageHeader({ title, onBack, right, left }: { title: string; onBack?: () => void; right?: React.ReactNode; left?: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <LinearGradient colors={gradient.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.header, { paddingTop: insets.top + 8 }]}>
      <View style={styles.side}>
        {onBack ? (
          <Pressable onPress={onBack} hitSlop={12} accessibilityRole="button" accessibilityLabel="Back">
            <BackIcon size={22} color={colors.white} />
          </Pressable>
        ) : (
          left
        )}
      </View>
      <Text style={styles.title} numberOfLines={1}>{title}</Text>
      <View style={[styles.side, styles.sideRight]}>{right}</View>
    </LinearGradient>
  );
}

export function Card({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

/** The solid violet block that carries a screen's headline figure. */
export function HeroCard({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <LinearGradient colors={gradient.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
      <Text style={styles.heroLabel}>{label}</Text>
      <Text style={styles.heroValue}>{value}</Text>
      {!!sub && <Text style={styles.heroSub}>{sub}</Text>}
    </LinearGradient>
  );
}

export function StatBox({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={[styles.statValue, color ? { color } : null]}>{value}</Text>
    </View>
  );
}

export function SectionTitle({ children }: { children: React.ReactNode }) {
  return <Text style={styles.section}>{children}</Text>;
}

export function MenuRow({ icon, label, hint, hintColor, color, onPress }: {
  icon: React.ReactNode; label: string; hint?: string; hintColor?: string; color?: string; onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.menuRow, pressed && styles.pressed]} accessibilityRole="button">
      <View style={styles.menuIcon}>{icon}</View>
      <View style={styles.flex}>
        <Text style={[styles.menuLabel, color ? { color } : null]}>{label}</Text>
        {!!hint && <Text style={[styles.menuHint, hintColor ? { color: hintColor } : null]}>{hint}</Text>}
      </View>
      <Text style={styles.chevron}>›</Text>
    </Pressable>
  );
}

export function Segmented<K extends string>({ options, value, onChange }: { options: { key: K; label: string }[]; value: K; onChange: (k: K) => void }) {
  return (
    <View style={styles.segmented}>
      {options.map((o) => {
        const on = o.key === value;
        return (
          <Pressable key={o.key} onPress={() => onChange(o.key)} style={[styles.segment, on && styles.segmentOn]} accessibilityRole="button" accessibilityState={{ selected: on }}>
            <Text style={[styles.segmentText, on && styles.segmentTextOn]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const STEPS = ['Pickup', 'Deliver', 'Complete'];

/** Pickup — Deliver — Complete. `current` is the step in progress; the ones before it are ticked green. */
export function Stepper({ current }: { current: 0 | 1 | 2 }) {
  return (
    <View style={styles.stepper}>
      {STEPS.map((label, i) => {
        const done = i < current;
        const on = i === current;
        return (
          <View key={label} style={styles.step}>
            <View style={styles.stepTrack}>
              <View style={[styles.stepLine, i === 0 && styles.hidden, i <= current && styles.stepLineOn]} />
              <View style={[styles.stepDot, done && styles.stepDotDone, on && styles.stepDotOn]}>
                {(done || on) && <CheckIcon size={11} color={colors.white} strokeWidth={3.4} />}
              </View>
              <View style={[styles.stepLine, i === STEPS.length - 1 && styles.hidden, i < current && styles.stepLineOn]} />
            </View>
            <Text style={[styles.stepLabel, (done || on) && styles.stepLabelOn]}>{label}</Text>
          </View>
        );
      })}
    </View>
  );
}

/** One "icon + label + value" line, used for order and customer details. */
export function DetailRow({ icon, label, children, right }: { icon: React.ReactNode; label?: string; children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <View style={styles.detail}>
      <View style={styles.detailIcon}>{icon}</View>
      <View style={styles.flex}>
        {!!label && <Text style={styles.detailLabel}>{label}</Text>}
        {typeof children === 'string' ? <Text style={styles.detailValue}>{children}</Text> : children}
      </View>
      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 14 },
  side: { minWidth: 40, alignItems: 'flex-start', justifyContent: 'center', minHeight: 30 },
  sideRight: { alignItems: 'flex-end' },
  title: { flex: 1, textAlign: 'center', fontFamily: fonts.bodyExtraBold, fontSize: 17, color: colors.white },
  card: { borderRadius: 14, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, padding: 14 },
  hero: { borderRadius: 14, paddingVertical: 18, paddingHorizontal: 16, alignItems: 'center' },
  heroLabel: { fontFamily: fonts.bodyBold, fontSize: 13, color: 'rgba(255,255,255,0.85)' },
  heroValue: { marginTop: 2, fontFamily: fonts.heading, fontSize: 32, letterSpacing: -0.8, color: colors.white },
  heroSub: { marginTop: 2, fontFamily: fonts.body, fontSize: 12, color: 'rgba(255,255,255,0.8)' },
  stat: { flex: 1, alignItems: 'center', paddingVertical: 12, paddingHorizontal: 6, borderRadius: 12, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface },
  statLabel: { fontFamily: fonts.bodyBold, fontSize: 11.5, color: colors.bodyMuted, textAlign: 'center' },
  statValue: { marginTop: 3, fontFamily: fonts.heading, fontSize: 20, color: colors.ink },
  section: { marginTop: 18, marginBottom: 8, fontFamily: fonts.bodyExtraBold, fontSize: 13.5, color: colors.ink },
  menuRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13, paddingHorizontal: 12, borderRadius: 12, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, marginBottom: 8 },
  pressed: { opacity: 0.7 },
  menuIcon: { width: 24, alignItems: 'center' },
  menuLabel: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.ink },
  menuHint: { marginTop: 2, fontFamily: fonts.body, fontSize: 11.5, color: colors.mutedLight },
  chevron: { fontSize: 20, color: colors.faint },
  segmented: { flexDirection: 'row', borderRadius: 10, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, padding: 3, gap: 3 },
  segment: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 8 },
  segmentOn: { backgroundColor: colors.primary },
  segmentText: { fontFamily: fonts.bodyBold, fontSize: 12.5, color: colors.bodyMuted },
  segmentTextOn: { color: colors.white },
  stepper: { flexDirection: 'row', paddingTop: 4, paddingBottom: 10 },
  step: { flex: 1, alignItems: 'center' },
  stepTrack: { flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch' },
  stepLine: { flex: 1, height: 2, backgroundColor: colors.line },
  stepLineOn: { backgroundColor: colors.primaryMid },
  hidden: { opacity: 0 },
  stepDot: { width: 20, height: 20, borderRadius: 10, backgroundColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  stepDotDone: { backgroundColor: colors.veg },
  stepDotOn: { backgroundColor: colors.primary },
  stepLabel: { marginTop: 4, fontFamily: fonts.bodyBold, fontSize: 11, color: colors.mutedLight },
  stepLabelOn: { color: colors.ink },
  detail: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: colors.line },
  detailIcon: { width: 22, alignItems: 'center', paddingTop: 1 },
  detailLabel: { fontFamily: fonts.bodyBold, fontSize: 11.5, color: colors.mutedLight },
  detailValue: { fontFamily: fonts.bodyBold, fontSize: 14, lineHeight: 20, color: colors.ink },
});
