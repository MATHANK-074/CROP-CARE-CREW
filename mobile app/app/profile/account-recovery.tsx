import React, { useEffect, useMemo, useState } from 'react';
import {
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
import {
  getAccountRecoveryMethods,
  localizeSecurityError,
  requestAuthenticatedPasswordResetOTP,
} from '../../services/accountSecurityService';
import {
  KeyIcon,
  MailIcon,
  PhoneIcon,
  SecurityHeader,
  SecurityInfoCard,
  ShieldCheckIcon,
} from '../../components/profile/security/AccountSecurityShared';

export default function AccountRecoveryScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { session } = useAuth();
  const { language, t } = useLanguage();
  const isTamil = language === 'ta';
  const ac = t.accountSecurity;
  const [requestingReset, setRequestingReset] = useState(false);
  const [recoveryError, setRecoveryError] = useState<string | null>(null);

  const handleAuthenticatedReset = async () => {
    if (!session?.token || requestingReset) return;
    setRequestingReset(true);
    setRecoveryError(null);
    try {
      const res = await requestAuthenticatedPasswordResetOTP(session);
      if (!res.ok) {
        setRecoveryError(localizeSecurityError(res.code, res.message, isTamil));
        return;
      }
      router.push({
        pathname: '/verify-reset-otp',
        params: {
          email: session.user?.email || '',
          maskedEmail: res.maskedEmail || '',
          cooldown: String(res.resendCooldownSeconds || 60),
          authenticated: '1',
          totalSteps: '3',
        },
      });
    } finally {
      setRequestingReset(false);
    }
  };

  const methods = useMemo(() => getAccountRecoveryMethods(session?.user), [session?.user]);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!toastMessage) return undefined;
    const timer = setTimeout(() => setToastMessage(null), 3000);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  const handleBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/profile/account-security');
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
        showsVerticalScrollIndicator={false}
      >
        <SecurityHeader
          title={ac.accountRecoveryTitle}
          subtitle={ac.accountRecoverySubtitle}
          onBack={handleBack}
        />

        <View style={styles.body}>
          <View style={styles.card}>
            {methods.map((m, idx) => {
              const title =
                m.id === 'recovery_email'
                  ? ac.recoveryEmailTitle
                  : m.id === 'recovery_mobile'
                    ? ac.recoveryMobileTitle
                    : ac.recoveryCodesTitle;
              const icon =
                m.id === 'recovery_email' ? (
                  <MailIcon size={18} color="#164521" />
                ) : m.id === 'recovery_mobile' ? (
                  <PhoneIcon size={18} color="#164521" />
                ) : (
                  <ShieldCheckIcon size={18} color="#164521" />
                );
              const val =
                m.status === 'available'
                  ? m.label
                  : m.status === 'not_configured'
                    ? ac.recoveryNotConfigured
                    : ac.statusUnavailable;

              return (
                <React.Fragment key={m.id}>
                  {idx > 0 && <View style={styles.divider} />}
                  <View style={styles.row}>
                    <View style={styles.iconBox}>{icon}</View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={[styles.rowTitle, isTamil && styles.tamilBold]}>
                        {title}
                      </Text>
                      <Text style={[styles.rowSub, isTamil && styles.tamilBody]} numberOfLines={1}>
                        {val}
                      </Text>
                    </View>
                  </View>
                </React.Fragment>
              );
            })}
          </View>

          {recoveryError ? (
            <View style={styles.errorBanner} accessibilityRole="alert">
              <Text style={[styles.errorBannerText, isTamil && styles.tamilBody]}>
                {recoveryError}
              </Text>
              <Pressable
                onPress={() => {
                  void handleAuthenticatedReset();
                }}
                disabled={requestingReset}
                accessibilityRole="button"
                style={styles.retryBtn}
              >
                <Text style={[styles.retryBtnText, isTamil && styles.tamilBold]}>
                  {ac.retryAction}
                </Text>
              </Pressable>
            </View>
          ) : null}

          <Pressable
            onPress={() => {
              void handleAuthenticatedReset();
            }}
            disabled={requestingReset}
            style={[styles.actionCard, requestingReset && { opacity: 0.6 }]}
            accessibilityRole="button"
          >
            <View style={styles.iconBox}>
              <KeyIcon size={18} color="#164521" />
            </View>
            <Text style={[styles.actionTitle, isTamil && styles.tamilBold]}>
              {ac.forgotPasswordAction}
            </Text>
          </Pressable>

          <SecurityInfoCard
            title={ac.safeTitle}
            description={ac.safeDesc}
            isTamil={isTamil}
          />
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
  body: { paddingHorizontal: 16, paddingTop: 4, gap: 12 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: '#E6ECE3',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: '#EDF6E5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTitle: { fontFamily: 'Manrope_700Bold', fontSize: 14, color: '#142A10' },
  rowSub: { fontFamily: 'Manrope_500Medium', fontSize: 12.5, color: '#536052', marginTop: 2 },
  divider: { height: 1, backgroundColor: '#EEF2EC' },
  actionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E6ECE3',
  },
  actionTitle: { fontFamily: 'Sora_700Bold', fontSize: 14, color: '#142A10' },
  errorBanner: {
    backgroundColor: '#FEE2E2',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#FECACA',
    gap: 8,
  },
  errorBannerText: { fontFamily: 'Manrope_600SemiBold', fontSize: 12.5, color: '#991B1B' },
  retryBtn: {
    alignSelf: 'flex-start',
    backgroundColor: '#991B1B',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  retryBtnText: { fontFamily: 'Manrope_700Bold', fontSize: 12, color: '#FFFFFF' },
  toastWrap: { position: 'absolute', left: 16, right: 16, alignItems: 'center' },
  toastCard: { backgroundColor: '#142A10', paddingHorizontal: 14, paddingVertical: 11, borderRadius: 12 },
  toastText: { fontFamily: 'Manrope_600SemiBold', fontSize: 12.5, color: '#FFFFFF', textAlign: 'center' },
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
  tamilBody: { fontFamily: 'NotoSansTamil_500Medium' },
});
