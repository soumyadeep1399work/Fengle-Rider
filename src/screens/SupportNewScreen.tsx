import React, { useMemo, useState } from 'react';
import { Alert, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, fonts, status } from '../theme';
import Button from '../components/Button';
import { useDelivery } from '../context/DeliveryContext';
import { createTicket } from '../api/support';
import { SupportCategory, SupportTicket } from '../types';
import { errorMessage } from '../utils/actions';
import { formatMoney } from '../utils/money';
import { pickAttachments } from '../utils/photo';
import { MAX_ATTACHMENTS, stamp, SUPPORT_CATEGORIES } from '../utils/support';

interface Props {
  initialCategory: SupportCategory;
  onBack: () => void;
  onCreated: (ticket: SupportTicket) => void;
}

const RECENT_ORDERS = 20;

/** Raise a complaint: what it is about, the order it concerns (picked from the rider's own deliveries), the details and up to three screenshots. */
export default function SupportNewScreen({ initialCategory, onBack, onCreated }: Props) {
  const { activeDelivery, historyDeliveries } = useDelivery();
  const [category, setCategory] = useState<SupportCategory>(initialCategory);
  const [orderId, setOrderId] = useState<number | null>(null);
  const [message, setMessage] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const meta = SUPPORT_CATEGORIES.find((c) => c.key === category) ?? SUPPORT_CATEGORIES[3];
  // An order-related issue is about one particular order; for a payment it helps a lot but isn't always about one delivery.
  const orderNeeded = category === 'order_issue';
  const showOrders = category === 'order_issue' || category === 'payment_settlement';

  const orders = useMemo(() => {
    const all = [...(activeDelivery ? [activeDelivery] : []), ...historyDeliveries];
    return all.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)).slice(0, RECENT_ORDERS);
  }, [activeDelivery, historyDeliveries]);

  async function addPhotos() {
    try {
      const picked = await pickAttachments(MAX_ATTACHMENTS - photos.length);
      if (picked.length) setPhotos((p) => [...p, ...picked].slice(0, MAX_ATTACHMENTS));
    } catch (e) {
      Alert.alert('Couldn’t add the picture', errorMessage(e));
    }
  }

  async function submit() {
    const text = message.trim();
    if (orderNeeded && orderId == null) return setError('Choose the order this is about.');
    if (text.length < 10) return setError('Please describe the problem in at least 10 characters.');
    if (text.length > 1000) return setError('Please keep it under 1000 characters.');
    setBusy(true);
    setError('');
    try {
      const ticket = await createTicket({ category, orderId: showOrders ? orderId : null, message: text, attachmentUris: photos });
      onCreated(ticket);
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Pressable onPress={onBack} hitSlop={10} style={styles.back}>
          <Text style={styles.backText}>‹ Back</Text>
        </Pressable>
        <Text style={styles.title}>{meta.title}</Text>
        <Text style={styles.subtitle}>{meta.hint} You’ll get a complaint number, and Fengle’s reply will appear here.</Text>

        <Text style={styles.label}>What is it about?</Text>
        <View style={styles.chips}>
          {SUPPORT_CATEGORIES.map((c) => {
            const on = c.key === category;
            return (
              <Pressable key={c.key} onPress={() => setCategory(c.key)} style={[styles.chip, on && styles.chipOn]}>
                <Text style={[styles.chipText, on && styles.chipTextOn]}>{c.label}</Text>
              </Pressable>
            );
          })}
        </View>

        {showOrders && (
          <>
            <Text style={styles.label}>{orderNeeded ? 'Which order?' : 'Which order? (optional)'}</Text>
            {orders.length === 0 ? (
              <Text style={styles.noOrders}>You have no deliveries yet.</Text>
            ) : (
              <View style={styles.orders}>
                {orders.map((o) => {
                  const on = o.id === orderId;
                  const paid = o.riderPayout ?? null;
                  return (
                    <Pressable key={o.id} onPress={() => setOrderId(on ? null : o.id)} style={[styles.order, on && styles.orderOn]}>
                      <View style={styles.flex}>
                        <Text style={styles.orderTitle}>
                          Order #{o.id}
                          {o.restaurantName ? ` · ${o.restaurantName}` : ''}
                        </Text>
                        <Text style={styles.orderMeta}>
                          {stamp(o.createdAt)}
                          {o.status === 'delivered' ? ' · Delivered' : o.status === 'cancelled' ? ' · Cancelled' : ' · In progress'}
                        </Text>
                      </View>
                      {paid != null && <Text style={styles.orderPay}>{formatMoney(paid)}</Text>}
                      <View style={[styles.radio, on && styles.radioOn]}>{on && <View style={styles.radioDot} />}</View>
                    </Pressable>
                  );
                })}
              </View>
            )}
          </>
        )}

        <Text style={styles.label}>Describe the problem</Text>
        <TextInput
          value={message}
          onChangeText={setMessage}
          placeholder={category === 'payment_settlement' ? 'What payment is missing or wrong, and how much?' : 'What happened, and when?'}
          placeholderTextColor={colors.faint}
          multiline
          maxLength={1000}
          textAlignVertical="top"
          style={[styles.input, styles.textarea]}
        />
        <Text style={styles.count}>{message.trim().length}/1000</Text>

        <Text style={styles.label}>Screenshots (optional)</Text>
        <View style={styles.photoRow}>
          {photos.map((uri) => (
            <View key={uri} style={styles.photoWrap}>
              <Image source={{ uri }} style={styles.photo} />
              <Pressable onPress={() => setPhotos((p) => p.filter((x) => x !== uri))} style={styles.remove} hitSlop={6} accessibilityLabel="Remove picture">
                <Text style={styles.removeText}>×</Text>
              </Pressable>
            </View>
          ))}
          {photos.length < MAX_ATTACHMENTS && (
            <Pressable onPress={addPhotos} style={styles.add}>
              <Text style={styles.addPlus}>+</Text>
              <Text style={styles.addText}>Add</Text>
            </Pressable>
          )}
        </View>

        {!!error && <Text style={styles.error}>{error}</Text>}
        <Button label="Submit complaint" height={52} loading={busy} onPress={submit} style={styles.submit} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 20, paddingBottom: 120 },
  back: { alignSelf: 'flex-start', paddingVertical: 4, marginBottom: 6 },
  backText: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.primaryMid },
  title: { fontFamily: fonts.heading, fontSize: 22, letterSpacing: -0.5, color: colors.ink },
  subtitle: { marginTop: 8, fontFamily: fonts.body, fontSize: 13, lineHeight: 19, color: colors.bodyMuted },
  label: { marginTop: 22, fontFamily: fonts.bodyBold, fontSize: 11, letterSpacing: 1.2, textTransform: 'uppercase', color: colors.mutedLight },
  chips: { marginTop: 8, flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 13, paddingVertical: 8, borderRadius: 99, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.surface },
  chipOn: { borderColor: colors.primaryMid, backgroundColor: colors.primaryTint },
  chipText: { fontFamily: fonts.bodyBold, fontSize: 12.5, color: colors.bodyMuted },
  chipTextOn: { color: colors.primaryMid },
  orders: { marginTop: 8, gap: 8 },
  noOrders: { marginTop: 8, fontFamily: fonts.body, fontSize: 13, color: colors.bodyMuted },
  order: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 12, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.surface },
  orderOn: { borderColor: colors.primaryMid, backgroundColor: colors.primaryTint },
  orderTitle: { fontFamily: fonts.bodyExtraBold, fontSize: 13.5, color: colors.ink },
  orderMeta: { marginTop: 2, fontFamily: fonts.body, fontSize: 12, color: colors.bodyMuted },
  orderPay: { fontFamily: fonts.bodyExtraBold, fontSize: 13, color: colors.ink },
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 1.5, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  radioOn: { borderColor: colors.primaryMid },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.primaryMid },
  input: { marginTop: 6, height: 50, borderRadius: 12, borderWidth: 1.5, borderColor: colors.border, paddingHorizontal: 14, fontFamily: fonts.bodyBold, fontSize: 14.5, color: colors.ink },
  textarea: { height: 130, paddingTop: 12, fontFamily: fonts.body, fontSize: 14, lineHeight: 20 },
  count: { marginTop: 4, textAlign: 'right', fontFamily: fonts.body, fontSize: 11.5, color: colors.mutedLight },
  photoRow: { marginTop: 8, flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  photoWrap: { width: 84, height: 84 },
  photo: { width: 84, height: 84, borderRadius: 12, backgroundColor: colors.surfaceAlt },
  remove: { position: 'absolute', top: -6, right: -6, width: 22, height: 22, borderRadius: 11, backgroundColor: status.alert, alignItems: 'center', justifyContent: 'center' },
  removeText: { color: '#FFFFFF', fontFamily: fonts.bodyExtraBold, fontSize: 14, lineHeight: 17 },
  add: { width: 84, height: 84, borderRadius: 12, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.border, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceAlt },
  addPlus: { fontFamily: fonts.bodyExtraBold, fontSize: 22, color: colors.primaryMid, lineHeight: 24 },
  addText: { fontFamily: fonts.bodyBold, fontSize: 11.5, color: colors.primaryMid },
  error: { marginTop: 16, fontFamily: fonts.bodyBold, fontSize: 12.5, lineHeight: 18, color: status.alert },
  submit: { marginTop: 22 },
});
