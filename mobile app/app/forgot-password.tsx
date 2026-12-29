import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLanguage } from '../hooks';
import {
  localizeSecurityError,
  requestPasswordResetOTP,
} from '../services/accountSecurityService';
import { SecurityHeader } from '../components/profile/security/AccountSecurityShared';

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{
    email?: string;
    initialErrorCode?: string;
    retryAfterSeconds?: string;
  }>();
  const { language, t } = useLanguage();
  const isTamil = language === 'ta';
  const ac = t.accountSecurity;

  const [email, setEmail] = useState(String(params.email || '').trim().toLowerCase());
  const [submitting, setSubmitting] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(
    params.initialErrorCode
      ? localizeSecurityError(String(params.initialErrorCode), undefined, isTamil)
      : null
  );

  const normalizedEmail = email.trim().toLowerCase();
  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail);

  const handleBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/auth');
  };

  const handleRequestOtp = async () => {
    if (!emailValid || submitting) return;
    setSubmitting(true);
    setErrorText(null);
    try {
      const res = await requestPasswordResetOTP(normalizedEmail);
      if (!res.ok) {
        setErrorText(localizeSecurityError(res.code, res.message, isTamil));
        return;
      }
      router.push({
        pathname: '/verify-reset-otp',
        params: { email: normalizedEmail, cooldown: '60', totalSteps: '4' },
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior="padding"
    >
      <StatusBar style="dark" />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom, 16) + 20 },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <SecurityHeader
          title={ac.forgotPasswordAction}
          subtitle={ac.accountRecoverySubtitle}
          onBack={handleBack}
        />

        <View style={styles.body}>
          <View style={styles.stepBadge}>
            <Text style={[styles.stepBadgeText, isTamil && styles.tamilBold]}>
              {ac.stepOfTotal.replace('{{current}}', '1').replace('{{total}}', '4')}
            </Text>
          </View>

          {errorText ? (
            <View style={styles.errorBanner} accessibilityRole="alert">
              <Text style={[styles.errorBannerText, isTamil && styles.tamilBody]}>
                {errorText}
              </Text>
            </View>
          ) : null}

          <View style={styles.card}>
            <Text style={[styles.desc, isTamil && styles.tamilBody]}>
              {ac.forgotPasswordDesc}
            </Text>

            <Text style={[styles.label, isTamil && styles.tamilBold]}>
              {ac.emailAddress}
            </Text>
            <TextInput
              value={email}
              onChangeText={(val) => {
                setEmail(val);
                if (errorText) setErrorText(null);
              }}
              placeholder="farmer@example.com"
              placeholderTextColor="#64748B"
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              returnKeyType="done"
              onSubmitEditing={() => {
                void handleRequestOtp();
              }}
              accessibilityLabel={ac.emailAddress}
              style={[styles.input, isTamil && styles.tamilBody]}
            />

            <Pressable
              onPress={() => {
                void handleRequestOtp();
              }}
              disabled={!emailValid || submitting}
              accessibilityRole="button"
              accessibilityLabel={ac.sendCodeBtn}
              style={[styles.primaryBtn, (!emailValid || submitting) && styles.disabledBtn]}
            >
              {submitting ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={[styles.primaryBtnText, isTamil && styles.tamilBold]}>
                  {errorText ? ac.retryAction : ac.sendCodeBtn}
                </Text>
              )}
            </Pressable>

            <Pressable
              onPress={handleBack}
              accessibilityRole="button"
              style={styles.linkBtn}
            >
              <Text style={[styles.linkText, isTamil && styles.tamilBold]}>
                {ac.backToLogin}
              </Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F6F8F4' },
  scroll: { flex: 1 },
  scrollContent: { flexGrow: 1 },
  body: { paddingHorizontal: 16, paddingTop: 4, gap: 12, width: '100%', maxWidth: 480, alignSelf: 'center' },
  stepBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#EDF6E5',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: '#C5DFB4',
  },
  stepBadgeText: { fontFamily: 'Manrope_700Bold', fontSize: 12, color: '#08752B' },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    gap: 12,
    borderWidth: 1,
    borderColor: '#E6ECE3',
  },
  label: { fontFamily: 'Manrope_700Bold', fontSize: 13, color: '#142A10' },
  desc: { fontFamily: 'Manrope_500Medium', fontSize: 13, color: '#536052', lineHeight: 19 },
  input: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#DCE5D7',
    paddingHorizontal: 12,
    minHeight: 48,
    fontFamily: 'Manrope_500Medium',
    fontSize: 14,
    color: '#142A10',
  },
  primaryBtn: {
    backgroundColor: '#08752B',
    minHeight: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  disabledBtn: { opacity: 0.5 },
  primaryBtnText: { fontFamily: 'Sora_700Bold', fontSize: 14.5, color: '#FFFFFF' },
  linkBtn: { alignItems: 'center', paddingVertical: 8 },
  linkText: { fontFamily: 'Manrope_700Bold', fontSize: 13, color: '#08752B' },
  errorBanner: {
    backgroundColor: '#FEE2E2',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  errorBannerText: { fontFamily: 'Manrope_600SemiBold', fontSize: 12.5, color: '#991B1B' },
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
  tamilBody: { fontFamily: 'NotoSansTamil_500Medium' },
});
