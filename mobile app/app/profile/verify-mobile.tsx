import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth, useLanguage } from '../../hooks';
import { useFarm } from '../../context/FarmContext';
import { getMobileVerificationStatus } from '../../services/accountSecurityService';
import {
  OTPInput,
  PhoneIcon,
  SecurityHeader,
  VerificationStatusBadge,
} from '../../components/profile/security/AccountSecurityShared';

export default function VerifyMobileScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { session } = useAuth();
  const { isOnline } = useFarm();
  const { language, t } = useLanguage();
  const isTamil = language === 'ta';
  const ac = t.accountSecurity;

  const mobileState = getMobileVerificationStatus(session?.user);
  const [countryCode] = useState('+91');
  const [phoneInput, setPhoneInput] = useState(
    mobileState.phone ? mobileState.phone.replace(/^\+91/, '').replace(/\D/g, '').slice(-10) : ''
  );
  const [otpRequested, setOtpRequested] = useState(false);
  const [otp, setOtp] = useState('');
  const [countdown, setCountdown] = useState(0);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const isValidIndiaMobile = /^\d{10}$/.test(phoneInput.trim());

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
    if (router.canGoBack()) router.back();
    else router.replace('/profile/account-security');
  };

  const handleSendOtp = () => {
    if (!isValidIndiaMobile) return;
    if (!isOnline) {
      setToastMessage(ac.offlineActionNotice);
      return;
    }
    setOtpRequested(true);
    setCountdown(30);
    setToastMessage(ac.backendPendingNotice);
  };

  const handleVerifyOtp = () => {
    if (!isOnline) {
      setToastMessage(ac.offlineActionNotice);
      return;
    }
    setToastMessage(ac.backendPendingNotice);
  };

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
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
          title={ac.verifyMobileTitle}
          subtitle={ac.verifyMobileSubtitle}
          onBack={handleBack}
        />

        <View style={styles.body}>
          <View style={styles.card}>
            <View style={styles.iconCircle}>
              <PhoneIcon size={26} color="#164521" />
            </View>
            <VerificationStatusBadge
              status={mobileState.status}
              labels={{
                verified: ac.verified,
                notVerified: ac.notVerified,
                pending: ac.verificationPending,
                unavailable: ac.statusUnavailable,
              }}
              isTamil={isTamil}
            />
            <Text style={[{ fontFamily: 'Manrope_500Medium', fontSize: 12.5, color: '#536052', textAlign: 'center' }, isTamil && styles.tamilBody]}>
              {isTamil
                ? 'தற்போதைய முன்மாதிரியில் மொபைல் SMS சரிபார்ப்பு கிடைக்கவில்லை.'
                : 'Mobile SMS verification is not available in the current prototype.'}
            </Text>
          </View>

          <View style={styles.inputSection}>
            <Text style={[styles.label, isTamil && styles.tamilBold]}>
              {ac.mobileInputLabel}
            </Text>
            <View style={styles.phoneRow}>
              <View style={styles.countryBox}>
                <Text style={styles.countryText}>{countryCode}</Text>
              </View>
              <TextInput
                value={phoneInput}
                onChangeText={(txt) => setPhoneInput(txt.replace(/\D/g, '').slice(0, 10))}
                placeholder={ac.mobileInputPlaceholder}
                placeholderTextColor="#64748B"
                keyboardType="phone-pad"
                maxLength={10}
                editable={!otpRequested}
                style={[styles.phoneInput, isTamil && styles.tamilBody]}
              />
            </View>
            {phoneInput.length > 0 && !isValidIndiaMobile && (
              <Text style={[styles.errorText, isTamil && styles.tamilBody]}>
                {ac.mobileValidationError}
              </Text>
            )}
          </View>

          {!otpRequested ? (
            <Pressable
              onPress={handleSendOtp}
              disabled={!isValidIndiaMobile}
              style={[styles.primaryBtn, !isValidIndiaMobile && styles.disabledBtn]}
              accessibilityRole="button"
            >
              <Text style={[styles.primaryBtnText, isTamil && styles.tamilBold]}>
                {ac.sendOtpBtn}
              </Text>
            </Pressable>
          ) : (
            <View style={{ gap: 12 }}>
              <OTPInput value={otp} onChange={setOtp} />
              <Pressable
                onPress={handleVerifyOtp}
                disabled={otp.length < 6}
                style={[styles.primaryBtn, otp.length < 6 && styles.disabledBtn]}
                accessibilityRole="button"
              >
                <Text style={[styles.primaryBtnText, isTamil && styles.tamilBold]}>
                  {ac.verifyAction}
                </Text>
              </Pressable>
              <View style={styles.rowActions}>
                <Pressable
                  onPress={() => {
                    setOtpRequested(false);
                    setOtp('');
                  }}
                  style={styles.linkBtn}
                >
                  <Text style={[styles.linkBtnText, isTamil && styles.tamilBold]}>
                    {ac.editNumberBtn}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={handleSendOtp}
                  disabled={countdown > 0}
                  style={styles.linkBtn}
                >
                  <Text style={[styles.linkBtnText, isTamil && styles.tamilBold]}>
                    {countdown > 0 ? `${ac.resendCode} (${countdown}s)` : ac.resendCode}
                  </Text>
                </Pressable>
              </View>
            </View>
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
    </KeyboardAvoidingView>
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
    padding: 16,
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: '#E6ECE3',
  },
  iconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#EDF6E5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  inputSection: { gap: 6 },
  label: { fontFamily: 'Manrope_700Bold', fontSize: 13, color: '#142A10' },
  phoneRow: { flexDirection: 'row', gap: 8 },
  countryBox: {
    backgroundColor: '#EDF6E5',
    borderWidth: 1,
    borderColor: '#DCE5D7',
    borderRadius: 12,
    paddingHorizontal: 14,
    justifyContent: 'center',
    minHeight: 48,
  },
  countryText: { fontFamily: 'Sora_700Bold', fontSize: 14, color: '#142A10' },
  phoneInput: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DCE5D7',
    borderRadius: 12,
    paddingHorizontal: 12,
    minHeight: 48,
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 15,
    color: '#142A10',
  },
  errorText: { fontFamily: 'Manrope_500Medium', fontSize: 11.5, color: '#DC2626' },
  primaryBtn: {
    backgroundColor: '#08752B',
    minHeight: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabledBtn: { opacity: 0.5 },
  primaryBtnText: { fontFamily: 'Sora_700Bold', fontSize: 14.5, color: '#FFFFFF' },
  rowActions: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 4 },
  linkBtn: { paddingVertical: 8 },
  linkBtnText: { fontFamily: 'Manrope_700Bold', fontSize: 13, color: '#08752B' },
  toastWrap: { position: 'absolute', left: 16, right: 16, alignItems: 'center' },
  toastCard: { backgroundColor: '#142A10', paddingHorizontal: 14, paddingVertical: 11, borderRadius: 12 },
  toastText: { fontFamily: 'Manrope_600SemiBold', fontSize: 12.5, color: '#FFFFFF', textAlign: 'center' },
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
  tamilBody: { fontFamily: 'NotoSansTamil_500Medium' },
});
