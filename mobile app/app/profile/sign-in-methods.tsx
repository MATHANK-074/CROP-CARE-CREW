import React, { useEffect, useMemo, useState } from 'react';
import {
  Modal,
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
import { getConnectedSignInMethods } from '../../services/accountSecurityService';
import {
  LinkIcon,
  SecurityHeader,
  SecurityInfoCard,
} from '../../components/profile/security/AccountSecurityShared';
import type { SignInMethod } from '../../types/accountSecurity';

export default function SignInMethodsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { session } = useAuth();
  const { language, t } = useLanguage();
  const isTamil = language === 'ta';
  const ac = t.accountSecurity;

  const methods = useMemo(() => getConnectedSignInMethods(session?.user), [session?.user]);
  const [confirmMethod, setConfirmMethod] = useState<SignInMethod | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!toastMessage) return undefined;
    const timer = setTimeout(() => setToastMessage(null), 3000);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  const methodTitle = (id: SignInMethod['id']) => {
    if (id === 'email_password') return ac.methodEmailPassword;
    if (id === 'google') return ac.methodGoogle;
    return ac.methodMobileOtp;
  };

  const statusBadge = (status: SignInMethod['status']) => {
    if (status === 'connected') return { label: ac.statusConnected, bg: '#EDF6E5', text: '#164521' };
    if (status === 'not_connected') return { label: ac.statusNotConnected, bg: '#FEF3C7', text: '#92400E' };
    if (status === 'not_supported') return { label: ac.statusNotSupported, bg: '#F1F5F9', text: '#475569' };
    return { label: ac.statusUnavailable, bg: '#F1F5F9', text: '#475569' };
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
          title={ac.signInMethodsTitle}
          subtitle={ac.signInMethodsSubtitle}
          onBack={handleBack}
        />

        <View style={styles.body}>
          <View style={styles.card}>
            {methods.map((method, idx) => {
              const badge = statusBadge(method.status);
              return (
                <React.Fragment key={method.id}>
                  {idx > 0 && <View style={styles.divider} />}
                  <View style={styles.row}>
                    <View style={styles.iconBox}>
                      <LinkIcon size={18} color="#164521" />
                    </View>
                    <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
                      <Text style={[styles.rowTitle, isTamil && styles.tamilBold]}>
                        {methodTitle(method.id)}
                      </Text>
                      {method.identifier ? (
                        <Text style={styles.rowSub} numberOfLines={1}>
                          {method.identifier}
                        </Text>
                      ) : null}
                      <View style={[styles.badge, { backgroundColor: badge.bg }]}>
                        <Text style={[styles.badgeText, { color: badge.text }, isTamil && styles.tamilBold]}>
                          {badge.label}
                        </Text>
                      </View>
                    </View>
                    {method.canDisconnect ? (
                      <Pressable
                        onPress={() => setConfirmMethod(method)}
                        style={styles.outlineBtn}
                        accessibilityRole="button"
                      >
                        <Text style={[styles.outlineBtnText, isTamil && styles.tamilBold]}>
                          {ac.disconnectAction}
                        </Text>
                      </Pressable>
                    ) : method.canConnect ? (
                      <Pressable
                        onPress={() => setToastMessage(ac.backendPendingNotice)}
                        style={styles.outlineBtn}
                        accessibilityRole="button"
                      >
                        <Text style={[styles.outlineBtnText, isTamil && styles.tamilBold]}>
                          {ac.connectAction}
                        </Text>
                      </Pressable>
                    ) : null}
                  </View>
                </React.Fragment>
              );
            })}
          </View>

          <SecurityInfoCard
            title={ac.signInMethodsTitle}
            description={ac.lastMethodWarning}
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

      <Modal
        visible={Boolean(confirmMethod)}
        transparent
        animationType="fade"
        onRequestClose={() => setConfirmMethod(null)}
      >
        <View style={styles.dialogBackdrop}>
          <View style={styles.dialogCard}>
            <Text style={[styles.dialogTitle, isTamil && styles.tamilBold]}>
              {ac.disconnectConfirmTitle}
            </Text>
            <Text style={[styles.dialogDesc, isTamil && styles.tamilBody]}>
              {ac.disconnectConfirmDesc}
            </Text>
            <View style={styles.dialogActions}>
              <Pressable onPress={() => setConfirmMethod(null)} style={styles.dialogCancelBtn}>
                <Text style={[styles.dialogCancelText, isTamil && styles.tamilBold]}>
                  {ac.cancel}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  setConfirmMethod(null);
                  setToastMessage(ac.backendPendingNotice);
                }}
                style={styles.dialogDangerBtn}
              >
                <Text style={[styles.dialogDangerText, isTamil && styles.tamilBold]}>
                  {ac.disconnectAction}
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
  rowSub: { fontFamily: 'Manrope_500Medium', fontSize: 12, color: '#536052' },
  badge: { alignSelf: 'flex-start', paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999 },
  badgeText: { fontFamily: 'Manrope_700Bold', fontSize: 11 },
  outlineBtn: {
    borderWidth: 1,
    borderColor: '#164521',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  outlineBtnText: { fontFamily: 'Manrope_700Bold', fontSize: 12, color: '#164521' },
  divider: { height: 1, backgroundColor: '#EEF2EC' },
  toastWrap: { position: 'absolute', left: 16, right: 16, alignItems: 'center' },
  toastCard: { backgroundColor: '#142A10', paddingHorizontal: 14, paddingVertical: 11, borderRadius: 12 },
  toastText: { fontFamily: 'Manrope_600SemiBold', fontSize: 12.5, color: '#FFFFFF', textAlign: 'center' },
  dialogBackdrop: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.5)', justifyContent: 'center', paddingHorizontal: 20 },
  dialogCard: { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 18, gap: 10 },
  dialogTitle: { fontFamily: 'Sora_700Bold', fontSize: 16, color: '#142A10' },
  dialogDesc: { fontFamily: 'Manrope_500Medium', fontSize: 13, color: '#536052', lineHeight: 19 },
  dialogActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 6 },
  dialogCancelBtn: { paddingHorizontal: 12, paddingVertical: 10, borderRadius: 10, backgroundColor: '#F1F5F9' },
  dialogCancelText: { fontFamily: 'Manrope_700Bold', fontSize: 12.5, color: '#334155' },
  dialogDangerBtn: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 10, backgroundColor: '#B91C1C' },
  dialogDangerText: { fontFamily: 'Manrope_700Bold', fontSize: 12.5, color: '#FFFFFF' },
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
  tamilBody: { fontFamily: 'NotoSansTamil_500Medium' },
});
