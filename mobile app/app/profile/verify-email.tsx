import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth, useLanguage } from '../../hooks';
import { useFarm } from '../../context/FarmContext';
import {
  fetchAccountSecurityOverview,
  getEmailVerificationStatus,
  localizeSecurityError,
  requestEmailVerificationOTP,
  verifyEmailOTP,
} from '../../services/accountSecurityService';
import {
  MailIcon,
  OTPInput,
  SecurityHeader,
  VerificationStatusBadge,
} from '../../components/profile/security/AccountSecurityShared';

export default function VerifyEmailScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { session, refreshProfile } = useAuth();
  const { isOnline } = useFarm();
  const { language, t } = useLanguage();
  const isTamil = language === 'ta';
  const ac = t.accountSecurity;

  const initialEmail = getEmailVerificationStatus(session?.user);
  const [registeredEmail, setRegisteredEmail] = useState<string | null>(initialEmail.email);
  const [serverStatus, setServerStatus] = useState(initialEmail.status);
  const [otpRequested, setOtpRequested] = useState(false);
  const [otp, setOtp] = useState('');
  const [countdown, setCountdown] = useState(0);
  const [sending, setSending] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!session) return undefined;
    fetchAccountSecurityOverview(session)
      .then((overview) => {
        if (!active || !overview) return;
        setRegisteredEmail(overview.emailVerification.email);
        setServerStatus(overview.emailVerification.status);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [session]);

  useEffect(() => {
    if (countdown <= 0) return undefined;
    const timer = setTimeout(() => setCountdown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(timer);
  }, [countdown]);

  useEffect(() => {
    if (!toastMessage) return undefined;
    const timer = setTimeout(() => setToastMessage(null), 3000);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  const handleBack = () => {
    setOtp('');
    if (router.canGoBack()) router.back();
    else router.replace('/profile/account-security');
  };

  const handleSendCode = async () => {
    if (!session || sending || verifying) return;
    if (!isOnline) {
      setErrorBanner(ac.offlineActionNotice);
      return;
    }
    setSending(true);
    setErrorBanner(null);
    try {
      const res = await requestEmailVerificationOTP(session);
      if (res.ok) {
        setOtpRequested(true);
        setCountdown(res.data?.resendCooldownSeconds || 60);
        setToastMessage(
          isTamil ? 'சரிபார்ப்புக் குறியீடு அனுப்பப்பட்டது.' : 'Verification code sent.'
        );
      } else {
        setErrorBanner(localizeSecurityError(res.data?.code, res.message, isTamil));
      }
    } finally {
      setSending(false);
    }
  };

  const handleVerify = async () => {
    if (!session || otp.length < 6 || sending || verifying) return;
    if (!isOnline) {
      setErrorBanner(ac.offlineActionNotice);
      return;
    }
    setVerifying(true);
    setErrorBanner(null);
    try {
      const res = await verifyEmailOTP(session, otp);
      if (res.ok && res.data?.emailVerified) {
        setServerStatus('verified');
        setOtp('');
        setOtpRequested(false);
        await refreshProfile().catch(() => {});
        const updated = await fetchAccountSecurityOverview(session).catch(() => null);
        if (updated) {
          setServerStatus(updated.emailVerification.status);
        }
        setToastMessage(
          isTamil ? 'மின்னஞ்சல் வெற்றிகரமாக சரிபார்க்கப்பட்டது.' : 'Email verified successfully.'
        );
      } else {
        setErrorBanner(localizeSecurityError(res.data?.code, res.message, isTamil));
      }
    } finally {
      setVerifying(false);
    }
  };

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom, 16) + 18 },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <SecurityHeader
          title={ac.verifyEmailTitle}
          subtitle={ac.verifyEmailSubtitle}
          onBack={handleBack}
        />

        <View style={styles.body}>
          <View style={styles.card}>
            <View style={styles.iconCircle}>
              <MailIcon size={28} color="#164521" />
            </View>
            <Text style={[styles.emailVal, isTamil && styles.tamilBold]}>
              {registeredEmail || ac.statusUnavailable}
            </Text>
            <VerificationStatusBadge
              status={serverStatus}
              labels={{
                verified: ac.verified,
                notVerified: ac.notVerified,
                pending: ac.verificationPending,
                unavailable: ac.statusUnavailable,
              }}
              isTamil={isTamil}
            />
            <Text style={[styles.desc, isTamil && styles.tamilBody]}>
              {ac.verifyEmailInstructions}
            </Text>
          </View>

          {errorBanner ? (
            <View style={styles.errorBanner}>
              <Text style={[styles.errorBannerText, isTamil && styles.tamilBody]}>
                {errorBanner}
              </Text>
            </View>
          ) : null}

          {serverStatus !== 'verified' && (
            <>
              <Pressable
                onPress={() => {
                  void handleSendCode();
                }}
                disabled={countdown > 0 || sending || verifying}
                style={[
                  styles.secondaryBtn,
                  (countdown > 0 || sending || verifying) && { opacity: 0.6 },
                ]}
                accessibilityRole="button"
              >
                {sending ? (
                  <ActivityIndicator size="small" color="#164521" />
                ) : (
                  <Text style={[styles.secondaryBtnText, isTamil && styles.tamilBold]}>
                    {countdown > 0 ? `${ac.resendCode} (${countdown}s)` : ac.sendCodeBtn}
                  </Text>
                )}
              </Pressable>

              {otpRequested && (
                <View style={styles.otpSection}>
                  <OTPInput value={otp} onChange={setOtp} />
                  <Pressable
                    onPress={() => {
                      void handleVerify();
                    }}
                    disabled={otp.length < 6 || verifying || sending}
                    style={[
                      styles.primaryBtn,
                      (otp.length < 6 || verifying || sending) && styles.disabledBtn,
                    ]}
                    accessibilityRole="button"
                  >
                    {verifying ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <Text style={[styles.primaryBtnText, isTamil && styles.tamilBold]}>
                        {ac.verifyEmailBtn}
                      </Text>
                    )}
                  </Pressable>
                </View>
              )}
            </>
          )}
        </View>
      </ScrollView>

      {toastMessage && (
        <View
          pointerEvents="none"
          style={[styles.toastWrap, { bottom: Math.max(insets.bottom, 16) + 12 }]}
        >
          <View style={styles.toastCard}>
            <Text style={[styles.toastText, isTamil && styles.tamilBody]}>{toastMessage}</Text>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F6F8F4' },
  scroll: { flex: 1 },
  scrollContent: { flexGrow: 1 },
  body: { paddingHorizontal: 16, paddingTop: 4, gap: 14 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 18,
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: '#E6ECE3',
  },
  iconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#EDF6E5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emailVal: { fontFamily: 'Sora_700Bold', fontSize: 15, color: '#142A10', textAlign: 'center' },
  desc: { fontFamily: 'Manrope_500Medium', fontSize: 12.5, color: '#536052', textAlign: 'center', lineHeight: 18 },
  errorBanner: {
    backgroundColor: '#FEE2E2',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  errorBannerText: { fontFamily: 'Manrope_600SemiBold', fontSize: 12.5, color: '#991B1B', textAlign: 'center' },
  secondaryBtn: {
    backgroundColor: '#EDF6E5',
    borderWidth: 1,
    borderColor: '#08752B',
    minHeight: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: { fontFamily: 'Manrope_700Bold', fontSize: 14, color: '#164521' },
  otpSection: { gap: 14 },
  primaryBtn: {
    backgroundColor: '#08752B',
    minHeight: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabledBtn: { opacity: 0.5 },
  primaryBtnText: { fontFamily: 'Sora_700Bold', fontSize: 14.5, color: '#FFFFFF' },
  toastWrap: { position: 'absolute', left: 16, right: 16, alignItems: 'center' },
  toastCard: { backgroundColor: '#142A10', paddingHorizontal: 14, paddingVertical: 11, borderRadius: 12 },
  toastText: { fontFamily: 'Manrope_600SemiBold', fontSize: 12.5, color: '#FFFFFF', textAlign: 'center' },
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
  tamilBody: { fontFamily: 'NotoSansTamil_500Medium' },
});
