import React, { useState } from 'react';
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
import { useLanguage } from '../hooks';
import {
  localizeSecurityError,
  MIN_BACKEND_PASSWORD_LENGTH,
  resetPasswordWithToken,
} from '../services/accountSecurityService';
import {
  PasswordInput,
  PasswordStrengthIndicator,
  SecurityHeader,
} from '../components/profile/security/AccountSecurityShared';

export default function ResetPasswordScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ resetToken?: string; totalSteps?: string }>();
  const { language, t } = useLanguage();
  const isTamil = language === 'ta';
  const ac = t.accountSecurity;

  const resetToken = String(params.resetToken || '').trim();
  const totalSteps = params.totalSteps === '4' ? '4' : '3';
  const currentStep = totalSteps === '3' ? '2' : '3';
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  const minLenOk = newPassword.length >= MIN_BACKEND_PASSWORD_LENGTH;
  const matchOk = Boolean(newPassword && confirmPassword && newPassword === confirmPassword);

  const handleBack = () => {
    setNewPassword('');
    setConfirmPassword('');
    router.replace('/forgot-password');
  };

  const handleResetPassword = async () => {
    if (!resetToken) {
      setErrorText(localizeSecurityError('RESET_TOKEN_INVALID', undefined, isTamil));
      return;
    }
    if (!minLenOk || !matchOk || submitting) return;
    setSubmitting(true);
    setErrorText(null);
    try {
      const res = await resetPasswordWithToken(resetToken, newPassword, confirmPassword);
      if (!res.ok) {
        setErrorText(localizeSecurityError(res.code, res.message, isTamil));
        return;
      }
      setNewPassword('');
      setConfirmPassword('');
      router.replace({
        pathname: '/password-reset-success',
        params: { totalSteps },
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
          title={ac.resetPasswordTitle}
          subtitle={ac.resetPasswordSubtitle}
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

          <View style={styles.card}>
            <PasswordInput
              label={ac.newPassword}
              value={newPassword}
              onChangeText={(val) => {
                setNewPassword(val);
                if (errorText) setErrorText(null);
              }}
              placeholder={ac.newPassword}
              errorText={newPassword.length > 0 && !minLenOk ? ac.passwordReqMin : null}
              showLabel={ac.show}
              hideLabel={ac.hide}
              isTamil={isTamil}
            />

            <PasswordStrengthIndicator
              password={newPassword}
              labels={{
                title: ac.strengthTitle,
                weak: ac.strengthWeak,
                fair: ac.strengthFair,
                strong: ac.strengthStrong,
              }}
              isTamil={isTamil}
            />

            <PasswordInput
              label={ac.confirmPassword}
              value={confirmPassword}
              onChangeText={(val) => {
                setConfirmPassword(val);
                if (errorText) setErrorText(null);
              }}
              placeholder={ac.confirmPassword}
              errorText={confirmPassword.length > 0 && !matchOk ? ac.passwordReqMatch : null}
              showLabel={ac.show}
              hideLabel={ac.hide}
              isTamil={isTamil}
            />

            <Pressable
              onPress={() => {
                void handleResetPassword();
              }}
              disabled={!minLenOk || !matchOk || !resetToken || submitting}
              accessibilityRole="button"
              accessibilityLabel={ac.updatePasswordBtn}
              style={[
                styles.primaryBtn,
                (!minLenOk || !matchOk || !resetToken || submitting) && styles.disabledBtn,
              ]}
            >
              {submitting ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={[styles.primaryBtnText, isTamil && styles.tamilBold]}>
                  {ac.updatePasswordBtn}
                </Text>
              )}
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
