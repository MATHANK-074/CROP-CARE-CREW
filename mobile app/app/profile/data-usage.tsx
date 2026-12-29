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
} from 'react-native';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { useLanguage } from '../../hooks';
import { useDataUsage } from '../../context/DataUsageContext';
import { ProfileHeader } from '../../components/profile/ProfileComponents';
import { formatStorageBytes } from '../../services/offlineStorageService';
import {
  DEFAULT_DATA_USAGE_DRAFT,
  areDataUsageDraftsEqual,
  loadReadOnlyDataUsageOverview,
  type DataUsageOverview,
  type DataUsagePeriod,
  type DataUsagePreferencesDraft,
  type ImageUploadQuality,
  type ModuleDataUsageRow,
} from '../../services/dataUsageService';

function ActivityGlyph({ size = 20, color = '#FFFFFF' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M3 12H7L10 5L14 19L17 12H21"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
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

function CheckGlyph({ size = 15, color = '#FFFFFF' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M5 13L9.5 17.5L19 7" stroke={color} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export default function DataUsageScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { language, t } = useLanguage();
  const {
    preferences: savedPreferences,
    saving,
    savePreferences,
    resetPreferences,
    getOverviewForPeriod,
  } = useDataUsage();
  const isTamil = language === 'ta';
  const du = t.dataUsage;

  const [period, setPeriod] = useState<DataUsagePeriod>('7d');
  const [draft, setDraft] = useState<DataUsagePreferencesDraft>(savedPreferences);
  const [savedBaseline, setSavedBaseline] = useState<DataUsagePreferencesDraft>(savedPreferences);
  const [overview, setOverview] = useState<DataUsageOverview>(() =>
    loadReadOnlyDataUsageOverview('7d')
  );
  const [qualityModalVisible, setQualityModalVisible] = useState(false);
  const [showResetModal, setShowResetModal] = useState(false);
  const [showUnsavedModal, setShowUnsavedModal] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const isDirty = !areDataUsageDraftsEqual(draft, savedBaseline);
  const isDirtyRef = useRef(isDirty);
  isDirtyRef.current = isDirty;

  useEffect(() => {
    setSavedBaseline(savedPreferences);
    if (!isDirtyRef.current) {
      setDraft(savedPreferences);
    }
  }, [savedPreferences]);

  useEffect(() => {
    let active = true;
    getOverviewForPeriod(period)
      .then((res) => {
        if (active) setOverview(res);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [getOverviewForPeriod, period]);

  useEffect(() => {
    if (!toastMessage) return undefined;
    const timer = setTimeout(() => setToastMessage(null), 3000);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  const qualityLabel = (q: ImageUploadQuality) => {
    if (q === 'low') return du.qualityLow;
    if (q === 'high') return du.qualityHigh;
    return du.qualityStandard;
  };

  const moduleLabel = (key: ModuleDataUsageRow['key']) => {
    switch (key) {
      case 'my_farm':
        return du.modMyFarm;
      case 'crop_management':
        return du.modCrop;
      case 'weather':
        return du.modWeather;
      case 'market':
        return du.modMarket;
      case 'livestock':
        return du.modLivestock;
      case 'feed_inventory':
        return du.modFeedInventory;
      case 'milk_production':
        return du.modMilkProduction;
      case 'dairy_finance':
        return du.modDairyFinance;
      default:
        return du.modOther;
    }
  };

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
          ? `${t.syncSettings.savedOnDevice}. ${t.syncSettings.pendingServerSync}`
          : du.previewSavedToast
      );
      if (navigateAfter) {
        if (router.canGoBack()) router.back();
        else router.replace('/profile');
      }
    } catch (err) {
      setToastMessage(err instanceof Error ? err.message : du.notAvailable);
    }
  };

  const handleConfirmReset = async () => {
    if (saving) return;
    setShowResetModal(false);
    try {
      const bundle = await resetPreferences();
      setDraft(bundle.preferences);
      setSavedBaseline(bundle.preferences);
      setToastMessage(du.previewSavedToast);
    } catch {
      setDraft(DEFAULT_DATA_USAGE_DRAFT);
      setToastMessage(`${t.syncSettings.savedOnDevice}. ${t.syncSettings.pendingServerSync}`);
    }
  };

  const handleBack = () => {
    if (isDirty) {
      if (Platform.OS === 'web') {
        setShowUnsavedModal(true);
      } else {
        Alert.alert(du.unsavedTitle, du.unsavedDesc, [
          { text: du.unsavedKeepEditing, style: 'cancel' },
          {
            text: du.unsavedDiscard,
            style: 'destructive',
            onPress: () => {
              setDraft(savedBaseline);
              if (router.canGoBack()) router.back();
              else router.replace('/profile');
            },
          },
          {
            text: du.unsavedSavePreview,
            onPress: () => handleSavePreview(true),
          },
        ]);
      }
      return;
    }
    if (router.canGoBack()) router.back();
    else router.replace('/profile');
  };

  const maxChartBytes = useMemo(
    () => Math.max(1, ...overview.dailyPoints.map((p) => p.totalBytes)),
    [overview.dailyPoints]
  );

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
        <ProfileHeader title={du.title} subtitle={du.subtitle} onBack={handleBack} />

        <View style={styles.body}>
          {/* Period Filter */}
          <View style={styles.periodRow}>
            {(
              [
                { key: 'today', label: du.periodToday },
                { key: '7d', label: du.period7d },
                { key: 'month', label: du.periodMonth },
              ] as Array<{ key: DataUsagePeriod; label: string }>
            ).map((opt) => {
              const active = period === opt.key;
              return (
                <Pressable
                  key={opt.key}
                  onPress={() => setPeriod(opt.key)}
                  style={[styles.periodChip, active && styles.periodChipActive]}
                >
                  <Text
                    style={[
                      styles.periodChipText,
                      active && styles.periodChipTextActive,
                      isTamil && styles.tamilBold,
                    ]}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Forest-Green Summary Card */}
          <View style={styles.heroCard}>
            <View style={styles.heroTop}>
              <View style={styles.heroIconWrap}>
                <ActivityGlyph size={20} color="#FFFFFF" />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={[styles.heroLabel, isTamil && styles.tamilBody]}>
                  {du.estimatedUsage}
                </Text>
                <Text style={styles.heroValue}>
                  {formatStorageBytes(overview.totalEstimatedBytes, du.notAvailable)}
                </Text>
              </View>
            </View>

            <View style={styles.heroSplitRow}>
              <View style={styles.heroMetric}>
                <Text style={[styles.heroMetricLabel, isTamil && styles.tamilBody]}>
                  {du.downloadedData}
                </Text>
                <Text style={styles.heroMetricValue}>
                  {formatStorageBytes(overview.downloadedBytes, du.notAvailable)}
                </Text>
              </View>
              <View style={styles.heroMetric}>
                <Text style={[styles.heroMetricLabel, isTamil && styles.tamilBody]}>
                  {du.uploadedData}
                </Text>
                <Text style={styles.heroMetricValue}>
                  {formatStorageBytes(overview.uploadedBytes, du.notAvailable)}
                </Text>
              </View>
            </View>

            <Text style={[styles.heroNote, isTamil && styles.tamilBody]}>
              {du.appEstimateNote}
            </Text>
          </View>

          {/* Two Informational Network Cards */}
          <View style={styles.networkRow}>
            <View style={[styles.networkCard, { backgroundColor: '#EDF6E5' }]}>
              <Text style={[styles.networkLabel, { color: '#164521' }, isTamil && styles.tamilBold]}>
                {du.mobileData}
              </Text>
              <Text style={[styles.networkVal, { color: '#142A10' }]}>
                {formatStorageBytes(overview.mobileDataBytes, du.notAvailable)}
              </Text>
            </View>
            <View style={[styles.networkCard, { backgroundColor: '#E0F2FE' }]}>
              <Text style={[styles.networkLabel, { color: '#075985' }, isTamil && styles.tamilBold]}>
                {du.wifiData}
              </Text>
              <Text style={[styles.networkVal, { color: '#0C4A6E' }]}>
                {formatStorageBytes(overview.wifiDataBytes, du.notAvailable)}
              </Text>
            </View>
          </View>

          {/* Daily Bar Chart Card */}
          <View style={styles.card}>
            <Text style={[styles.cardTitle, isTamil && styles.tamilBold]}>
              {du.dailyChartTitle}
            </Text>
            {!overview.instrumentationAvailable || overview.dailyPoints.length === 0 ? (
              <Text style={[styles.unavailableText, isTamil && styles.tamilBody]}>
                {du.dailyChartUnavailable}
              </Text>
            ) : (
              <View style={styles.chartRow}>
                {overview.dailyPoints.map((pt) => {
                  const pct = Math.max(8, Math.round((pt.totalBytes / maxChartBytes) * 100));
                  return (
                    <View key={pt.dateLabel} style={styles.barCol}>
                      <View style={styles.barWrap}>
                        <View style={[styles.barFill, { height: `${pct}%` }]} />
                      </View>
                      <Text style={styles.barDate}>{pt.dateLabel}</Text>
                    </View>
                  );
                })}
              </View>
            )}
          </View>

          {/* Data Saving Preferences */}
          <Text style={[styles.sectionTitle, isTamil && styles.tamilBold]}>
            {du.preferencesTitle}
          </Text>
          <View style={styles.card}>
            {/* Data Saver Mode */}
            <View style={styles.prefRow}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={[styles.rowTitle, isTamil && styles.tamilBold]}>
                  {du.dataSaverTitle}
                </Text>
                <Text style={[styles.rowDesc, isTamil && styles.tamilBody]}>
                  {du.dataSaverDesc}
                </Text>
                {draft.dataSaverMode && (
                  <Text style={[styles.helperNote, isTamil && styles.tamilBody]}>
                    {du.dataSaverActiveNote}
                  </Text>
                )}
              </View>
              <Switch
                value={draft.dataSaverMode}
                onValueChange={(val) => setDraft((prev) => ({ ...prev, dataSaverMode: val }))}
                trackColor={{ false: '#CBD5E1', true: '#166534' }}
                thumbColor="#FFFFFF"
              />
            </View>

            <View style={styles.divider} />

            {/* Auto-download Media */}
            <View style={[styles.prefRow, draft.dataSaverMode && styles.dimmedRow]}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={[styles.rowTitle, isTamil && styles.tamilBold]}>
                  {du.autoDownloadTitle}
                </Text>
                <Text style={[styles.rowDesc, isTamil && styles.tamilBody]}>
                  {du.autoDownloadDesc}
                </Text>
              </View>
              <Switch
                value={draft.autoDownloadMedia}
                onValueChange={(val) =>
                  setDraft((prev) => ({ ...prev, autoDownloadMedia: val }))
                }
                trackColor={{ false: '#CBD5E1', true: '#166534' }}
                thumbColor="#FFFFFF"
              />
            </View>

            <View style={styles.divider} />

            {/* Preload Content */}
            <View style={[styles.prefRow, draft.dataSaverMode && styles.dimmedRow]}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={[styles.rowTitle, isTamil && styles.tamilBold]}>
                  {du.preloadTitle}
                </Text>
                <Text style={[styles.rowDesc, isTamil && styles.tamilBody]}>
                  {du.preloadDesc}
                </Text>
              </View>
              <Switch
                value={draft.preloadContent}
                onValueChange={(val) =>
                  setDraft((prev) => ({ ...prev, preloadContent: val }))
                }
                trackColor={{ false: '#CBD5E1', true: '#166534' }}
                thumbColor="#FFFFFF"
              />
            </View>

            <View style={styles.divider} />

            {/* Image Upload Quality */}
            <Pressable
              onPress={() => setQualityModalVisible(true)}
              style={styles.prefRow}
              accessibilityRole="button"
            >
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={[styles.rowTitle, isTamil && styles.tamilBold]}>
                  {du.imageQualityTitle}
                </Text>
                <Text style={[styles.rowDesc, isTamil && styles.tamilBody]}>
                  {du.imageQualityDesc}
                </Text>
                <Text style={[styles.helperNote, isTamil && styles.tamilBody]}>
                  {du.imageQualityAiNote}
                </Text>
              </View>
              <View style={styles.valuePill}>
                <Text style={[styles.valuePillText, isTamil && styles.tamilBold]}>
                  {qualityLabel(draft.imageUploadQuality)}
                </Text>
                <ChevronRightGlyph size={14} color="#164521" />
              </View>
            </Pressable>
          </View>

          {/* Usage by Module */}
          <Text style={[styles.sectionTitle, isTamil && styles.tamilBold]}>
            {du.moduleBreakdownTitle}
          </Text>
          <View style={styles.card}>
            {!overview.instrumentationAvailable && (
              <Text style={[styles.unavailableBanner, isTamil && styles.tamilBody]}>
                {du.moduleBreakdownUnavailable}
              </Text>
            )}
            {overview.moduleRows.map((row, idx) => (
              <React.Fragment key={row.key}>
                {idx > 0 && <View style={styles.divider} />}
                <View style={styles.moduleRow}>
                  <Text style={[styles.rowTitle, isTamil && styles.tamilBold]}>
                    {moduleLabel(row.key)}
                  </Text>
                  <Text style={[styles.moduleVal, isTamil && styles.tamilBody]}>
                    {row.bytes !== null
                      ? `${formatStorageBytes(row.bytes, du.notAvailable)}${
                          row.percentage !== null ? ` (${row.percentage}%)` : ''
                        }`
                      : du.notAvailable}
                  </Text>
                </View>
              </React.Fragment>
            ))}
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
              >
                {saving ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <CheckGlyph size={16} color="#FFFFFF" />
                )}
                <Text style={[styles.saveBtnText, isTamil && styles.tamilBold]}>
                  {du.savePreferences}
                </Text>
              </Pressable>

              <Pressable
                onPress={() => setShowResetModal(true)}
                disabled={saving}
                style={styles.resetBtn}
                accessibilityRole="button"
              >
                <Text style={[styles.resetBtnText, isTamil && styles.tamilBold]}>
                  {du.resetToDefault}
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
            <Text style={[styles.toastText, isTamil && styles.tamilBody]}>{toastMessage}</Text>
          </View>
        </View>
      )}

      {/* Quality Picker Modal */}
      <Modal
        visible={qualityModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setQualityModalVisible(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setQualityModalVisible(false)}>
          <Pressable style={styles.sheetContainer} onPress={() => {}}>
            <View style={styles.sheetHandle} />
            <Text style={[styles.sheetTitle, isTamil && styles.tamilBold]}>
              {du.imageQualityTitle}
            </Text>
            {(['low', 'standard', 'high'] as ImageUploadQuality[]).map((opt) => {
              const selected = draft.imageUploadQuality === opt;
              return (
                <Pressable
                  key={opt}
                  onPress={() => {
                    setDraft((prev) => ({ ...prev, imageUploadQuality: opt }));
                    setQualityModalVisible(false);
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
                    {qualityLabel(opt)}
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
              {du.resetDialogTitle}
            </Text>
            <Text style={[styles.dialogDesc, isTamil && styles.tamilBody]}>
              {du.resetDialogDesc}
            </Text>
            <View style={styles.dialogActions}>
              <Pressable onPress={() => setShowResetModal(false)} style={styles.dialogCancelBtn}>
                <Text style={[styles.dialogCancelText, isTamil && styles.tamilBold]}>
                  {du.resetCancel}
                </Text>
              </Pressable>
              <Pressable onPress={handleConfirmReset} style={styles.dialogConfirmBtn}>
                <Text style={[styles.dialogConfirmText, isTamil && styles.tamilBold]}>
                  {du.resetConfirm}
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
              {du.unsavedTitle}
            </Text>
            <Text style={[styles.dialogDesc, isTamil && styles.tamilBody]}>
              {du.unsavedDesc}
            </Text>
            <View style={styles.dialogActions}>
              <Pressable onPress={() => setShowUnsavedModal(false)} style={styles.dialogCancelBtn}>
                <Text style={[styles.dialogCancelText, isTamil && styles.tamilBold]}>
                  {du.unsavedKeepEditing}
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
                  {du.unsavedDiscard}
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
                  {du.unsavedSavePreview}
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
  periodRow: { flexDirection: 'row', gap: 8 },
  periodChip: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DCE5D7',
    alignItems: 'center',
  },
  periodChipActive: { backgroundColor: '#142A10', borderColor: '#142A10' },
  periodChipText: { fontFamily: 'Manrope_600SemiBold', fontSize: 12, color: '#334155' },
  periodChipTextActive: { color: '#FFFFFF' },
  heroCard: { backgroundColor: '#142A10', borderRadius: 18, padding: 16, gap: 12 },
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
  heroValue: { fontFamily: 'Sora_700Bold', fontSize: 21, color: '#FFFFFF', marginTop: 2 },
  heroSplitRow: {
    flexDirection: 'row',
    gap: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.12)',
  },
  heroMetric: { flex: 1, gap: 2 },
  heroMetricLabel: { fontFamily: 'Manrope_500Medium', fontSize: 11.5, color: '#CBD5E1' },
  heroMetricValue: { fontFamily: 'Sora_700Bold', fontSize: 14, color: '#FFFFFF' },
  heroNote: { fontFamily: 'Manrope_500Medium', fontSize: 11, color: '#CBD5E1', lineHeight: 16 },
  networkRow: { flexDirection: 'row', gap: 10 },
  networkCard: { flex: 1, borderRadius: 14, padding: 12, gap: 4 },
  networkLabel: { fontFamily: 'Manrope_700Bold', fontSize: 12 },
  networkVal: { fontFamily: 'Sora_700Bold', fontSize: 15 },
  sectionTitle: { fontFamily: 'Sora_700Bold', fontSize: 14.5, color: '#142A10', marginTop: 4 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#E6ECE3',
  },
  cardTitle: { fontFamily: 'Sora_700Bold', fontSize: 14, color: '#142A10', marginBottom: 6 },
  unavailableText: { fontFamily: 'Manrope_500Medium', fontSize: 12.5, color: '#64748B', paddingVertical: 8 },
  unavailableBanner: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 12,
    color: '#64748B',
    paddingVertical: 6,
  },
  chartRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, height: 110, paddingTop: 10 },
  barCol: { flex: 1, alignItems: 'center', gap: 4 },
  barWrap: { flex: 1, width: '100%', justifyContent: 'flex-end', alignItems: 'center' },
  barFill: { width: 16, borderRadius: 6, backgroundColor: '#08752B' },
  barDate: { fontFamily: 'Manrope_500Medium', fontSize: 10, color: '#64748B' },
  prefRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    minHeight: 56,
  },
  dimmedRow: { opacity: 0.72 },
  rowTitle: { fontFamily: 'Manrope_700Bold', fontSize: 14, color: '#142A10' },
  rowDesc: { fontFamily: 'Manrope_500Medium', fontSize: 12, color: '#536052', marginTop: 2 },
  helperNote: { fontFamily: 'Manrope_500Medium', fontSize: 11, color: '#64748B', marginTop: 3, lineHeight: 15 },
  valuePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#EDF6E5',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
  },
  valuePillText: { fontFamily: 'Manrope_700Bold', fontSize: 12, color: '#164521' },
  moduleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 11,
    gap: 10,
  },
  moduleVal: { fontFamily: 'Manrope_600SemiBold', fontSize: 12.5, color: '#64748B' },
  divider: { height: 1, backgroundColor: '#EEF2EC' },
  actionsWrap: { gap: 10, marginTop: 4 },
  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#08752B',
    minHeight: 48,
    borderRadius: 14,
  },
  saveBtnText: { fontFamily: 'Sora_700Bold', fontSize: 14.5, color: '#FFFFFF' },
  resetBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5C0',
    minHeight: 48,
    borderRadius: 14,
  },
  resetBtnText: { fontFamily: 'Manrope_700Bold', fontSize: 13.5, color: '#164521' },
  toastWrap: { position: 'absolute', left: 16, right: 16, alignItems: 'center' },
  toastCard: { backgroundColor: '#142A10', paddingHorizontal: 14, paddingVertical: 11, borderRadius: 12 },
  toastText: { fontFamily: 'Manrope_600SemiBold', fontSize: 12.5, color: '#FFFFFF', textAlign: 'center' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.45)', justifyContent: 'flex-end' },
  sheetContainer: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 24,
    gap: 8,
  },
  sheetHandle: { width: 40, height: 4, borderRadius: 999, backgroundColor: '#CBD5E1', alignSelf: 'center', marginBottom: 6 },
  sheetTitle: { fontFamily: 'Sora_700Bold', fontSize: 15.5, color: '#142A10', marginBottom: 4 },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 13,
    borderRadius: 12,
    backgroundColor: '#F8FAFC',
  },
  optionRowSelected: { backgroundColor: '#EDF6E5', borderWidth: 1, borderColor: '#08752B' },
  optionLabel: { fontFamily: 'Manrope_600SemiBold', fontSize: 14, color: '#1E293B' },
  optionLabelSelected: { color: '#142A10', fontFamily: 'Manrope_700Bold' },
  optionCheck: { width: 22, height: 22, borderRadius: 11, backgroundColor: '#08752B', alignItems: 'center', justifyContent: 'center' },
  dialogBackdrop: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.5)', justifyContent: 'center', paddingHorizontal: 20 },
  dialogCard: { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 18, gap: 10 },
  dialogTitle: { fontFamily: 'Sora_700Bold', fontSize: 16, color: '#142A10' },
  dialogDesc: { fontFamily: 'Manrope_500Medium', fontSize: 13, color: '#536052', lineHeight: 19 },
  dialogActions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 8, marginTop: 6 },
  dialogCancelBtn: { paddingHorizontal: 12, paddingVertical: 10, borderRadius: 10, backgroundColor: '#F1F5F9' },
  dialogCancelText: { fontFamily: 'Manrope_700Bold', fontSize: 12.5, color: '#334155' },
  dialogConfirmBtn: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 10, backgroundColor: '#08752B' },
  dialogConfirmText: { fontFamily: 'Manrope_700Bold', fontSize: 12.5, color: '#FFFFFF' },
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
  tamilBody: { fontFamily: 'NotoSansTamil_500Medium' },
});
