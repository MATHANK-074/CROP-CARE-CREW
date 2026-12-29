import React, { useCallback, useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path, Rect } from 'react-native-svg';
import { useAuth, useLanguage } from '../../hooks';
import { useFarm } from '../../context/FarmContext';
import {
  fetchAccountSecurityOverview,
  getAccountSecurityOverview,
  revokeOtherSessionsApi,
} from '../../services/accountSecurityService';
import type { AccountSecurityOverview } from '../../types/accountSecurity';
import {
  HistoryIcon,
  KeyIcon,
  LinkIcon,
  MailIcon,
  PhoneIcon,
  SecurityActionRow,
  SecurityHeader,
  SecurityInfoCard,
  SecuritySection,
  ShieldCheckIcon,
  SmartphoneIcon,
  VerificationStatusBadge,
} from '../../components/profile/security/AccountSecurityShared';

function ShieldLockIcon({ size = 18, color = '#164521' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 3L4 6.5V11.8C4 16.6 7.4 20.9 12 22C16.6 20.9 20 16.6 20 11.8V6.5L12 3Z"
        stroke={color}
        strokeWidth={1.9}
        strokeLinejoin="round"
      />
      <Rect x={9.5} y={11} width={5} height={4.5} rx={1} stroke={color} strokeWidth={1.6} />
      <Path d="M10.5 11V9.8A1.5 1.5 0 0 1 13.5 9.8V11" stroke={color} strokeWidth={1.6} />
    </Svg>
  );
}

