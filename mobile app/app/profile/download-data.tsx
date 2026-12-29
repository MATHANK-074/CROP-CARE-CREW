import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useLanguage } from '../../context/LanguageContext';
import {
  DEFAULT_EXPORT_PREFS,
  loadDataExportPreferences,
  saveDataExportPreferences,
} from '../../services/privacyService';
import type { DataExportPreferences, ExportFormat, ExportScopeKey } from '../../types/privacy';
import {
  SUPPORT_COLORS,
  SupportNoticeBanner,
  SupportPrimaryButton,
  SupportScreenHeader,
  SupportSection,
} from '../../components/profile/support/SupportShared';

const SCOPE_OPTIONS: { key: ExportScopeKey; labelEn: string; labelTa: string }[] = [
  { key: 'profile', labelEn: 'Farmer Profile & Account Info', labelTa: 'விவசாயி சுயவிவரம் & கணக்கு' },
  { key: 'farms', labelEn: 'Farms, Districts & Boundaries', labelTa: 'பண்ணைகள் & மாவட்ட விவரம்' },
  { key: 'cropPlans', labelEn: 'Crop Care Plans & Tasks', labelTa: 'பயிர் பராமரிப்பு & பணிகள்' },
  { key: 'livestock', labelEn: 'Cattle, Milk & Feed Records', labelTa: 'மாடு, பால் & தீவனப் பதிவுகள்' },
  { key: 'marketNotes', labelEn: 'Market Watchlist & Notes', labelTa: 'சந்தை கண்காணிப்பு & குறிப்புகள்' },
  { key: 'activityLogs', labelEn: 'Sync & Activity Summary', labelTa: 'ஒத்திசைவு & செயல்பாட்டுச் சுருக்கம்' },
];

const FORMAT_OPTIONS: { key: ExportFormat; label: string }[] = [
  { key: 'json', label: 'JSON' },
  { key: 'csv', label: 'CSV' },
  { key: 'pdf', label: 'PDF Summary' },
];

export default function DownloadDataScreen() {
  const router = useRouter();
  const { t, language } = useLanguage();
  const isTamil = language === 'ta';
  const p = t.privacyData;
  const [prefs, setPrefs] = useState<DataExportPreferences>(DEFAULT_EXPORT_PREFS);
  const [previewReady, setPreviewReady] = useState(false);

  useEffect(() => {
    loadDataExportPreferences().then(setPrefs);
  }, []);

  const selectedCount = Object.values(prefs.selectedScopes).filter(Boolean).length;

  const toggleScope = (key: ExportScopeKey) => {
    setPreviewReady(false);
    const next: DataExportPreferences = {
      ...prefs,
      selectedScopes: { ...prefs.selectedScopes, [key]: !prefs.selectedScopes[key] },
    };
    setPrefs(next);
    saveDataExportPreferences(next);
  };

  const setFormat = (format: ExportFormat) => {
    setPreviewReady(false);
    const next = { ...prefs, format };
    setPrefs(next);
    saveDataExportPreferences(next);
  };

  return (
    <View style={styles.root}>
      <SupportScreenHeader
        title={p.downloadDataTitle}
        subtitle={p.downloadDataDesc}
        fallbackRoute="/profile/privacy-data"
        isTamil={isTamil}
      />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <SupportNoticeBanner
          tone="info"
          title={p.exportNoticeTitle}
          body={p.exportNoticeBody}
          isTamil={isTamil}
        />

        <SupportSection title={p.exportCategoriesTitle} isTamil={isTamil}>
          {SCOPE_OPTIONS.map((opt, idx) => (
            <View
              key={opt.key}
              style={[styles.scopeRow, idx < SCOPE_OPTIONS.length - 1 && styles.rowDivider]}
            >
              <Text style={[styles.scopeLabel, isTamil && styles.tamilSemiBold]}>
                {isTamil ? opt.labelTa : opt.labelEn}
              </Text>
              <Switch
                value={prefs.selectedScopes[opt.key]}
                onValueChange={() => toggleScope(opt.key)}
                trackColor={{ false: '#CBD5E1', true: '#74B75A' }}
                thumbColor={prefs.selectedScopes[opt.key] ? SUPPORT_COLORS.primary : '#F8FAFC'}
              />
            </View>
          ))}
        </SupportSection>

        <SupportSection title={p.exportFormatTitle} isTamil={isTamil}>
          <View style={styles.formatRow}>
            {FORMAT_OPTIONS.map((f) => {
              const active = prefs.format === f.key;
              return (
                <Pressable
                  key={f.key}
                  onPress={() => setFormat(f.key)}
                  style={[styles.formatPill, active && styles.formatPillActive]}
                  accessibilityRole="button"
                >
                  <Text style={[styles.formatText, active && styles.formatTextActive]}>
                    {f.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </SupportSection>

        <SupportPrimaryButton
          label={p.exportPrepareBtn}
          onPress={() => setPreviewReady(true)}
          disabled={selectedCount === 0}
          isTamil={isTamil}
        />

        {previewReady ? (
          <View style={styles.previewBox}>
            <Text style={[styles.previewTitle, isTamil && styles.tamilBold]}>
              {isTamil ? 'ஏற்றுமதி முன்னோட்டம் தயார்' : 'Export Request Preview Ready'}
            </Text>
            <Text style={[styles.previewBody, isTamil && styles.tamilRegular]}>
              {isTamil
                ? `${selectedCount} பிரிவுகள் (${prefs.format.toUpperCase()}) தேர்ந்தெடுக்கப்பட்டுள்ளன. உண்மையான கோப்பு உருவாக்கம் சர்வர் இணைப்புக்குப் பிறகு செயல்படும்.`
                : `Selected ${selectedCount} data categories in ${prefs.format.toUpperCase()} format. No file was downloaded because server export generation is pending backend integration.`}
            </Text>
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: SUPPORT_COLORS.bg },
  scroll: { flex: 1 },
  content: { padding: 16, paddingBottom: 36 },
  scopeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 12,
  },
  rowDivider: { borderBottomWidth: 1, borderBottomColor: '#EEF2EC' },
  scopeLabel: {
    flex: 1,
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 14,
    color: SUPPORT_COLORS.textPrimary,
  },
  formatRow: {
    flexDirection: 'row',
    padding: 12,
    gap: 10,
  },
  formatPill: {
    flex: 1,
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: SUPPORT_COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  formatPillActive: {
    backgroundColor: SUPPORT_COLORS.softGreen,
    borderColor: SUPPORT_COLORS.primary,
  },
  formatText: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 13.5,
    color: SUPPORT_COLORS.textSecondary,
  },
  formatTextActive: {
    color: SUPPORT_COLORS.primary,
    fontFamily: 'Sora_700Bold',
  },
  previewBox: {
    marginTop: 14,
    backgroundColor: SUPPORT_COLORS.softGreen,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#CFE6BF',
    padding: 14,
    gap: 4,
  },
  previewTitle: {
    fontFamily: 'Sora_700Bold',
    fontSize: 14,
    color: SUPPORT_COLORS.forest,
  },
  previewBody: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 13,
    lineHeight: 19,
    color: SUPPORT_COLORS.textPrimary,
  },
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
  tamilSemiBold: { fontFamily: 'NotoSansTamil_600SemiBold' },
  tamilRegular: { fontFamily: 'NotoSansTamil_400Regular' },
});
