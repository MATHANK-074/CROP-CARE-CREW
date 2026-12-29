import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';
import { useLanguage } from '../../hooks';
import { useSync } from '../../context/SyncContext';
import { useUnitsFormat } from '../../context/UnitsFormatContext';
import { ProfileHeader } from '../../components/profile/ProfileComponents';
import {
  DEFAULT_SYNC_PREFERENCES_DRAFT,
  areSyncPreferencesEqual,
  type PreferredSyncIntervalMinutes,
  type SyncOverviewVisualStatus,
  type SyncPreferencesDraft,
} from '../../services/syncSettingsService';

function CloudSyncGlyph({ size = 22, color = '#FFFFFF' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M7 18H17.5C19.985 18 22 15.985 22 13.5C22 11.17 20.23 9.25 17.96 9.02C17.24 5.95 14.49 3.7 11.2 3.7C7.34 3.7 4.2 6.84 4.2 10.7C4.2 10.97 4.22 11.24 4.25 11.5C2.96 12.1 2.1 13.41 2.1 14.9C2.1 16.61 3.49 18 5.2 18H7Z"
        stroke={color}
        strokeWidth={1.9}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path d="M12 10V15M12 15L9.8 12.8M12 15L14.2 12.8" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

function ClockGlyph({ size = 18, color = '#B45309' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx={12} cy={12} r={9} stroke={color} strokeWidth={2} />
      <Path d="M12 7V12L15 14" stroke={color} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

function CheckCircleGlyph({ size = 18, color = '#164521' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx={12} cy={12} r={9} stroke={color} strokeWidth={2} />
      <Path d="M8.5 12.2L10.8 14.5L15.8 9.5" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

function AlertGlyph({ size = 18, color = '#B91C1C' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx={12} cy={12} r={9} stroke={color} strokeWidth={2} />
      <Path d="M12 8V13M12 16.5H12.01" stroke={color} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

function RefreshGlyph({ size = 18, color = '#164521' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M21 12A9 9 0 0 1 6.7 19.3L3 16M3 12A9 9 0 0 1 17.3 4.7L21 8" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M3 20V16H7M21 4V8H17" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

function HistoryGlyph({ size = 18, color = '#164521' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M3 12A9 9 0 1 0 6 5.3L3 8M3 3V8H8M12 7V12L15 14" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

function ListGlyph({ size = 18, color = '#164521' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M8 6H21M8 12H21M8 18H21M3 6H3.01M3 12H3.01M3 18H3.01" stroke={color} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

function ShieldCheckGlyph({ size = 20, color = '#164521' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 3L4 6.5V11.8C4 16.6 7.4 20.9 12 22C16.6 20.9 20 16.6 20 11.8V6.5L12 3Z"
        stroke={color}
        strokeWidth={2}
        strokeLinejoin="round"
      />
      <Path d="M9 12.2L11.2 14.4L15.5 10" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

function ChevronRightGlyph({ size = 16, color = '#64748B' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M9 6L15 12L9 18" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

function CheckGlyph({ size = 16, color = '#FFFFFF' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M5 13L9.5 17.5L19 7" stroke={color} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export default function SyncSettingsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { language, t } = useLanguage();
  const {
    preferences: savedPreferences,
    saving,
    isSyncing,
    overview,
    savePreferences,
    resetPreferences,
    syncNow,
  } = useSync();
  const { formatDateTime } = useUnitsFormat();
  const isTamil = language === 'ta';
  const ss = t.syncSettings;

  const [draft, setDraft] = useState<SyncPreferencesDraft>(savedPreferences);
  const [savedBaseline, setSavedBaseline] = useState<SyncPreferencesDraft>(savedPreferences);
  const [intervalModalVisible, setIntervalModalVisible] = useState(false);
  const [showResetModal, setShowResetModal] = useState(false);
  const [showUnsavedModal, setShowUnsavedModal] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const isDirty = !areSyncPreferencesEqual(draft, savedBaseline);
  const isDirtyRef = useRef(isDirty);
  isDirtyRef.current = isDirty;
  const narrow = width < 380;

  useEffect(() => {
    setSavedBaseline(savedPreferences);
    if (!isDirtyRef.current) {
      setDraft(savedPreferences);
    }
  }, [savedPreferences]);

  useEffect(() => {
    if (!toastMessage) return undefined;
    const timer = setTimeout(() => setToastMessage(null), 3000);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  const statusMeta = useMemo(() => {
    const map: Record<
      SyncOverviewVisualStatus,
      { label: string; desc: string; badgeBg: string; badgeText: string }
    > = {
      idle: {
        label: ss.statusIdle,
        desc: ss.statusAllSyncedDesc,
        badgeBg: 'rgba(163, 217, 92, 0.22)',
        badgeText: '#D9F99D',
      },
      synced: {
        label: ss.statusAllSynced,
        desc: ss.statusAllSyncedDesc,
        badgeBg: 'rgba(163, 217, 92, 0.22)',
        badgeText: '#D9F99D',
      },
      syncing: {
        label: ss.statusSynchronizing,
        desc: ss.statusSynchronizingDesc,
        badgeBg: 'rgba(186, 230, 253, 0.22)',
        badgeText: '#E0F2FE',
      },
      pending: {
        label: ss.statusPendingChanges,
        desc: ss.statusPendingChangesDesc,
        badgeBg: 'rgba(253, 230, 138, 0.22)',
        badgeText: '#FEF3C7',
      },
      offline: {
        label: ss.statusOffline,
        desc: ss.statusOfflineDesc,
        badgeBg: 'rgba(226, 232, 240, 0.22)',
        badgeText: '#F1F5F9',
      },
      failed: {
        label: ss.statusSyncFailed,
        desc: ss.statusSyncFailedDesc,
        badgeBg: 'rgba(254, 202, 202, 0.25)',
        badgeText: '#FECACA',
      },
      needs_attention: {
        label: ss.statusNeedsAttention,
        desc: ss.statusNeedsAttentionDesc,
        badgeBg: 'rgba(254, 215, 170, 0.25)',
        badgeText: '#FED7AA',
      },
      unavailable: {
        label: ss.statusUnavailable,
        desc: ss.statusUnavailableDesc,
        badgeBg: 'rgba(226, 232, 240, 0.2)',
        badgeText: '#E2E8F0',
      },
    };
    return map[overview.visualStatus];
  }, [overview.visualStatus, ss]);

  const intervalLabel = useMemo(() => {
    if (draft.preferredSyncIntervalMinutes === 30) return ss.interval30m;
    if (draft.preferredSyncIntervalMinutes === 60) return ss.interval1h;
    return ss.interval15m;
  }, [draft.preferredSyncIntervalMinutes, ss]);

  const handleSavePreview = async (navigateAfter = false) => {
    if (saving) return;
    try {
      const res = await savePreferences(draft);
      setDraft(res.bundle.preferences);
      setSavedBaseline(res.bundle.preferences);
      if (res.conflict) {
        setToastMessage(
          isTamil
            ? 'மற்றொரு சாதனத்தில் மாற்றப்பட்டதால் புதிய அமைப்புகள் ஏற்றப்பட்டன.'
            : 'Updated from latest server settings due to a conflict.'
        );
        return;
      }
      setToastMessage(
        res.pendingSync
          ? `${ss.savedOnDevice}. ${ss.pendingServerSync}`
          : ss.previewSavedToast
      );
      if (navigateAfter) {
        if (router.canGoBack()) router.back();
        else router.replace('/profile');
      }
    } catch (err) {
      setToastMessage(err instanceof Error ? err.message : ss.statusUnavailableDesc);
    }
  };

  const handleConfirmReset = async () => {
    if (saving) return;
    setShowResetModal(false);
    try {
      const bundle = await resetPreferences();
      setDraft(bundle.preferences);
      setSavedBaseline(bundle.preferences);
      setToastMessage(ss.previewSavedToast);
    } catch {
      setDraft(DEFAULT_SYNC_PREFERENCES_DRAFT);
      setToastMessage(`${ss.savedOnDevice}. ${ss.pendingServerSync}`);
    }
  };

  const handleSyncNow = async () => {
    if (isSyncing) return;
    const res = await syncNow();
    if (res.offline) {
      setToastMessage(ss.statusOfflineDesc);
      return;
    }
    if (res.alreadyRunning) {
      setToastMessage(ss.statusSynchronizingDesc);
      return;
    }
    if (res.failedCount > 0 || res.remainingPendingCount > 0) {
      setToastMessage(
        `${ss.syncResultPartial}: ${res.syncedCount} · ${ss.summaryPending}: ${res.remainingPendingCount} · ${ss.summaryFailed}: ${res.failedCount}`
      );
      return;
    }
    setToastMessage(ss.syncResultSuccess);
  };

  const handleBack = () => {
    if (isDirty) {
      if (Platform.OS === 'web') {
        setShowUnsavedModal(true);
      } else {
        Alert.alert(ss.unsavedTitle, ss.unsavedDesc, [
          { text: ss.unsavedKeepEditing, style: 'cancel' },
          {
            text: ss.unsavedDiscard,
            style: 'destructive',
            onPress: () => {
              setDraft(savedBaseline);
              if (router.canGoBack()) router.back();
              else router.replace('/profile');
            },
          },
          {
            text: ss.unsavedSavePreview,
            onPress: () => handleSavePreview(true),
          },
        ]);
      }
      return;
    }
    if (router.canGoBack()) router.back();
    else router.replace('/profile');
  };

  const autoDisabled = !draft.automaticSyncEnabled;

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom, 16) + (isDirty ? 28 : 14) },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <ProfileHeader title={ss.title} subtitle={ss.subtitle} onBack={handleBack} />

        <View style={styles.body}>
          {/* Dark Forest-Green Sync Status Card */}
          <View style={styles.statusHeroCard}>
            <View style={styles.statusHeroTop}>
              <View style={styles.statusIconWrap}>
                <CloudSyncGlyph size={22} color="#FFFFFF" />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <View style={[styles.statusBadge, { backgroundColor: statusMeta.badgeBg }]}>
                  <Text style={[styles.statusBadgeText, { color: statusMeta.badgeText }, isTamil && styles.tamilBold]}>
                    {statusMeta.label}
                  </Text>
                </View>
                <Text style={[styles.statusDesc, isTamil && styles.tamilBody]}>
                  {statusMeta.desc}
                </Text>
              </View>
            </View>

            <View style={styles.statusHeroFooter}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={[styles.lastSyncLabel, isTamil && styles.tamilBody]}>
                  {ss.lastSuccessfulSync}
                </Text>
                <Text style={[styles.lastSyncValue, isTamil && styles.tamilBody]}>
                  {overview.lastSuccessfulSyncAt
                    ? formatDateTime(overview.lastSuccessfulSyncAt)
                    : ss.neverOrUnavailable}
                </Text>
              </View>
              <Pressable
                onPress={() => {
                  void handleSyncNow();
                }}
                disabled={isSyncing}
                style={[styles.syncNowBtn, isSyncing && { opacity: 0.75 }]}
                accessibilityRole="button"
                accessibilityLabel={ss.syncNow}
              >
                {isSyncing ? (
                  <ActivityIndicator size="small" color="#142A10" />
                ) : (
                  <RefreshGlyph size={15} color="#142A10" />
                )}
                <Text style={[styles.syncNowBtnText, isTamil && styles.tamilBold]}>
                  {isSyncing ? ss.statusSynchronizing : ss.syncNow}
                </Text>
              </Pressable>
            </View>
          </View>

          {/* 3 Compact Pastel Summary Cards */}
          <View style={styles.summaryRow}>
            <Pressable
              onPress={() => router.push('/profile/sync-pending' as any)}
              style={[styles.summaryCard, styles.summaryPendingCard]}
              accessibilityRole="button"
            >
              <View style={styles.summaryHeader}>
                <ClockGlyph size={16} color="#B45309" />
                <Text style={[styles.summaryTitle, { color: '#92400E' }, isTamil && styles.tamilBold]} numberOfLines={1}>
                  {ss.summaryPending}
                </Text>
              </View>
              <Text style={[styles.summaryCount, { color: '#78350F' }]}>
                {overview.pendingCount !== null ? String(overview.pendingCount) : '—'}
              </Text>
            </Pressable>

            <View style={[styles.summaryCard, styles.summarySyncedCard]}>
              <View style={styles.summaryHeader}>
                <CheckCircleGlyph size={16} color="#164521" />
                <Text style={[styles.summaryTitle, { color: '#164521' }, isTamil && styles.tamilBold]} numberOfLines={1}>
                  {ss.summarySynced}
                </Text>
              </View>
              <Text style={[styles.summaryCount, { color: '#142A10' }]}>
                {overview.syncedLast24hCount !== null ? String(overview.syncedLast24hCount) : '—'}
              </Text>
              <Text style={[styles.summaryNote, isTamil && styles.tamilBody]} numberOfLines={2}>
                {ss.summarySyncedNote}
              </Text>
            </View>

            <Pressable
              onPress={() => router.push('/profile/sync-failed' as any)}
              style={[styles.summaryCard, styles.summaryFailedCard]}
              accessibilityRole="button"
            >
              <View style={styles.summaryHeader}>
                <AlertGlyph size={16} color="#B91C1C" />
                <Text style={[styles.summaryTitle, { color: '#991B1B' }, isTamil && styles.tamilBold]} numberOfLines={1}>
                  {ss.summaryFailed}
                </Text>
              </View>
              <Text style={[styles.summaryCount, { color: '#7F1D1D' }]}>
                {overview.failedCount !== null ? String(overview.failedCount) : '—'}
              </Text>
            </Pressable>
          </View>

          {/* Synchronization Preferences */}
          <Text style={[styles.sectionTitle, isTamil && styles.tamilBold]}>
            {ss.preferencesTitle}
          </Text>
          <View style={styles.card}>
            {/* Automatic Sync */}
            <View style={styles.prefRow}>
              <View style={styles.iconBox}>
                <CloudSyncGlyph size={18} color="#164521" />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={[styles.rowTitle, isTamil && styles.tamilBold]}>
                  {ss.automaticSyncTitle}
                </Text>
                <Text style={[styles.rowDesc, isTamil && styles.tamilBody]}>
                  {ss.automaticSyncDesc}
                </Text>
              </View>
              <Switch
                value={draft.automaticSyncEnabled}
                onValueChange={(val) =>
                  setDraft((prev) => ({ ...prev, automaticSyncEnabled: val }))
                }
                trackColor={{ false: '#CBD5E1', true: '#166534' }}
                thumbColor="#FFFFFF"
              />
            </View>

            <View style={styles.divider} />

            {/* Sync on Reconnection */}
            <View style={[styles.prefRow, autoDisabled && styles.disabledRow]}>
              <View style={styles.iconBox}>
                <RefreshGlyph size={18} color="#164521" />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={[styles.rowTitle, isTamil && styles.tamilBold]}>
                  {ss.syncOnReconnectTitle}
                </Text>
                <Text style={[styles.rowDesc, isTamil && styles.tamilBody]}>
                  {ss.syncOnReconnectDesc}
                </Text>
              </View>
              <Switch
                value={draft.syncOnReconnect}
                disabled={autoDisabled}
                onValueChange={(val) =>
                  setDraft((prev) => ({ ...prev, syncOnReconnect: val }))
                }
                trackColor={{ false: '#CBD5E1', true: '#166534' }}
                thumbColor="#FFFFFF"
              />
            </View>

            <View style={styles.divider} />

            {/* Background Sync */}
            <View style={[styles.prefRow, autoDisabled && styles.disabledRow]}>
              <View style={styles.iconBox}>
                <ClockGlyph size={18} color="#164521" />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={[styles.rowTitle, isTamil && styles.tamilBold]}>
                  {ss.backgroundSyncTitle}
                </Text>
                <Text style={[styles.rowDesc, isTamil && styles.tamilBody]}>
                  {ss.backgroundSyncDesc}
                </Text>
              </View>
              <Switch
                value={draft.backgroundSyncEnabled}
                disabled={autoDisabled}
                onValueChange={(val) =>
                  setDraft((prev) => ({ ...prev, backgroundSyncEnabled: val }))
                }
                trackColor={{ false: '#CBD5E1', true: '#166534' }}
                thumbColor="#FFFFFF"
              />
            </View>

            {/* Sync Interval (visible when Background Sync is enabled) */}
            {draft.backgroundSyncEnabled && (
              <>
                <View style={styles.divider} />
                <Pressable
                  onPress={() => {
                    if (!autoDisabled) setIntervalModalVisible(true);
                  }}
                  disabled={autoDisabled}
                  style={[
                    styles.prefRow,
                    narrow && { alignItems: 'flex-start' },
                    autoDisabled && styles.disabledRow,
                  ]}
                  accessibilityRole="button"
                >
                  <View style={styles.iconBox}>
                    <ClockGlyph size={18} color="#164521" />
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={[styles.rowTitle, isTamil && styles.tamilBold]}>
                      {ss.syncIntervalTitle}
                    </Text>
                    <Text style={[styles.rowHelperNote, isTamil && styles.tamilBody]}>
                      {ss.syncIntervalPreferredNote}
                    </Text>
                  </View>
                  <View style={styles.valuePill}>
                    <Text style={[styles.valuePillText, isTamil && styles.tamilBold]}>
                      {intervalLabel}
                    </Text>
                    <ChevronRightGlyph size={14} color="#164521" />
                  </View>
                </Pressable>
              </>
            )}
          </View>

          {/* Sync Management */}
          <Text style={[styles.sectionTitle, isTamil && styles.tamilBold]}>
            {ss.managementTitle}
          </Text>
          <View style={styles.card}>
            <Pressable
              onPress={() => router.push('/profile/sync-pending' as any)}
              style={styles.navRow}
              accessibilityRole="button"
            >
              <View style={styles.iconBox}>
                <ListGlyph size={18} color="#164521" />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={[styles.rowTitle, isTamil && styles.tamilBold]}>
                  {ss.pendingOperationsTitle}
                </Text>
                <Text style={[styles.rowDesc, isTamil && styles.tamilBody]}>
                  {ss.pendingOperationsDesc}
                </Text>
              </View>
              <ChevronRightGlyph size={18} color="#64748B" />
            </Pressable>

            <View style={styles.divider} />

            <Pressable
              onPress={() => router.push('/profile/sync-history' as any)}
              style={styles.navRow}
              accessibilityRole="button"
            >
              <View style={styles.iconBox}>
                <HistoryGlyph size={18} color="#164521" />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={[styles.rowTitle, isTamil && styles.tamilBold]}>
                  {ss.syncHistoryTitle}
                </Text>
                <Text style={[styles.rowDesc, isTamil && styles.tamilBody]}>
                  {ss.syncHistoryDesc}
                </Text>
              </View>
              <ChevronRightGlyph size={18} color="#64748B" />
            </Pressable>

            <View style={styles.divider} />

            <Pressable
              onPress={() => router.push('/profile/sync-failed' as any)}
              style={styles.navRow}
              accessibilityRole="button"
            >
              <View style={styles.iconBox}>
                <AlertGlyph size={18} color="#164521" />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={[styles.rowTitle, isTamil && styles.tamilBold]}>
                  {ss.failedOperationsTitle}
                </Text>
                <Text style={[styles.rowDesc, isTamil && styles.tamilBody]}>
                  {ss.failedOperationsDesc}
                </Text>
              </View>
              <ChevronRightGlyph size={18} color="#64748B" />
            </Pressable>
          </View>

          {/* Offline Data Safety Card */}
          <View style={styles.safeCard}>
            <View style={styles.safeIconWrap}>
              <ShieldCheckGlyph size={20} color="#164521" />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={[styles.safeTitle, isTamil && styles.tamilBold]}>
                {ss.safeBannerTitle}
              </Text>
              <Text style={[styles.safeDesc, isTamil && styles.tamilBody]}>
                {ss.safeBannerDesc}
              </Text>
            </View>
          </View>

          {/* Conditional Save & Reset */}
          {isDirty && (
            <View style={styles.actionsWrap}>
              <Pressable
                onPress={() => {
                  void handleSavePreview(false);
                }}
                disabled={saving}
                style={[styles.saveBtn, saving && { opacity: 0.7 }]}
                accessibilityRole="button"
                accessibilityLabel={ss.savePreferences}
              >
                {saving ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <CheckGlyph size={17} color="#FFFFFF" />
                )}
                <Text style={[styles.saveBtnText, isTamil && styles.tamilBold]}>
                  {ss.savePreferences}
                </Text>
              </Pressable>

              <Pressable
                onPress={() => setShowResetModal(true)}
                disabled={saving}
                style={styles.resetBtn}
                accessibilityRole="button"
                accessibilityLabel={ss.resetToDefault}
              >
                <RefreshGlyph size={16} color="#164521" />
                <Text style={[styles.resetBtnText, isTamil && styles.tamilBold]}>
                  {ss.resetToDefault}
                </Text>
              </Pressable>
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
            <CheckGlyph size={15} color="#A3D95C" />
            <Text style={[styles.toastText, isTamil && styles.tamilBody]}>{toastMessage}</Text>
          </View>
        </View>
      )}

      {/* Sync Interval Modal */}
      <Modal
        visible={intervalModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setIntervalModalVisible(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setIntervalModalVisible(false)}>
          <Pressable style={styles.sheetContainer} onPress={() => {}}>
            <View style={styles.sheetHandle} />
            <Text style={[styles.sheetTitle, isTamil && styles.tamilBold]}>
              {ss.syncIntervalTitle}
            </Text>
            {([
              { value: 15, label: ss.interval15m },
              { value: 30, label: ss.interval30m },
              { value: 60, label: ss.interval1h },
            ] as Array<{ value: PreferredSyncIntervalMinutes; label: string }>).map((opt) => {
              const selected = draft.preferredSyncIntervalMinutes === opt.value;
              return (
                <Pressable
                  key={opt.value}
                  onPress={() => {
                    setDraft((prev) => ({
                      ...prev,
                      preferredSyncIntervalMinutes: opt.value,
                    }));
                    setIntervalModalVisible(false);
                  }}
                  style={[styles.optionRow, selected && styles.optionRowSelected]}
                >
                  <Text
                    style={[
                      styles.optionLabel,
                      selected && styles.optionLabelSelected,
                      isTamil && styles.tamilBody,
                    ]}
                  >
                    {opt.label}
                  </Text>
                  {selected && (
                    <View style={styles.optionCheck}>
                      <CheckGlyph size={13} color="#FFFFFF" />
                    </View>
                  )}
                </Pressable>
              );
            })}
          </Pressable>
        </Pressable>
      </Modal>

      {/* Reset Confirmation Modal */}
      <Modal
        visible={showResetModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowResetModal(false)}
      >
        <View style={styles.dialogBackdrop}>
          <View style={styles.dialogCard}>
            <Text style={[styles.dialogTitle, isTamil && styles.tamilBold]}>
              {ss.resetDialogTitle}
            </Text>
            <Text style={[styles.dialogDesc, isTamil && styles.tamilBody]}>
              {ss.resetDialogDesc}
            </Text>
            <View style={styles.dialogActions}>
              <Pressable onPress={() => setShowResetModal(false)} style={styles.dialogCancelBtn}>
                <Text style={[styles.dialogCancelText, isTamil && styles.tamilBold]}>
                  {ss.resetCancel}
                </Text>
              </Pressable>
              <Pressable onPress={handleConfirmReset} style={styles.dialogConfirmBtn}>
                <Text style={[styles.dialogConfirmText, isTamil && styles.tamilBold]}>
                  {ss.resetConfirm}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Unsaved Changes Modal */}
      <Modal
        visible={showUnsavedModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowUnsavedModal(false)}
      >
        <View style={styles.dialogBackdrop}>
          <View style={styles.dialogCard}>
            <Text style={[styles.dialogTitle, isTamil && styles.tamilBold]}>
              {ss.unsavedTitle}
            </Text>
            <Text style={[styles.dialogDesc, isTamil && styles.tamilBody]}>
              {ss.unsavedDesc}
            </Text>
            <View style={styles.dialogActions}>
              <Pressable onPress={() => setShowUnsavedModal(false)} style={styles.dialogCancelBtn}>
                <Text style={[styles.dialogCancelText, isTamil && styles.tamilBold]}>
                  {ss.unsavedKeepEditing}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  setShowUnsavedModal(false);
                  setDraft(savedBaseline);
                  if (router.canGoBack()) router.back();
                  else router.replace('/profile');
                }}
                style={styles.dialogCancelBtn}
              >
                <Text style={[styles.dialogCancelText, isTamil && styles.tamilBold]}>
                  {ss.unsavedDiscard}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  setShowUnsavedModal(false);
                  handleSavePreview(true);
                }}
                style={styles.dialogConfirmBtn}
              >
                <Text style={[styles.dialogConfirmText, isTamil && styles.tamilBold]}>
                  {ss.unsavedSavePreview}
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
  root: {
    flex: 1,
    backgroundColor: '#F6F8F4',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },
  body: {
    paddingHorizontal: 16,
    paddingTop: 4,
    gap: 12,
  },
  statusHeroCard: {
    backgroundColor: '#142A10',
    borderRadius: 18,
    padding: 16,
    gap: 14,
  },
  statusHeroTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  statusIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: 'rgba(163, 217, 92, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    marginBottom: 6,
  },
  statusBadgeText: {
    fontFamily: 'Sora_700Bold',
    fontSize: 12,
  },
  statusDesc: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 13,
    color: '#E2E8F0',
    lineHeight: 18,
  },
  statusHeroFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.12)',
  },
  lastSyncLabel: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 11,
    color: '#A3D95C',
  },
  lastSyncValue: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 12.5,
    color: '#FFFFFF',
    marginTop: 2,
  },
  syncNowBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#A3D95C',
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 44,
    borderRadius: 12,
  },
  syncNowBtnText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 12.5,
    color: '#142A10',
  },
  summaryRow: {
    flexDirection: 'row',
    gap: 8,
  },
  summaryCard: {
    flex: 1,
    borderRadius: 14,
    padding: 10,
    gap: 4,
  },
  summaryPendingCard: {
    backgroundColor: '#FEF3C7',
  },
  summarySyncedCard: {
    backgroundColor: '#EDF6E5',
  },
  summaryFailedCard: {
    backgroundColor: '#FEE2E2',
  },
  summaryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  summaryTitle: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 11.5,
    flexShrink: 1,
  },
  summaryCount: {
    fontFamily: 'Sora_700Bold',
    fontSize: 20,
    marginTop: 2,
  },
  summaryNote: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 10,
    color: '#475569',
    lineHeight: 13,
  },
  sectionTitle: {
    fontFamily: 'Sora_700Bold',
    fontSize: 14.5,
    color: '#142A10',
    marginTop: 4,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: '#E6ECE3',
  },
  prefRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    minHeight: 58,
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 13,
    minHeight: 58,
  },
  disabledRow: {
    opacity: 0.5,
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: '#EDF6E5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTitle: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 14,
    color: '#142A10',
  },
  rowDesc: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 12,
    color: '#536052',
    marginTop: 2,
    lineHeight: 16,
  },
  rowHelperNote: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 11,
    color: '#64748B',
    marginTop: 3,
    lineHeight: 15,
  },
  valuePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#EDF6E5',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
  },
  valuePillText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 12,
    color: '#164521',
  },
  divider: {
    height: 1,
    backgroundColor: '#EEF2EC',
  },
  safeCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    backgroundColor: '#EDF6E5',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#D6EAC5',
  },
  safeIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  safeTitle: {
    fontFamily: 'Sora_700Bold',
    fontSize: 13.5,
    color: '#142A10',
  },
  safeDesc: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 12,
    color: '#3F523D',
    marginTop: 3,
    lineHeight: 17,
  },
  actionsWrap: {
    gap: 10,
    marginTop: 4,
  },
  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#08752B',
    minHeight: 48,
    borderRadius: 14,
    paddingHorizontal: 16,
  },
  saveBtnText: {
    fontFamily: 'Sora_700Bold',
    fontSize: 14.5,
    color: '#FFFFFF',
  },
  resetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5C0',
    minHeight: 48,
    borderRadius: 14,
    paddingHorizontal: 16,
  },
  resetBtnText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 13.5,
    color: '#164521',
  },
  toastWrap: {
    position: 'absolute',
    left: 16,
    right: 16,
    alignItems: 'center',
  },
  toastCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#142A10',
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 12,
  },
  toastText: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 12.5,
    color: '#FFFFFF',
    flexShrink: 1,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end',
  },
  sheetContainer: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 24,
    gap: 8,
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 999,
    backgroundColor: '#CBD5E1',
    alignSelf: 'center',
    marginBottom: 6,
  },
  sheetTitle: {
    fontFamily: 'Sora_700Bold',
    fontSize: 15.5,
    color: '#142A10',
    marginBottom: 4,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 13,
    borderRadius: 12,
    backgroundColor: '#F8FAFC',
  },
  optionRowSelected: {
    backgroundColor: '#EDF6E5',
    borderWidth: 1,
    borderColor: '#08752B',
  },
  optionLabel: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 14,
    color: '#1E293B',
  },
  optionLabelSelected: {
    color: '#142A10',
    fontFamily: 'Manrope_700Bold',
  },
  optionCheck: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#08752B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dialogBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  dialogCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 18,
    gap: 10,
  },
  dialogTitle: {
    fontFamily: 'Sora_700Bold',
    fontSize: 16,
    color: '#142A10',
  },
  dialogDesc: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 13,
    color: '#536052',
    lineHeight: 19,
  },
  dialogActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 6,
  },
  dialogCancelBtn: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
  },
  dialogCancelText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 12.5,
    color: '#334155',
  },
  dialogConfirmBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#08752B',
  },
  dialogConfirmText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 12.5,
    color: '#FFFFFF',
  },
  tamilBold: {
    fontFamily: 'NotoSansTamil_700Bold',
  },
  tamilBody: {
    fontFamily: 'NotoSansTamil_500Medium',
  },
});
