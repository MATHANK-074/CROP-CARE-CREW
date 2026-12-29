import React, { useEffect, useState } from 'react';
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
import { useLanguage } from '../../hooks';
import { getTwoStepVerificationStatus } from '../../services/accountSecurityService';
import {
  SecurityHeader,
  SecurityInfoCard,
  ShieldCheckIcon,
} from '../../components/profile/security/AccountSecurityShared';

export default function TwoStepVerificationScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { language, t } = useLanguage();
  const isTamil = language === 'ta';
  const ac = t.accountSecurity;

  const twoStep = getTwoStepVerificationStatus();
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!toastMessage) return undefined;
    const timer = setTimeout(() => setToastMessage(null), 3000);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  const statusText =
    twoStep.status === 'enabled'
      ? ac.twoStepEnabled
      : twoStep.status === 'disabled'
        ? ac.twoStepDisabled
        : ac.statusUnavailable;

  const methodName = (id: 'authenticator' | 'email_otp' | 'sms_otp') => {
    if (id === 'authenticator') return ac.twoStepMethodAuthenticator;
    if (id === 'email_otp') return ac.twoStepMethodEmail;
    return ac.twoStepMethodSms;
  };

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
          title={ac.twoStepTitle}
          subtitle={ac.twoStepSubtitle}
          onBack={handleBack}
        />

        <View style={styles.body}>
          <View style={styles.heroCard}>
            <View style={styles.iconCircle}>
              <ShieldCheckIcon size={28} color="#A3D95C" />
            </View>
            <Text style={[styles.heroTitle, isTamil && styles.tamilBold]}>
              {ac.twoStepTitle}
            </Text>
            <View style={styles.statusPill}>
              <Text style={[styles.statusPillText, isTamil && styles.tamilBold]}>
                {statusText}
              </Text>
            </View>
            <Text style={[styles.heroDesc, isTamil && styles.tamilBody]}>
              {isTamil
                ? 'தற்போதைய முன்மாதிரியில் இரு-படி சரிபார்ப்பு கிடைக்கவில்லை.'
                : 'Two-step verification is not available in the current prototype.'}
            </Text>
          </View>

          <View style={styles.card}>
            {twoStep.supportedMethods.map((m, idx) => (
              <React.Fragment key={m.id}>
                {idx > 0 && <View style={styles.divider} />}
                <View style={styles.methodRow}>
                  <Text style={[styles.methodTitle, isTamil && styles.tamilBold]}>
                    {methodName(m.id)}
                  </Text>
                  <View style={styles.neutralPill}>
                    <Text style={[styles.neutralPillText, isTamil && styles.tamilBold]}>
                      {ac.statusUnavailable}
                    </Text>
                  </View>
                </View>
              </React.Fragment>
            ))}
          </View>

          <Pressable
            onPress={() => setToastMessage(ac.backendPendingNotice)}
            style={styles.primaryBtn}
            accessibilityRole="button"
          >
            <Text style={[styles.primaryBtnText, isTamil && styles.tamilBold]}>
              {ac.twoStepSetupBtn}
            </Text>
          </Pressable>

          <SecurityInfoCard
            title={ac.twoStepTitle}
            description={ac.twoStepPlannedNote}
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
  heroCard: {
    backgroundColor: '#142A10',
    borderRadius: 18,
    padding: 18,
    alignItems: 'center',
    gap: 8,
  },
  iconCircle: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: 'rgba(163, 217, 92, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTitle: { fontFamily: 'Sora_700Bold', fontSize: 16, color: '#FFFFFF', textAlign: 'center' },
  statusPill: { backgroundColor: 'rgba(255,255,255,0.14)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  statusPillText: { fontFamily: 'Manrope_700Bold', fontSize: 11.5, color: '#E2E8F0' },
  heroDesc: { fontFamily: 'Manrope_500Medium', fontSize: 12.5, color: '#CBD5E1', textAlign: 'center', lineHeight: 18 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: '#E6ECE3',
  },
  methodRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 13,
    gap: 10,
  },
  methodTitle: { fontFamily: 'Manrope_700Bold', fontSize: 14, color: '#142A10', flex: 1 },
  neutralPill: { backgroundColor: '#F1F5F9', paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999 },
  neutralPillText: { fontFamily: 'Manrope_700Bold', fontSize: 11, color: '#475569' },
  divider: { height: 1, backgroundColor: '#EEF2EC' },
  primaryBtn: {
    backgroundColor: '#08752B',
    minHeight: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: { fontFamily: 'Sora_700Bold', fontSize: 14.5, color: '#FFFFFF' },
  toastWrap: { position: 'absolute', left: 16, right: 16, alignItems: 'center' },
  toastCard: { backgroundColor: '#142A10', paddingHorizontal: 14, paddingVertical: 11, borderRadius: 12 },
  toastText: { fontFamily: 'Manrope_600SemiBold', fontSize: 12.5, color: '#FFFFFF', textAlign: 'center' },
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
  tamilBody: { fontFamily: 'NotoSansTamil_500Medium' },
});
