import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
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
import { useAuth, useLanguage } from '../../hooks';
import { useFarm } from '../../context/FarmContext';
import { useUnitsFormat } from '../../context/UnitsFormatContext';
import {
  fetchActiveSessionsApi,
  getActiveSessions,
  revokeSessionApi,
} from '../../services/accountSecurityService';
import {
  SecurityEmptyState,
  SecurityHeader,
  SmartphoneIcon,
} from '../../components/profile/security/AccountSecurityShared';
import type { AccountSession } from '../../types/accountSecurity';

export default function ActiveSessionsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { session } = useAuth();
  const { isOnline } = useFarm();
  const { language, t } = useLanguage();
  const { formatDateTime } = useUnitsFormat();
  const isTamil = language === 'ta';
  const ac = t.accountSecurity;

  const fallback = getActiveSessions(session);
  const [loading, setLoading] = useState(true);
  const [sessionsAvailable, setSessionsAvailable] = useState(fallback.sessionsAvailable);
  const [currentSession, setCurrentSession] = useState<AccountSession | null>(fallback.currentSession);
  const [otherSessions, setOtherSessions] = useState<AccountSession[]>([]);
  const [selectedSession, setSelectedSession] = useState<AccountSession | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const loadSessions = useCallback(() => {
    if (!session) {
      setLoading(false);
      return;
    }
    setLoading(true);
    fetchActiveSessionsApi(session)
      .then((list) => {
        if (list) {
          setSessionsAvailable(true);
          setCurrentSession(list.find((s) => s.isCurrent) || fallback.currentSession);
          setOtherSessions(list.filter((s) => !s.isCurrent));
        }
      })
      .finally(() => setLoading(false));
  }, [fallback.currentSession, session]);

  useFocusEffect(
    useCallback(() => {
      loadSessions();
    }, [loadSessions])
  );

  const data = { sessionsAvailable, currentSession, otherSessions };

  const handleRevokeOne = async () => {
    const target = selectedSession;
    setSelectedSession(null);
    if (!target || !session) return;
    if (!isOnline) {
      setToastMessage(ac.offlineActionNotice);
      return;
    }
    const res = await revokeSessionApi(session, target.id);
    if (res.ok) {
      setToastMessage(
        isTamil ? 'அமர்வு வெற்றிகரமாக முடிக்கப்பட்டது.' : 'Session signed out successfully.'
      );
      loadSessions();
    } else {
      setToastMessage(res.message || ac.backendPendingNotice);
    }
  };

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
          title={ac.activeSessionsTitle}
          subtitle={ac.activeSessionsSubtitle}
          onBack={handleBack}
        />

        <View style={styles.body}>
          <Text style={[styles.sectionTitle, isTamil && styles.tamilBold]}>
            {ac.currentDeviceTitle}
          </Text>

          {data.currentSession ? (
            <View style={styles.card}>
              <View style={styles.sessionRow}>
                <View style={styles.iconBox}>
                  <SmartphoneIcon size={18} color="#164521" />
                </View>
                <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
                  <View style={styles.topRow}>
                    <Text style={[styles.deviceTitle, isTamil && styles.tamilBold]}>
                      {data.currentSession.deviceName}
                    </Text>
                    <View style={styles.currentPill}>
                      <Text style={[styles.currentPillText, isTamil && styles.tamilBold]}>
                        {ac.currentBadge}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.metaText}>
                    {`${data.currentSession.clientName} · ${data.currentSession.platform}`}
                  </Text>
                  {data.currentSession.lastActiveAt ? (
                    <Text style={styles.metaText}>
                      {formatDateTime(data.currentSession.lastActiveAt)}
                    </Text>
                  ) : null}
                </View>
              </View>
            </View>
          ) : (
            <SecurityEmptyState
              title={ac.statusUnavailable}
              description={ac.sessionsUnavailableDesc}
              isTamil={isTamil}
            />
          )}

          <Text style={[styles.sectionTitle, isTamil && styles.tamilBold]}>
            {ac.otherDevicesTitle}
          </Text>

          {loading ? (
            <ActivityIndicator color="#08752B" style={{ marginVertical: 12 }} />
          ) : !data.sessionsAvailable || data.otherSessions.length === 0 ? (
            <SecurityEmptyState
              title={ac.sessionsUnavailableTitle}
              description={ac.sessionsUnavailableDesc}
              isTamil={isTamil}
            />
          ) : (
            data.otherSessions.map((item) => (
              <View key={item.id} style={styles.card}>
                <View style={styles.sessionRow}>
                  <View style={styles.iconBox}>
                    <SmartphoneIcon size={18} color="#164521" />
                  </View>
                  <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                    <Text style={[styles.deviceTitle, isTamil && styles.tamilBold]}>
                      {item.deviceName}
                    </Text>
                    <Text style={styles.metaText}>
                      {`${item.clientName} · ${item.platform}`}
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => setSelectedSession(item)}
                    style={styles.signOutBtn}
                  >
                    <Text style={[styles.signOutBtnText, isTamil && styles.tamilBold]}>
                      {ac.signOutDeviceBtn}
                    </Text>
                  </Pressable>
                </View>
              </View>
            ))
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

      <Modal
        visible={Boolean(selectedSession)}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedSession(null)}
      >
        <View style={styles.dialogBackdrop}>
          <View style={styles.dialogCard}>
            <Text style={[styles.dialogTitle, isTamil && styles.tamilBold]}>
              {ac.signOutDeviceConfirmTitle}
            </Text>
            <Text style={[styles.dialogDesc, isTamil && styles.tamilBody]}>
              {ac.signOutDeviceConfirmDesc}
            </Text>
            <View style={styles.dialogActions}>
              <Pressable onPress={() => setSelectedSession(null)} style={styles.dialogCancelBtn}>
                <Text style={[styles.dialogCancelText, isTamil && styles.tamilBold]}>
                  {ac.cancel}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  void handleRevokeOne();
                }}
                style={styles.dialogDangerBtn}
              >
                <Text style={[styles.dialogDangerText, isTamil && styles.tamilBold]}>
                  {ac.signOutDeviceBtn}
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
  body: { paddingHorizontal: 16, paddingTop: 4, gap: 10 },
  sectionTitle: { fontFamily: 'Sora_700Bold', fontSize: 14.5, color: '#142A10', marginTop: 4 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E6ECE3',
  },
  sessionRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: '#EDF6E5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  deviceTitle: { fontFamily: 'Manrope_700Bold', fontSize: 14, color: '#142A10' },
  currentPill: { backgroundColor: '#EDF6E5', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  currentPillText: { fontFamily: 'Manrope_700Bold', fontSize: 10.5, color: '#164521' },
  metaText: { fontFamily: 'Manrope_500Medium', fontSize: 12, color: '#536052' },
  signOutBtn: { borderWidth: 1, borderColor: '#B91C1C', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6 },
  signOutBtnText: { fontFamily: 'Manrope_700Bold', fontSize: 12, color: '#B91C1C' },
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
