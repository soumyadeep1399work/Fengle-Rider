import React, { useEffect, useState } from 'react';
import { BackHandler, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, fonts, gradient, status } from '../theme';
import Button from '../components/Button';
import SupportContactCard from '../components/SupportContactCard';
import { Card, PageHeader } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { requestOtp, verifyOtp } from '../api/auth';
import { errorMessage } from '../utils/actions';
import { normalizeOtp, normalizePhone } from '../utils/phone';

const RESEND_SECONDS = 30;

// `name` is collected alongside the OTP (not after, unlike the flatboard's
// separate profile step) because `POST /auth/otp/verify` only persists it at
// the moment it creates the account. Vehicle type/number is collected after
// login instead, gated on `GET /riders/me` — see OnboardingProfileScreen.
export default function LoginScreen() {
  const { login } = useAuth();
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [name, setName] = useState('');
  const [step, setStep] = useState<'welcome' | 'phone' | 'otp'>('welcome');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const [helpOpen, setHelpOpen] = useState(false);

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(id);
  }, [cooldown]);

  // The phone's back button steps back through the sign-in screens before leaving the app.
  useEffect(() => {
    if (step === 'welcome') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      goBack();
      return true;
    });
    return () => sub.remove();
  }, [step]);

  function goBack() {
    setError('');
    setStep(step === 'otp' ? 'phone' : 'welcome');
  }

  async function sendCode() {
    setBusy(true);
    setError('');
    try {
      await requestOtp(phone);
      setStep('otp');
      setOtp('');
      setCooldown(RESEND_SECONDS);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function verify() {
    setBusy(true);
    setError('');
    try {
      const { token, user } = await verifyOtp(phone, otp, name.trim());
      await login(token, user);
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  }

  const phoneValid = /^\d{10}$/.test(phone);
  const otpValid = otp.length === 6;

  if (step === 'welcome') {
    return (
      <LinearGradient colors={gradient.splash} style={styles.flex}>
        <SafeAreaView style={styles.flex} edges={['top', 'bottom']}>
          <ScrollView contentContainerStyle={styles.welcome}>
            <View style={styles.hero}>
              <Image source={require('../../assets/fengle-wordmark.png')} style={styles.wordmark} resizeMode="contain" />
              <Text style={styles.appName}>Rider App</Text>
              <Text style={styles.tagline}>Deliver Happiness with Fengle</Text>
            </View>
            <Pressable onPress={() => setStep('phone')} style={styles.welcomeBtn} accessibilityRole="button">
              <Text style={styles.welcomeBtnText}>Login with Mobile Number</Text>
            </Pressable>
            <Text style={styles.welcomeLink} onPress={() => setHelpOpen((v) => !v)}>
              {helpOpen ? 'Hide help' : 'New Rider? Get Help'}
            </Text>
            {helpOpen && (
              <Card style={styles.helpCard}>
                <SupportContactCard />
              </Card>
            )}
          </ScrollView>
        </SafeAreaView>
      </LinearGradient>
    );
  }

  return (
    <View style={styles.safe}>
      <PageHeader title={step === 'phone' ? 'Login' : 'Verify OTP'} onBack={goBack} />
      <SafeAreaView style={styles.flex} edges={['bottom']}>
        <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'} keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : -24}>
          <ScrollView style={styles.flex} contentContainerStyle={styles.form} keyboardShouldPersistTaps="handled">
            <Text style={styles.title}>{step === 'phone' ? 'Enter your mobile number' : 'Enter the code'}</Text>
            <Text style={styles.subtitle}>
              {step === 'phone' ? 'Sign in, or create your rider account.' : `Enter the 6-digit code sent to +91 ${phone}.`}
            </Text>

            {step === 'phone' ? (
              <>
                <Text style={styles.label}>Mobile number</Text>
                <TextInput
                  value={phone}
                  onChangeText={(t) => setPhone(normalizePhone(t))}
                  placeholder="10-digit mobile number"
                  placeholderTextColor={colors.faint}
                  keyboardType="phone-pad"
                  textContentType="telephoneNumber"
                  autoComplete="tel"
                  style={styles.input}
                />
              </>
            ) : (
              <>
                <Text style={styles.label}>Code</Text>
                <TextInput
                  value={otp}
                  onChangeText={(t) => setOtp(normalizeOtp(t))}
                  placeholder="••••••"
                  placeholderTextColor={colors.faint}
                  keyboardType="number-pad"
                  textContentType="oneTimeCode"
                  autoComplete="sms-otp"
                  autoFocus
                  style={[styles.input, styles.otpInput]}
                />
                <Text style={styles.label}>Your name</Text>
                <TextInput
                  value={name}
                  onChangeText={setName}
                  placeholder="Full name"
                  placeholderTextColor={colors.faint}
                  style={styles.input}
                />
                <View style={styles.linkRow}>
                  <Text style={styles.link} onPress={goBack}>
                    Change number
                  </Text>
                  <Text style={[styles.link, cooldown > 0 && styles.linkOff]} onPress={cooldown > 0 || busy ? undefined : sendCode}>
                    {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend code'}
                  </Text>
                </View>
              </>
            )}

            {!!error && <Text style={styles.error}>{error}</Text>}

            <Text style={styles.helpLink} onPress={() => setHelpOpen((v) => !v)}>
              {helpOpen ? 'Hide help' : 'Can’t log in? Contact Fengle'}
            </Text>
            {helpOpen && <SupportContactCard />}
          </ScrollView>

          <View style={styles.footer}>
            {step === 'phone' ? (
              <Button label="Send OTP" height={52} loading={busy} disabled={!phoneValid} onPress={sendCode} />
            ) : (
              <Button label="Verify & continue" height={52} loading={busy} disabled={!otpValid} onPress={verify} />
            )}
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.surface },
  flex: { flex: 1 },
  welcome: { flexGrow: 1, paddingHorizontal: 26, paddingBottom: 26, gap: 14 },
  hero: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 40 },
  wordmark: { width: 220, height: 96 },
  appName: { marginTop: 8, fontFamily: fonts.heading, fontSize: 22, color: colors.white },
  tagline: { marginTop: 10, fontFamily: fonts.bodyBold, fontSize: 14, color: 'rgba(255,255,255,0.85)', textAlign: 'center' },
  welcomeBtn: { height: 52, borderRadius: 14, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
  welcomeBtnText: { fontFamily: fonts.bodyExtraBold, fontSize: 15, color: colors.primary },
  welcomeLink: { alignSelf: 'center', paddingVertical: 4, fontFamily: fonts.bodyBold, fontSize: 13, color: colors.white },
  helpCard: { paddingVertical: 6 },
  form: { paddingTop: 24, paddingHorizontal: 26, paddingBottom: 24 },
  title: { fontFamily: fonts.heading, fontSize: 22, letterSpacing: -0.5, color: colors.ink },
  subtitle: { marginTop: 8, fontFamily: fonts.body, fontSize: 13.5, lineHeight: 20, color: colors.bodyMuted },
  label: { marginTop: 22, fontFamily: fonts.bodyBold, fontSize: 11, letterSpacing: 1.2, textTransform: 'uppercase', color: colors.mutedLight },
  input: {
    marginTop: 6, height: 50, borderRadius: 12, borderWidth: 1.5, borderColor: colors.border, paddingHorizontal: 14,
    fontFamily: fonts.bodyBold, fontSize: 14.5, color: colors.ink,
  },
  otpInput: { letterSpacing: 8, fontSize: 18 },
  linkRow: { marginTop: 14, flexDirection: 'row', justifyContent: 'space-between' },
  link: { fontFamily: fonts.bodyBold, fontSize: 12.5, color: colors.primaryMid },
  linkOff: { color: colors.mutedLight },
  helpLink: { marginTop: 22, fontFamily: fonts.bodyBold, fontSize: 12.5, color: colors.primaryMid },
  error: { marginTop: 14, fontFamily: fonts.bodyBold, fontSize: 12.5, color: status.alert },
  footer: { paddingHorizontal: 26, paddingBottom: 26 },
});
