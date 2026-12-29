import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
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
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { useAuth, useLanguage } from '../../hooks';
import { useFarm } from '../../context/FarmContext';
import { useSync } from '../../context/SyncContext';
import { ProfileHeader } from '../../components/profile/ProfileComponents';
import {
  clearTemporaryCache,
  formatStorageBytes,
  loadReadOnlyStorageOverview,
  previewCacheCleanup,
  type CacheCleanupPreview,
  type OfflineStorageOverview,
  type StorageBreakdownCategory,
} from '../../services/offlineStorageService';

function DatabaseGlyph({ size = 20, color = '#FFFFFF' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 3C7.58 3 4 4.57 4 6.5V17.5C4 19.43 7.58 21 12 21C16.42 21 20 19.43 20 17.5V6.5C20 4.57 16.42 3 12 3Z"
        stroke={color}
        strokeWidth={1.9}
      />
      <Path d="M4 6.5C4 8.43 7.58 10 12 10C16.42 10 20 8.43 20 6.5M4 12C4 13.93 7.58 15.5 12 15.5C16.42 15.5 20 13.93 20 12" stroke={color} strokeWidth={1.8} />
    </Svg>
  );
}

function ShieldCheckGlyph({ size = 18, color = '#164521' }: { size?: number; color?: string }) {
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

function ClockGlyph({ size = 18, color = '#B45309' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx={12} cy={12} r={9} stroke={color} strokeWidth={2} />
      <Path d="M12 7V12L15 14" stroke={color} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

function TrashGlyph({ size = 18, color = '#164521' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M3 6H21M8 6V4H16V6M6 6L7 20H17L18 6" stroke={color} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

function MediaGlyph({ size = 18, color = '#164521' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x={3} y={4} width={18} height={16} rx={2.5} stroke={color} strokeWidth={1.9} />
      <Circle cx={8.5} cy={9.5} r={1.5} fill={color} />
      <Path d="M21 15L16 10L6 20" stroke={color} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" />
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

function ChevronRightGlyph({ size = 16, color = '#64748B' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M9 6L15 12L9 18" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export default function OfflineStorageScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { session } = useAuth();
  const { farms } = useFarm();
  const { overview: syncOverview, isSyncing } = useSync();
  const { language, t } = useLanguage();
  const isTamil = language === 'ta';
  const os = t.offlineStorage;

  const [loading, setLoading] = useState(true);
  const [cleaning, setCleaning] = useState(false);
  const [cleanupPreview, setCleanupPreview] = useState<CacheCleanupPreview | null>(null);
  const [storage, setStorage] = useState<OfflineStorageOverview>({
    totalMeasuredBytes: null,
    isPartialEstimate: true,
    databaseBytes: null,
    cachedMediaBytes: null,
    tempCacheBytes: null,
    otherLocalBytes: null,
    protectedRecordsCount: null,
    webOriginEstimateBytes: null,
    lastMeasuredAt: new Date().toISOString(),
    categories: [],
  });
  const [showClearModal, setShowClearModal] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const loadStorage = useCallback(async (showToast = false, forceRefresh = false) => {
    setLoading(true);
    try {
      const res = await loadReadOnlyStorageOverview({
        userId: session?.user?.id,
        farms,
        pendingCount: syncOverview.pendingCount,
        forceRefresh,
      });
      setStorage(res);
      if (showToast) {
        setToastMessage(os.refreshStorageSuccess);
      }
    } finally {
      setLoading(false);
    }
  }, [farms, os.refreshStorageSuccess, session?.user?.id, syncOverview.pendingCount]);

  const handleOpenClearPreview = async () => {
    if (!session?.user?.id) return;
    const preview = await previewCacheCleanup(session.user.id);
    setCleanupPreview(preview);
    setShowClearModal(true);
  };

  const handleConfirmClear = async () => {
    if (!session?.user?.id || cleaning) return;
    setShowClearModal(false);
    setCleaning(true);
    try {
      const res = await clearTemporaryCache({
        userId: session.user.id,
        isSyncing,
      });
      if (res.blockedByActiveSync) {
        setToastMessage(t.syncSettings.statusSynchronizingDesc);
        return;
      }
      if (res.removedCount === 0) {
        setToastMessage(
          isTamil ? 'நீக்கக்கூடிய தற்காலிகச் சேமிப்பு எதுவும் இல்லை.' : 'No removable temporary cache found.'
        );
      } else {
        const sizeLabel = formatStorageBytes(res.removedBytes, os.notAvailable);
        setToastMessage(
          isTamil
            ? `${sizeLabel} தற்காலிகச் சேமிப்பு அழிக்கப்பட்டது.`
            : `${sizeLabel} of temporary cache cleared.`
        );
      }
      await loadStorage(false, true);
    } finally {
      setCleaning(false);
    }
  };

  useEffect(() => {
    void loadStorage(false);
  }, [loadStorage]);

  useEffect(() => {
    if (!toastMessage) return undefined;
    const timer = setTimeout(() => setToastMessage(null), 3000);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  const categoryLabel = (key: StorageBreakdownCategory['key']) => {
    switch (key) {
      case 'farm_crop':
        return os.catFarmCrop;
      case 'livestock':
        return os.catLivestock;
      case 'feed_milk':
        return os.catFeedMilk;
      case 'financial':
        return os.catFinancial;
      case 'cached_media':
        return os.catCachedMedia;
      case 'temp_cache':
        return os.catTempCache;
      default:
        return os.catOtherLocal;
    }
  };

  const segments = useMemo(() => {
    const total = storage.totalMeasuredBytes || 0;
    if (total <= 0) return [];
    return [
      { key: 'db', bytes: storage.databaseBytes || 0, color: '#A3D95C' },
      { key: 'media', bytes: storage.cachedMediaBytes || 0, color: '#38BDF8' },
      { key: 'temp', bytes: storage.tempCacheBytes || 0, color: '#FBBF24' },
      { key: 'other', bytes: storage.otherLocalBytes || 0, color: '#CBD5E1' },
    ].filter((s) => s.bytes > 0);
  }, [storage]);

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
        <ProfileHeader title={os.title} subtitle={os.subtitle} onBack={handleBack} />

        <View style={styles.body}>
          {/* Forest-Green Storage Summary Card */}
          <View style={styles.heroCard}>
            <View style={styles.heroTop}>
              <View style={styles.heroIconWrap}>
                <DatabaseGlyph size={22} color="#FFFFFF" />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={[styles.heroLabel, isTamil && styles.tamilBody]}>
                  {os.totalLocalStorage}
                </Text>
                <Text style={styles.heroValue}>
                  {loading
                    ? '...'
                    : formatStorageBytes(storage.totalMeasuredBytes, os.notAvailable)}
                </Text>
              </View>
            </View>

            {/* Segmented Bar */}
            <View style={styles.barTrack}>
              {segments.map((seg) => (
                <View
                  key={seg.key}
                  style={[
                    styles.barSegment,
                    { flex: seg.bytes, backgroundColor: seg.color },
                  ]}
                />
              ))}
            </View>

            {/* Legend Grid */}
            <View style={styles.legendGrid}>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: '#A3D95C' }]} />
                <Text style={[styles.legendText, isTamil && styles.tamilBody]} numberOfLines={1}>
                  {`${os.databaseStorage}: ${formatStorageBytes(storage.databaseBytes, os.notAvailable)}`}
                </Text>
              </View>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: '#38BDF8' }]} />
                <Text style={[styles.legendText, isTamil && styles.tamilBody]} numberOfLines={1}>
                  {`${os.cachedMediaStorage}: ${formatStorageBytes(storage.cachedMediaBytes, os.notAvailable)}`}
                </Text>
              </View>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: '#FBBF24' }]} />
                <Text style={[styles.legendText, isTamil && styles.tamilBody]} numberOfLines={1}>
                  {`${os.tempCache}: ${formatStorageBytes(storage.tempCacheBytes, os.notAvailable)}`}
                </Text>
              </View>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: '#CBD5E1' }]} />
                <Text style={[styles.legendText, isTamil && styles.tamilBody]} numberOfLines={1}>
                  {`${os.otherLocalData}: ${formatStorageBytes(storage.otherLocalBytes, os.notAvailable)}`}
                </Text>
              </View>
            </View>
          </View>

          {/* 2 Compact Pastel Summary Cards */}
          <View style={styles.summaryRow}>
            <View style={[styles.summaryCard, { backgroundColor: '#EDF6E5' }]}>
              <View style={styles.summaryHeader}>
                <ShieldCheckGlyph size={16} color="#164521" />
                <Text style={[styles.summaryTitle, { color: '#164521' }, isTamil && styles.tamilBold]} numberOfLines={2}>
                  {os.protectedRecords}
                </Text>
              </View>
              <Text style={[styles.summaryCount, { color: '#142A10' }]}>
                {storage.protectedRecordsCount !== null
                  ? String(storage.protectedRecordsCount)
                  : os.notAvailable}
              </Text>
            </View>

            <Pressable
              onPress={() => router.push('/profile/sync-pending' as any)}
              style={[styles.summaryCard, { backgroundColor: '#FEF3C7' }]}
              accessibilityRole="button"
            >
              <View style={styles.summaryHeader}>
                <ClockGlyph size={16} color="#B45309" />
                <Text style={[styles.summaryTitle, { color: '#92400E' }, isTamil && styles.tamilBold]} numberOfLines={2}>
                  {os.pendingOperations}
                </Text>
              </View>
              <Text style={[styles.summaryCount, { color: '#78350F' }]}>
                {syncOverview.pendingCount !== null
                  ? String(syncOverview.pendingCount)
                  : os.notAvailable}
              </Text>
            </Pressable>
          </View>

          {/* Storage Breakdown */}
          <Text style={[styles.sectionTitle, isTamil && styles.tamilBold]}>
            {os.storageBreakdown}
          </Text>
          <View style={styles.card}>
            {storage.categories.map((cat, idx) => (
              <React.Fragment key={cat.key}>
                {idx > 0 && <View style={styles.divider} />}
                <View style={styles.breakdownRow}>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={[styles.rowTitle, isTamil && styles.tamilBold]}>
                      {categoryLabel(cat.key)}
                    </Text>
                    {cat.sharedDatabaseNote && cat.measuredBytes === null ? (
                      <Text style={[styles.rowSubNote, isTamil && styles.tamilBody]}>
                        {os.sharedDatabaseNote}
                      </Text>
                    ) : null}
                  </View>
                  <Text style={[styles.sizeValue, isTamil && styles.tamilBold]}>
                    {formatStorageBytes(cat.measuredBytes, os.notAvailable)}
                  </Text>
                </View>
              </React.Fragment>
            ))}
          </View>

          {/* Storage Management Actions */}
          <Text style={[styles.sectionTitle, isTamil && styles.tamilBold]}>
            {os.managementTitle}
          </Text>
          <View style={styles.card}>
            <Pressable
              onPress={() => {
                void handleOpenClearPreview();
              }}
              style={styles.actionRow}
              accessibilityRole="button"
            >
              <View style={styles.iconBox}>
                <TrashGlyph size={18} color="#164521" />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={[styles.rowTitle, isTamil && styles.tamilBold]}>
                  {os.clearTempCache}
                </Text>
                <Text style={[styles.rowDesc, isTamil && styles.tamilBody]}>
                  {os.clearTempCacheDesc}
                </Text>
              </View>
              <ChevronRightGlyph size={18} color="#64748B" />
            </Pressable>

            <View style={styles.divider} />

            <Pressable
              onPress={() => router.push('/profile/offline-media' as any)}
              style={styles.actionRow}
              accessibilityRole="button"
            >
              <View style={styles.iconBox}>
                <MediaGlyph size={18} color="#164521" />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={[styles.rowTitle, isTamil && styles.tamilBold]}>
                  {os.manageOfflineMedia}
                </Text>
                <Text style={[styles.rowDesc, isTamil && styles.tamilBody]}>
                  {os.manageOfflineMediaDesc}
                </Text>
              </View>
              <ChevronRightGlyph size={18} color="#64748B" />
            </Pressable>

            <View style={styles.divider} />

            <Pressable
              onPress={() => router.push('/profile/sync-pending' as any)}
              style={styles.actionRow}
              accessibilityRole="button"
            >
              <View style={styles.iconBox}>
                <ClockGlyph size={18} color="#164521" />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={[styles.rowTitle, isTamil && styles.tamilBold]}>
                  {os.pendingRecords}
                </Text>
                <Text style={[styles.rowDesc, isTamil && styles.tamilBody]}>
                  {os.pendingRecordsDesc}
                </Text>
              </View>
              <ChevronRightGlyph size={18} color="#64748B" />
            </Pressable>

            <View style={styles.divider} />

            <Pressable
              onPress={() => {
                void loadStorage(true, true);
              }}
              style={styles.actionRow}
              accessibilityRole="button"
            >
              <View style={styles.iconBox}>
                {loading ? (
                  <ActivityIndicator size="small" color="#164521" />
                ) : (
                  <RefreshGlyph size={18} color="#164521" />
                )}
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={[styles.rowTitle, isTamil && styles.tamilBold]}>
                  {os.refreshStorageDetails}
                </Text>
              </View>
              <ChevronRightGlyph size={18} color="#64748B" />
            </Pressable>
          </View>

          {/* Protection Card */}
          <View style={styles.safeCard}>
            <View style={styles.safeIconWrap}>
              <ShieldCheckGlyph size={20} color="#164521" />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={[styles.safeTitle, isTamil && styles.tamilBold]}>
                {os.protectionTitle}
              </Text>
              <Text style={[styles.safeDesc, isTamil && styles.tamilBody]}>
                {os.protectionDesc}
              </Text>
            </View>
          </View>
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

      {/* Clear Temporary Cache Confirmation Modal */}
      <Modal
        visible={showClearModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowClearModal(false)}
      >
        <View style={styles.dialogBackdrop}>
          <View style={styles.dialogCard}>
            <Text style={[styles.dialogTitle, isTamil && styles.tamilBold]}>
              {os.clearDialogTitle}
            </Text>
            <Text style={[styles.dialogDesc, isTamil && styles.tamilBody]}>
              {cleanupPreview
                ? isTamil
                  ? `சுமார் ${formatStorageBytes(cleanupPreview.estimatedRemovableBytes, os.notAvailable)} தற்காலிகச் சேமிப்பை அழிக்கலாம் (${cleanupPreview.skippedProtectedCount} பாதுகாக்கப்பட்ட கோப்புகள் தவிர்க்கப்படும்). ${os.clearDialogDesc}`
                  : `Approximately ${formatStorageBytes(cleanupPreview.estimatedRemovableBytes, os.notAvailable)} of removable cache can be cleared (${cleanupPreview.skippedProtectedCount} protected entries skipped). ${os.clearDialogDesc}`
                : os.clearDialogDesc}
            </Text>
            <View style={styles.dialogActions}>
              <Pressable onPress={() => setShowClearModal(false)} style={styles.dialogCancelBtn}>
                <Text style={[styles.dialogCancelText, isTamil && styles.tamilBold]}>
                  {os.clearCancel}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  void handleConfirmClear();
                }}
                style={styles.dialogConfirmBtn}
              >
                <Text style={[styles.dialogConfirmText, isTamil && styles.tamilBold]}>
                  {os.clearConfirm}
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
  heroCard: {
    backgroundColor: '#142A10',
    borderRadius: 18,
    padding: 16,
    gap: 12,
  },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  heroIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: 'rgba(163, 217, 92, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroLabel: { fontFamily: 'Manrope_500Medium', fontSize: 12, color: '#A3D95C' },
  heroValue: { fontFamily: 'Sora_700Bold', fontSize: 22, color: '#FFFFFF', marginTop: 2 },
  barTrack: {
    flexDirection: 'row',
    height: 10,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.14)',
    overflow: 'hidden',
    gap: 2,
  },
  barSegment: { height: '100%' },
  legendGrid: { gap: 6 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
  legendText: { fontFamily: 'Manrope_500Medium', fontSize: 12, color: '#E2E8F0', flex: 1 },
  summaryRow: { flexDirection: 'row', gap: 10 },
  summaryCard: { flex: 1, borderRadius: 14, padding: 12, gap: 6 },
  summaryHeader: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  summaryTitle: { fontFamily: 'Manrope_700Bold', fontSize: 12, flex: 1 },
  summaryCount: { fontFamily: 'Sora_700Bold', fontSize: 20 },
  sectionTitle: { fontFamily: 'Sora_700Bold', fontSize: 14.5, color: '#142A10', marginTop: 4 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: '#E6ECE3',
  },
  breakdownRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingVertical: 12,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    minHeight: 56,
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: '#EDF6E5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTitle: { fontFamily: 'Manrope_700Bold', fontSize: 14, color: '#142A10' },
  rowDesc: { fontFamily: 'Manrope_500Medium', fontSize: 12, color: '#536052', marginTop: 2 },
  rowSubNote: { fontFamily: 'Manrope_500Medium', fontSize: 11, color: '#64748B', marginTop: 2 },
  sizeValue: { fontFamily: 'Manrope_700Bold', fontSize: 12.5, color: '#164521' },
  divider: { height: 1, backgroundColor: '#EEF2EC' },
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
  safeTitle: { fontFamily: 'Sora_700Bold', fontSize: 13.5, color: '#142A10' },
  safeDesc: { fontFamily: 'Manrope_500Medium', fontSize: 12, color: '#3F523D', marginTop: 3, lineHeight: 17 },
  toastWrap: { position: 'absolute', left: 16, right: 16, alignItems: 'center' },
  toastCard: { backgroundColor: '#142A10', paddingHorizontal: 14, paddingVertical: 11, borderRadius: 12 },
  toastText: { fontFamily: 'Manrope_600SemiBold', fontSize: 12.5, color: '#FFFFFF', textAlign: 'center' },
  dialogBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  dialogCard: { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 18, gap: 10 },
  dialogTitle: { fontFamily: 'Sora_700Bold', fontSize: 16, color: '#142A10' },
  dialogDesc: { fontFamily: 'Manrope_500Medium', fontSize: 13, color: '#536052', lineHeight: 19 },
  dialogActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 6 },
  dialogCancelBtn: { paddingHorizontal: 12, paddingVertical: 10, borderRadius: 10, backgroundColor: '#F1F5F9' },
  dialogCancelText: { fontFamily: 'Manrope_700Bold', fontSize: 12.5, color: '#334155' },
  dialogConfirmBtn: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 10, backgroundColor: '#08752B' },
  dialogConfirmText: { fontFamily: 'Manrope_700Bold', fontSize: 12.5, color: '#FFFFFF' },
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
  tamilBody: { fontFamily: 'NotoSansTamil_500Medium' },
});
