import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useLanguage } from '../../context/LanguageContext';
import {
  DEFAULT_PRIVACY_PREFS,
  loadPrivacyPreferences,
  savePrivacyPreferences,
} from '../../services/privacyService';
import type { PrivacyPreferencesState } from '../../types/privacy';
import {
  SUPPORT_COLORS,
  SupportIcon,
  SupportNoticeBanner,
  SupportPrimaryButton,
  SupportScreenHeader,
  SupportSection,
  SupportToggleRow,
} from '../../components/profile/support/SupportShared';

export default function PrivacyPreferencesScreen() {
  const router = useRouter();
  const { t, language } = useLanguage();
  const isTamil = language === 'ta';
  const p = t.privacyData;
  const [initial, setInitial] = useState<PrivacyPreferencesState>(DEFAULT_PRIVACY_PREFS);
  const [draft, setDraft] = useState<PrivacyPreferencesState>(DEFAULT_PRIVACY_PREFS);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    loadPrivacyPreferences().then((loaded) => {
      setInitial(loaded);
      setDraft(loaded);
    });
  }, []);

  const isDirty = JSON.stringify(initial) !== JSON.stringify(draft);

  const handleSave = async () => {
    const saved = await savePrivacyPreferences(draft);
    setInitial(saved);
    setDraft(saved);
    setSavedNotice(true);
  };

  const handleReset = async () => {
    const saved = await savePrivacyPreferences(DEFAULT_PRIVACY_PREFS);
    setInitial(saved);
    setDraft(saved);
    setSavedNotice(true);
  };

  return (
    <View style={styles.root}>
      <SupportScreenHeader
        title={p.privacyPrefsTitle}
        subtitle={p.privacyPrefsDesc}
        fallbackRoute="/profile/privacy-data"
        isTamil={isTamil}
      />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {savedNotice ? (
          <SupportNoticeBanner
            tone="success"
            title={isTamil ? 'சேமிக்கப்பட்டது' : 'Saved Locally'}
            body={p.savedLocallyMsg}
            isTamil={isTamil}
          />
        ) : null}

        <SupportSection
          title={isTamil ? 'விருப்பத் தரவு & இருப்பிடம்' : 'Optional Data & Relevance'}
          isTamil={isTamil}
        >
          <SupportToggleRow
            icon={<SupportIcon name="cloud" />}
            title={isTamil ? 'அடிப்படை ஒத்திசைவு நிலை' : 'Essential Sync Health'}
            subtitle={
              isTamil
                ? 'ஆஃப்லைன் பதிவுகளைப் பாதுகாக்க எப்போதும் இயக்கத்தில் இருக்கும்'
                : 'Always active so offline farm & cattle records sync safely'
            }
            value={draft.essentialSyncTelemetry}
            onValueChange={() => {}}
            disabled
            isTamil={isTamil}
          />
          <SupportToggleRow
            icon={<SupportIcon name="shield" />}
            title={isTamil ? 'விருப்ப பிழை அறிக்கைகள்' : 'Optional Diagnostics'}
            subtitle={
              isTamil
                ? 'செயலி பிழைகளைக் கண்டறிய உதவும் அநாமதேயத் தகவல்'
                : 'Share anonymous stability diagnostics when connected'
            }
            value={draft.optionalCrashReports}
            onValueChange={(v) => {
              setSavedNotice(false);
              setDraft((prev) => ({ ...prev, optionalCrashReports: v }));
            }}
            isTamil={isTamil}
          />
          <SupportToggleRow
            icon={<SupportIcon name="leaf" />}
            title={isTamil ? 'தனிப்பயன் வேளாண் வழிகாட்டல்' : 'Personalized Crop & Dairy Tips'}
            subtitle={
              isTamil
                ? 'உங்கள் பண்ணைப் பயிர்களுக்கு ஏற்ப உதவிப் பரிந்துரைகள்'
                : 'Tailor help guides based on your registered crops and cows'
            }
            value={draft.personalizedGuidance}
            onValueChange={(v) => {
              setSavedNotice(false);
              setDraft((prev) => ({ ...prev, personalizedGuidance: v }));
            }}
            isTamil={isTamil}
          />
          <SupportToggleRow
            icon={<SupportIcon name="chart" />}
            title={isTamil ? 'மாவட்ட சந்தை பொருத்தம்' : 'District Market Relevance'}
            subtitle={
              isTamil
                ? 'உங்கள் பண்ணை மாவட்டத்திற்கு ஏற்ப சந்தை விலைகளை முதலில் காட்டு'
                : 'Prioritize mandi rates matching your saved farm district'
            }
            value={draft.marketLocationRelevance}
            onValueChange={(v) => {
              setSavedNotice(false);
              setDraft((prev) => ({ ...prev, marketLocationRelevance: v }));
            }}
            showDivider={false}
            isTamil={isTamil}
          />
        </SupportSection>

        {isDirty ? (
          <View style={styles.actionsWrap}>
            <SupportPrimaryButton label={p.savePreferences} onPress={handleSave} isTamil={isTamil} />
            <SupportPrimaryButton
              label={p.resetDefaults}
              onPress={handleReset}
              variant="secondary"
              isTamil={isTamil}
            />
          </View>
        ) : (
          <Text style={[styles.hint, isTamil && styles.tamilRegular]}>
            {isTamil
              ? 'மாற்றங்களைச் செய்தால் சேமிக்கும் பொத்தான் தோன்றும்.'
              : 'Changes are stored locally on your device.'}
          </Text>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: SUPPORT_COLORS.bg },
  scroll: { flex: 1 },
  content: { padding: 16, paddingBottom: 36 },
  actionsWrap: { gap: 10, marginTop: 4 },
  hint: {
    textAlign: 'center',
    fontFamily: 'Manrope_500Medium',
    fontSize: 12.5,
    color: SUPPORT_COLORS.textSecondary,
    marginTop: 6,
  },
  tamilRegular: { fontFamily: 'NotoSansTamil_400Regular' },
});
