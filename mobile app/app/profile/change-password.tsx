import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth, useLanguage } from '../../hooks';
import { useFarm } from '../../context/FarmContext';
import {
  MIN_BACKEND_PASSWORD_LENGTH,
  changePasswordApi,
  localizeSecurityError,
} from '../../services/accountSecurityService';
import {
  KeyIcon,
  PasswordInput,
  PasswordStrengthIndicator,
  SecurityHeader,
} from '../../components/profile/security/AccountSecurityShared';

export default function ChangePasswordScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { session } = useAuth();
  const { isOnline } = useFarm();
  const { language, t } = useLanguage();
  const isTamil = language === 'ta';
  const ac = t.accountSecurity;

  // Ephemeral in-memory only; never persisted to AsyncStorage, SQLite, or logs
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useFocusEffect(
    React.useCallback(() => {
      return () => {
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
      };
    }, [])
  );

  useEffect(() => {
    if (!toastMessage) return undefined;
    const timer = setTimeout(() => setToastMessage(null), 3000);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  const minLenOk = newPassword.length >= MIN_BACKEND_PASSWORD_LENGTH;
  const diffOk = Boolean(currentPassword && newPassword && newPassword !== currentPassword);
  const matchOk = Boolean(newPassword && confirmPassword && newPassword === confirmPassword);
  const formValid = Boolean(currentPassword) && minLenOk && diffOk && matchOk;

  const newErr =
    newPassword.length > 0 && !minLenOk
      ? ac.passwordReqMin
      : newPassword.length > 0 && currentPassword.length > 0 && !diffOk
        ? ac.passwordReqDiff
        : null;
  const confirmErr = confirmPassword.length > 0 && !matchOk ? ac.passwordReqMatch : null;

  const handleBack = () => {
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    if (router.canGoBack()) router.back();
    else router.replace('/profile/account-security');
  };

  const handleSubmit = async () => {
    if (!formValid || !session || submitting) return;
    if (!isOnline) {
      setToastMessage(ac.offlineActionNotice);
      return;
    }
    setSubmitting(true);
    try {
      const res = await changePasswordApi(session, currentPassword, newPassword);
      if (res.ok) {
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
        setToastMessage(
          isTamil ? 'கடவுச்சொல் வெற்றிகரமாக மாற்றப்பட்டது.' : 'Password changed successfully.'
        );
      } else {
        setToastMessage(
          localizeSecurityError(res.data?.code, res.message, isTamil)
        );
      }
    } finally {
      setSubmitting(false);
    }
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
          title={ac.changePasswordTitle}
          subtitle={ac.changePasswordSubtitle}
          onBack={handleBack}
        />

        <View style={styles.body}>
          <View style={styles.infoBanner}>
            <KeyIcon size={18} color="#164521" />
            <Text style={[styles.infoBannerText, isTamil && styles.tamilBody]}>
              {ac.providerNoPasswordNote}
            </Text>
          </View>

          <PasswordInput
            label={ac.currentPassword}
            value={currentPassword}
            onChangeText={setCurrentPassword}
            placeholder={ac.currentPassword}
            showLabel={ac.show}
            hideLabel={ac.hide}
            isTamil={isTamil}
          />

          <PasswordInput
            label={ac.newPassword}
            value={newPassword}
            onChangeText={setNewPassword}
            placeholder={ac.newPassword}
            errorText={newErr}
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
            onChangeText={setConfirmPassword}
            placeholder={ac.confirmPassword}
            errorText={confirmErr}
            showLabel={ac.show}
            hideLabel={ac.hide}
            isTamil={isTamil}
          />

          <View style={styles.reqsCard}>
            <Text style={[styles.reqItem, minLenOk && styles.reqOk, isTamil && styles.tamilBody]}>
              {`• ${ac.passwordReqMin}`}
            </Text>
            <Text style={[styles.reqItem, diffOk && styles.reqOk, isTamil && styles.tamilBody]}>
              {`• ${ac.passwordReqDiff}`}
            </Text>
            <Text style={[styles.reqItem, matchOk && styles.reqOk, isTamil && styles.tamilBody]}>
              {`• ${ac.passwordReqMatch}`}
            </Text>
          </View>

          <Pressable
            onPress={() => {
              void handleSubmit();
            }}
            disabled={!formValid || submitting}
            style={[styles.primaryBtn, (!formValid || submitting) && styles.disabledBtn]}
            accessibilityRole="button"
          >
            <Text style={[styles.primaryBtnText, isTamil && styles.tamilBold]}>
              {ac.updatePasswordBtn}
            </Text>
          </Pressable>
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
  body: { paddingHorizontal: 16, paddingTop: 4, gap: 12 },
  infoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#EDF6E5',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#D6EAC5',
  },
  infoBannerText: { flex: 1, fontFamily: 'Manrope_500Medium', fontSize: 12, color: '#3F523D', lineHeight: 17 },
  reqsCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 12,
    gap: 4,
    borderWidth: 1,
    borderColor: '#E6ECE3',
  },
  reqItem: { fontFamily: 'Manrope_500Medium', fontSize: 12, color: '#64748B' },
  reqOk: { color: '#08752B', fontFamily: 'Manrope_700Bold' },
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
  toastWrap: { position: 'absolute', left: 16, right: 16, alignItems: 'center' },
  toastCard: { backgroundColor: '#142A10', paddingHorizontal: 14, paddingVertical: 11, borderRadius: 12 },
  toastText: { fontFamily: 'Manrope_600SemiBold', fontSize: 12.5, color: '#FFFFFF', textAlign: 'center' },
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
  tamilBody: { fontFamily: 'NotoSansTamil_500Medium' },
});
