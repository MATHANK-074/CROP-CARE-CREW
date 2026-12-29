import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth, useLanguage } from '../hooks';
import {
  localizeSecurityError,
  requestAuthenticatedPasswordResetOTP,
  requestPasswordResetOTP,
  verifyPasswordResetOTP,
} from '../services/accountSecurityService';
import {
  OTPInput,
  SecurityHeader,
} from '../components/profile/security/AccountSecurityShared';

function maskEmailAddress(email: string): string {
  const clean = email.trim();
  const parts = clean.split('@');
  if (parts.length !== 2) return clean;
  const [local, domain] = parts;
  if (local.length <= 2) return `${local[0] || '*'}*@${domain}`;
  return `${local.slice(0, 2)}${'*'.repeat(Math.min(6, local.length - 2))}@${domain}`;
}

export default function VerifyResetOtpScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{
    email?: string;
    maskedEmail?: string;
    cooldown?: string;
    authenticated?: string;
    totalSteps?: string;
  }>();
  const { session } = useAuth();
  const { language, t } = useLanguage();
  const isTamil = language === 'ta';
  const ac = t.accountSecurity;

  const normalizedEmail = String(params.email || '').trim().toLowerCase();
  const isAuthenticatedRecovery = params.authenticated === '1' && Boolean(session?.token);
  const totalSteps = params.totalSteps === '4' ? '4' : '3';
  const currentStep = totalSteps === '3' ? '1' : '2';
  const displayMaskedEmail =
    String(params.maskedEmail || '').trim() ||
    (normalizedEmail ? maskEmailAddress(normalizedEmail) : '');
  const initialCooldown = Math.max(0, Number(params.cooldown || 60) || 0);

  const [otp, setOtp] = useState('');
  const [countdown, setCountdown] = useState(initialCooldown);
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [infoText, setInfoText] = useState<string | null>(null);

  useEffect(() => {
    if (countdown <= 0) return undefined;
    const timer = setTimeout(() => setCountdown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(timer);
  }, [countdown]);

  const handleBack = () => {
    setOtp('');
    if (router.canGoBack()) router.back();
    else router.replace('/forgot-password');
  };

  const handleVerifyOtp = async () => {
    if (!normalizedEmail) {
      router.replace('/forgot-password');
      return;
    }
    if (otp.length < 6 || submitting) return;
    setSubmitting(true);
    setErrorText(null);
    setInfoText(null);
    try {
      const res = await verifyPasswordResetOTP(normalizedEmail, otp);
      if (!res.ok || !res.resetToken) {
        setErrorText(localizeSecurityError(res.code, res.message, isTamil));
        return;
      }
      const token = res.resetToken;
      setOtp('');
      router.replace({
        pathname: '/reset-password',
        params: { resetToken: token, totalSteps },
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendOtp = async () => {
    if ((!normalizedEmail && !isAuthenticatedRecovery) || countdown > 0 || resending || submitting) {
      return;
    }
    setResending(true);
    setErrorText(null);
    setInfoText(null);
    try {
      const res =
        isAuthenticatedRecovery && session
          ? await requestAuthenticatedPasswordResetOTP(session)
          : await requestPasswordResetOTP(normalizedEmail);
      if (!res.ok) {
        if (typeof res.retryAfterSeconds === 'number' && res.retryAfterSeconds > 0) {
          setCountdown(res.retryAfterSeconds);
        }
        setErrorText(localizeSecurityError(res.code, res.message, isTamil));
        return;
      }
      setOtp('');
      setCountdown(60);
      setInfoText(res.message || ac.sendCodeBtn);
    } finally {
      setResending(false);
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
          title={ac.verifyResetOtpTitle}
          subtitle={ac.verifyResetOtpSubtitle}
          onBack={handleBack}
        />

        <View style={styles.body}>
          <View style={styles.stepBadge}>
            <Text style={[styles.stepBadgeText, isTamil && styles.tamilBold]}>
              {ac.stepOfTotal.replace('{{current}}', currentStep).replace('{{total}}', totalSteps)}
            </Text>
          </View>

          {errorText ? (
            <View style={styles.errorBanner} accessibilityRole="alert">
              <Text style={[styles.errorBannerText, isTamil && styles.tamilBody]}>
                {errorText}
              </Text>
            </View>
          ) : null}

          {infoText ? (
            <View style={styles.infoBanner}>
              <Text style={[styles.infoBannerText, isTamil && styles.tamilBody]}>
                {infoText}
              </Text>
            </View>
          ) : null}

          <View style={styles.card}>
            <Text style={[styles.desc, isTamil && styles.tamilBody]}>
              {ac.verifyEmailInstructions}
            </Text>
            {displayMaskedEmail ? (
              <View style={styles.emailPill}>
                <Text style={styles.emailPillText}>{displayMaskedEmail}</Text>
              </View>
            ) : null}

            <OTPInput
              value={otp}
              onChange={(val) => {
                setOtp(val);
                if (errorText) setErrorText(null);
              }}
            />

            <Pressable
              onPress={() => {
                void handleVerifyOtp();
              }}
              disabled={otp.length < 6 || submitting || !normalizedEmail}
              accessibilityRole="button"
              accessibilityLabel={ac.verifyAction}
              style={[
                styles.primaryBtn,
                (otp.length < 6 || submitting || !normalizedEmail) && styles.disabledBtn,
              ]}
            >
              {submitting ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={[styles.primaryBtnText, isTamil && styles.tamilBold]}>
                  {ac.verifyAction}
                </Text>
              )}
            </Pressable>

            <Pressable
              onPress={() => {
                void handleResendOtp();
              }}
              disabled={countdown > 0 || resending || submitting || !normalizedEmail}
              accessibilityRole="button"
              style={styles.linkBtn}
            >
              <Text
                style={[
                  styles.linkText,
                  (countdown > 0 || resending) && styles.linkDisabledText,
                  isTamil && styles.tamilBold,
                ]}
              >
                {countdown > 0
                  ? `${ac.resendCode} (${countdown}s)`
                  : errorText
                    ? ac.retryAction
                    : ac.resendCode}
              </Text>
            </Pressable>

            <Pressable
              onPress={handleBack}
              accessibilityRole="button"
              style={styles.secondaryLinkBtn}
            >
              <Text style={[styles.secondaryLinkText, isTamil && styles.tamilBody]}>
                {ac.changeEmailAction}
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
  desc: { fontFamily: 'Manrope_500Medium', fontSize: 13, color: '#536052', lineHeight: 19 },
  emailPill: {
    alignSelf: 'flex-start',
    backgroundColor: '#F6F8F4',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: '#DCE5D7',
  },
  emailPillText: { fontFamily: 'Manrope_700Bold', fontSize: 12.5, color: '#142A10' },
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
  linkDisabledText: { color: '#64748B' },
  secondaryLinkBtn: { alignItems: 'center', paddingVertical: 4 },
  secondaryLinkText: { fontFamily: 'Manrope_600SemiBold', fontSize: 12.5, color: '#536052' },
  errorBanner: {
    backgroundColor: '#FEE2E2',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  errorBannerText: { fontFamily: 'Manrope_600SemiBold', fontSize: 12.5, color: '#991B1B' },
  infoBanner: {
    backgroundColor: '#EDF6E5',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#C5DFB4',
  },
  infoBannerText: { fontFamily: 'Manrope_600SemiBold', fontSize: 12.5, color: '#142A10' },
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
  tamilBody: { fontFamily: 'NotoSansTamil_500Medium' },
});