function RecoveryIcon({ size = 18, color = '#164521' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 21C16.97 21 21 16.97 21 12C21 7.03 16.97 3 12 3C7.03 3 3 7.03 3 12C3 16.97 7.03 21 12 21Z"
        stroke={color}
        strokeWidth={1.9}
      />
      <Path d="M12 8V12M12 16H12.01" stroke={color} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

function SignOutIcon({ size = 18, color = '#B91C1C' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M9 21H5C3.9 21 3 20.1 3 19V5C3 3.9 3.9 3 5 3H9M16 17L21 12L16 7M21 12H9"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export default function AccountSecurityScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { session } = useAuth();
  const { isOnline } = useFarm();
  const { language, t } = useLanguage();
  const isTamil = language === 'ta';
  const ac = t.accountSecurity;

  const [showSignOutModal, setShowSignOutModal] = useState(false);
  const [revokingOthers, setRevokingOthers] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [overview, setOverview] = useState<AccountSecurityOverview>(() =>
    getAccountSecurityOverview(session)
  );

  const loadOverview = useCallback(() => {
    if (!session) return;
    fetchAccountSecurityOverview(session)
      .then((live) => {
        if (live) setOverview(live);
      })
      .catch(() => {});
  }, [session]);

  useFocusEffect(
    useCallback(() => {
      loadOverview();
    }, [loadOverview])
  );

  const handleConfirmRevokeOthers = async () => {
    setShowSignOutModal(false);
    if (!session || revokingOthers) return;
    if (!isOnline) {
      setToastMessage(ac.offlineActionNotice);
      return;
    }
    setRevokingOthers(true);
    try {
      const res = await revokeOtherSessionsApi(session);
      if (res.ok) {
        setToastMessage(
          isTamil ? 'பிற சாதனங்களிலிருந்து வெளியேறியது.' : 'Other devices signed out successfully.'
        );
        loadOverview();
      } else {
        setToastMessage(res.message || ac.backendPendingNotice);
      }
    } finally {
      setRevokingOthers(false);
    }
  };

  useEffect(() => {
    if (!toastMessage) return undefined;
    const timer = setTimeout(() => setToastMessage(null), 3000);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  const protectionLabel =
    overview.protectionStatus === 'protected'
      ? ac.statusProtected
      : overview.protectionStatus === 'verification_required'
        ? ac.statusVerificationRequired
        : ac.statusUnavailable;

  const verificationLabels = {
    verified: ac.verified,
    notVerified: ac.notVerified,
    pending: ac.verificationPending,
    unavailable: ac.statusUnavailable,
  };

  const methodsPillText =
    overview.connectedMethodsCount === null
      ? ac.statusUnavailable
      : overview.connectedMethodsCount === 1
        ? ac.methodsCountOne
        : ac.methodsCountMany.replace('{{count}}', String(overview.connectedMethodsCount));

  const twoStepLabel =
    overview.twoStepStatus === 'enabled'
      ? ac.twoStepEnabled
      : overview.twoStepStatus === 'disabled'
        ? ac.twoStepDisabled
        : ac.statusUnavailable;

  const handleBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/profile');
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
        <SecurityHeader title={ac.title} subtitle={ac.subtitle} onBack={handleBack} />

        <View style={styles.body}>
          {/* Forest-Green Account Protection Summary Card */}
          <View style={styles.heroCard}>
            <View style={styles.heroTop}>
              <View style={styles.heroIconWrap}>
                <ShieldCheckIcon size={22} color="#A3D95C" />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={[styles.heroTitle, isTamil && styles.tamilBold]}>
                  {ac.protectionTitle}
                </Text>
                <Text style={[styles.heroDesc, isTamil && styles.tamilBody]}>
                  {ac.protectionDesc}
                </Text>
              </View>
            </View>

            <View style={styles.heroFooter}>
              <Text style={[styles.heroFooterLabel, isTamil && styles.tamilBody]}>
                {ac.verificationStatusLabel}
              </Text>
              <View style={styles.heroStatusPill}>
                <Text style={[styles.heroStatusText, isTamil && styles.tamilBold]}>
                  {protectionLabel}
                </Text>
              </View>
            </View>
          </View>

          {/* Account Verification */}
          <SecuritySection title={ac.sectionVerification} isTamil={isTamil}>
            <Pressable
              onPress={() => router.push('/profile/verify-email' as any)}
              style={styles.verifRow}
              accessibilityRole="button"
            >
              <View style={styles.iconBox}>
                <MailIcon size={18} color="#164521" />
              </View>
              <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
                <Text style={[styles.rowTitle, isTamil && styles.tamilBold]}>
                  {ac.emailAddress}
                </Text>
                <Text style={styles.rowSubVal} numberOfLines={1}>
                  {overview.emailVerification.email || ac.statusUnavailable}
                </Text>
                <View style={{ alignSelf: 'flex-start' }}>
                  <VerificationStatusBadge
                    status={overview.emailVerification.status}
                    labels={verificationLabels}
                    isTamil={isTamil}
                  />
                </View>
              </View>
              {overview.emailVerification.status !== 'verified' && (
                <View style={styles.outlineBtn}>
                  <Text style={[styles.outlineBtnText, isTamil && styles.tamilBold]}>
                    {ac.verifyAction}
                  </Text>
                </View>
              )}
            </Pressable>

            <View style={styles.divider} />

            <Pressable
              onPress={() => router.push('/profile/verify-mobile' as any)}
              style={styles.verifRow}
              accessibilityRole="button"
            >
              <View style={styles.iconBox}>
                <PhoneIcon size={18} color="#164521" />
              </View>
              <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
                <Text style={[styles.rowTitle, isTamil && styles.tamilBold]}>
                  {ac.mobileNumber}
                </Text>
                <Text style={[styles.rowSubVal, isTamil && styles.tamilBody]} numberOfLines={1}>
                  {overview.mobileVerification.maskedPhone || ac.mobileNotAdded}
                </Text>
                <View style={{ alignSelf: 'flex-start' }}>
                  <VerificationStatusBadge
                    status={overview.mobileVerification.status}
                    labels={verificationLabels}
                    isTamil={isTamil}
                  />
                </View>
              </View>
              <View style={styles.outlineBtn}>
                <Text style={[styles.outlineBtnText, isTamil && styles.tamilBold]}>
                  {overview.mobileVerification.hasPhone ? ac.verifyAction : ac.addAction}
                </Text>
              </View>
            </Pressable>
          </SecuritySection>

          {/* Sign-in & Authentication */}
          <SecuritySection title={ac.sectionSignInAuth} isTamil={isTamil}>
            <SecurityActionRow
              icon={<KeyIcon size={18} color="#164521" />}
              title={ac.changePassword}
              subtitle={ac.changePasswordDesc}
              onPress={() => router.push('/profile/change-password' as any)}
              isTamil={isTamil}
            />
            <SecurityActionRow
              icon={<LinkIcon size={18} color="#164521" />}
              title={ac.connectedMethods}
              subtitle={ac.connectedMethodsDesc}
              rightBadge={
                <View style={styles.greenPill}>
                  <Text style={[styles.greenPillText, isTamil && styles.tamilBold]}>
                    {methodsPillText}
                  </Text>
                </View>
              }
              onPress={() => router.push('/profile/sign-in-methods' as any)}
              isTamil={isTamil}
            />
            <SecurityActionRow
              icon={<ShieldLockIcon size={18} color="#164521" />}
              title={ac.twoStepVerification}
              subtitle={ac.twoStepDesc}
              rightBadge={
                <View style={styles.neutralPill}>
                  <Text style={[styles.neutralPillText, isTamil && styles.tamilBold]}>
                    {twoStepLabel}
                  </Text>
                </View>
              }
              onPress={() => router.push('/profile/two-step-verification' as any)}
              showDivider={false}
              isTamil={isTamil}
            />
          </SecuritySection>

          {/* Devices & Activity */}
          <SecuritySection title={ac.sectionDevicesActivity} isTamil={isTamil}>
            <SecurityActionRow
              icon={<SmartphoneIcon size={18} color="#164521" />}
              title={ac.activeSessions}
              subtitle={ac.activeSessionsDesc}
              rightBadge={
                <View style={styles.neutralPill}>
                  <Text style={[styles.neutralPillText, isTamil && styles.tamilBold]}>
                    {overview.activeSessionsCount !== null
                      ? String(overview.activeSessionsCount)
                      : ac.statusUnavailable}
                  </Text>
                </View>
              }
              onPress={() => router.push('/profile/active-sessions' as any)}
              isTamil={isTamil}
            />
            <SecurityActionRow
              icon={<HistoryIcon size={18} color="#164521" />}
              title={ac.securityActivity}
              subtitle={ac.securityActivityDesc}
              onPress={() => router.push('/profile/security-activity' as any)}
              isTamil={isTamil}
            />
            <SecurityActionRow
              icon={<RecoveryIcon size={18} color="#164521" />}
              title={ac.accountRecovery}
              subtitle={ac.accountRecoveryDesc}
              onPress={() => router.push('/profile/account-recovery' as any)}
              showDivider={false}
              isTamil={isTamil}
            />
          </SecuritySection>

          {/* Sign Out from Other Devices */}
          <Pressable
            onPress={() => setShowSignOutModal(true)}
            style={styles.dangerCard}
            accessibilityRole="button"
          >
            <SignOutIcon size={18} color="#B91C1C" />
            <Text style={[styles.dangerText, isTamil && styles.tamilBold]}>
              {ac.signOutOthers}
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

      {/* Sign Out from Other Devices Confirmation Modal */}
      <Modal
        visible={showSignOutModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowSignOutModal(false)}
      >
        <View style={styles.dialogBackdrop}>
          <View style={styles.dialogCard}>
            <Text style={[styles.dialogTitle, isTamil && styles.tamilBold]}>
              {ac.signOutOthersTitle}
            </Text>
            <Text style={[styles.dialogDesc, isTamil && styles.tamilBody]}>
              {ac.signOutOthersDesc}
            </Text>
            <View style={styles.dialogActions}>
              <Pressable onPress={() => setShowSignOutModal(false)} style={styles.dialogCancelBtn}>
                <Text style={[styles.dialogCancelText, isTamil && styles.tamilBold]}>
                  {ac.cancel}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  void handleConfirmRevokeOthers();
                }}
                style={styles.dialogDangerBtn}
              >
                <Text style={[styles.dialogDangerText, isTamil && styles.tamilBold]}>
                  {ac.signOutOthersConfirm}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F6F8F4' },
  scroll: { flex: 1 },
  scrollContent: { flexGrow: 1 },
  body: { paddingHorizontal: 16, paddingTop: 4, gap: 12 },
  heroCard: { backgroundColor: '#142A10', borderRadius: 18, padding: 16, gap: 12 },
  heroTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  heroIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: 'rgba(163, 217, 92, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTitle: { fontFamily: 'Sora_700Bold', fontSize: 16, color: '#FFFFFF' },
  heroDesc: { fontFamily: 'Manrope_500Medium', fontSize: 12.5, color: '#CBD5E1', marginTop: 3, lineHeight: 17 },
  heroFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.12)',
  },
  heroFooterLabel: { fontFamily: 'Manrope_500Medium', fontSize: 12, color: '#E2E8F0' },
  heroStatusPill: {
    backgroundColor: 'rgba(253, 230, 138, 0.2)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  heroStatusText: { fontFamily: 'Manrope_700Bold', fontSize: 11.5, color: '#FEF3C7' },
  verifRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: '#EDF6E5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTitle: { fontFamily: 'Manrope_700Bold', fontSize: 14, color: '#142A10' },
  rowSubVal: { fontFamily: 'Manrope_500Medium', fontSize: 12.5, color: '#536052' },
  outlineBtn: {
    borderWidth: 1,
    borderColor: '#164521',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 7,
    minHeight: 36,
    justifyContent: 'center',
  },
  outlineBtnText: { fontFamily: 'Manrope_700Bold', fontSize: 12, color: '#164521' },
  divider: { height: 1, backgroundColor: '#EEF2EC' },
  greenPill: { backgroundColor: '#EDF6E5', paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999 },
  greenPillText: { fontFamily: 'Manrope_700Bold', fontSize: 11, color: '#164521' },
  neutralPill: { backgroundColor: '#F1F5F9', paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999 },
  neutralPillText: { fontFamily: 'Manrope_700Bold', fontSize: 11, color: '#475569' },
  dangerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#FEE2E2',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 14,
    minHeight: 50,
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  dangerText: { fontFamily: 'Manrope_700Bold', fontSize: 14, color: '#B91C1C' },
  toastWrap: { position: 'absolute', left: 16, right: 16, alignItems: 'center' },
  toastCard: { backgroundColor: '#142A10', paddingHorizontal: 14, paddingVertical: 11, borderRadius: 12 },
  toastText: { fontFamily: 'Manrope_600SemiBold', fontSize: 12.5, color: '#FFFFFF', textAlign: 'center' },
  dialogBackdrop: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.5)', justifyContent: 'center', paddingHorizontal: 20 },
  dialogCard: { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 18, gap: 10 },
  dialogTitle: { fontFamily: 'Sora_700Bold', fontSize: 16, color: '#142A10' },
  dialogDesc: { fontFamily: 'Manrope_500Medium', fontSize: 13, color: '#536052', lineHeight: 19 },
  dialogActions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 8, marginTop: 6 },
  dialogCancelBtn: { paddingHorizontal: 12, paddingVertical: 10, borderRadius: 10, backgroundColor: '#F1F5F9' },
  dialogCancelText: { fontFamily: 'Manrope_700Bold', fontSize: 12.5, color: '#334155' },
  dialogDangerBtn: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 10, backgroundColor: '#B91C1C' },
  dialogDangerText: { fontFamily: 'Manrope_700Bold', fontSize: 12.5, color: '#FFFFFF' },
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
  tamilBody: { fontFamily: 'NotoSansTamil_500Medium' },
});
