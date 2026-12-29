import React, { useEffect, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { useLanguage } from '../../context/LanguageContext';
import {
  clearFeedbackDraft,
  createEmptyFeedbackDraft,
  getLocalDeviceDiagnosticSummary,
  loadFeedbackDraft,
  saveDraftAsLocalFeedbackRecord,
  saveFeedbackDraft,
} from '../../services/feedbackService';
import type { FeedbackCategory, FeedbackDraft } from '../../types/feedback';
import {
  SUPPORT_COLORS,
  SupportNoticeBanner,
  SupportPrimaryButton,
  SupportScreenHeader,
} from '../../components/profile/support/SupportShared';

const CATEGORIES: { key: FeedbackCategory; en: string; ta: string }[] = [
  { key: 'general_feedback', en: 'General', ta: 'பொது' },
  { key: 'bug_report', en: 'Bug Report', ta: 'பிழை' },
  { key: 'feature_request', en: 'Feature Idea', ta: 'புதிய யோசனை' },
  { key: 'crop_data_issue', en: 'Crop Data', ta: 'பயிர் தகவல்' },
  { key: 'market_price_issue', en: 'Market Prices', ta: 'சந்தை விலை' },
  { key: 'livestock_issue', en: 'Livestock', ta: 'கால்நடை' },
];

export default function FeedbackScreen() {
  const router = useRouter();
  const { t, language } = useLanguage();
  const isTamil = language === 'ta';
  const f = t.feedback;

  const [draft, setDraft] = useState<FeedbackDraft>(createEmptyFeedbackDraft());
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    loadFeedbackDraft().then(setDraft);
  }, []);

  const deviceSummary = getLocalDeviceDiagnosticSummary();

  const handlePickImage = async () => {
    if (draft.attachments.length >= 3) return;
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.7,
      });
      if (!result.canceled && result.assets?.length) {
        const asset = result.assets[0];
        const next: FeedbackDraft = {
          ...draft,
          attachments: [
            ...draft.attachments,
            {
              uri: asset.uri,
              fileName: asset.fileName ?? `image-${draft.attachments.length + 1}.jpg`,
              mimeType: asset.mimeType,
              fileSize: asset.fileSize,
            },
          ],
        };
        setDraft(next);
        await saveFeedbackDraft(next);
      }
    } catch {
      // Ignore picker cancel or web errors
    }
  };

  const handleRemoveAttachment = async (idx: number) => {
    const next: FeedbackDraft = {
      ...draft,
      attachments: draft.attachments.filter((_, i) => i !== idx),
    };
    setDraft(next);
    await saveFeedbackDraft(next);
  };

  const handleSaveDraft = async () => {
    setErrorMsg(null);
    await saveFeedbackDraft(draft);
    setNotice(f.draftSavedToast);
  };

  const handleSaveLocalRecord = async () => {
    setNotice(null);
    if (!draft.subject.trim()) {
      setErrorMsg(f.validationSubjectRequired);
      return;
    }
    if (!draft.description.trim()) {
      setErrorMsg(f.validationDescriptionRequired);
      return;
    }
    setErrorMsg(null);
    await saveDraftAsLocalFeedbackRecord(draft);
    setDraft(createEmptyFeedbackDraft());
    setNotice(f.localSavedToast);
  };

  const handleClear = async () => {
    await clearFeedbackDraft();
    setDraft(createEmptyFeedbackDraft());
    setErrorMsg(null);
    setNotice(null);
  };

  return (
    <View style={styles.root}>
      <SupportScreenHeader
        title={f.title}
        subtitle={f.subtitle}
        fallbackRoute="/profile"
        isTamil={isTamil}
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <SupportNoticeBanner
          tone="info"
          title={f.draftNoticeTitle}
          body={f.draftNoticeBody}
          isTamil={isTamil}
        />

        {notice ? (
          <SupportNoticeBanner tone="success" title={notice} body="" isTamil={isTamil} />
        ) : null}

        {errorMsg ? (
          <SupportNoticeBanner tone="danger" title={errorMsg} body="" isTamil={isTamil} />
        ) : null}

        <View style={styles.card}>
          <Text style={[styles.label, isTamil && styles.tamilBold]}>{f.categoryLabel}</Text>
          <View style={styles.chipWrap}>
            {CATEGORIES.map((c) => {
              const active = draft.category === c.key;
              return (
                <Pressable
                  key={c.key}
                  onPress={() => setDraft((p) => ({ ...p, category: c.key }))}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      active && styles.chipTextActive,
                      isTamil && styles.tamilSemiBold,
                    ]}
                  >
                    {isTamil ? c.ta : c.en}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={[styles.label, isTamil && styles.tamilBold]}>{f.ratingLabel}</Text>
          <View style={styles.ratingRow}>
            {[1, 2, 3, 4, 5].map((star) => {
              const active = draft.rating >= star;
              return (
                <Pressable
                  key={star}
                  onPress={() => setDraft((p) => ({ ...p, rating: star }))}
                  style={[styles.starBtn, active && styles.starBtnActive]}
                >
                  <Text style={[styles.starText, active && styles.starTextActive]}>★</Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={[styles.label, isTamil && styles.tamilBold]}>{f.subjectLabel}</Text>
          <TextInput
            value={draft.subject}
            onChangeText={(v) => setDraft((p) => ({ ...p, subject: v }))}
            placeholder={f.subjectPlaceholder}
            placeholderTextColor="#94A3B8"
            style={[styles.input, isTamil && styles.tamilRegular]}
          />

          <Text style={[styles.label, isTamil && styles.tamilBold]}>{f.descriptionLabel}</Text>
          <TextInput
            value={draft.description}
            onChangeText={(v) => setDraft((p) => ({ ...p, description: v }))}
            placeholder={f.descriptionPlaceholder}
            placeholderTextColor="#94A3B8"
            multiline
            numberOfLines={4}
            textAlignVertical="top"
            style={[styles.input, styles.textArea, isTamil && styles.tamilRegular]}
          />

          <View style={styles.attachHeader}>
            <Text style={[styles.label, isTamil && styles.tamilBold]}>{f.attachmentsLabel}</Text>
            {draft.attachments.length < 3 ? (
              <Pressable onPress={handlePickImage} style={styles.addImgBtn}>
                <Text style={[styles.addImgText, isTamil && styles.tamilSemiBold]}>
                  + {f.addScreenshotBtn}
                </Text>
              </Pressable>
            ) : null}
          </View>

          {draft.attachments.map((att, idx) => (
            <View key={idx} style={styles.attRow}>
              <Text numberOfLines={1} style={styles.attName}>
                {att.fileName}
              </Text>
              <Pressable onPress={() => handleRemoveAttachment(idx)}>
                <Text style={[styles.removeText, isTamil && styles.tamilSemiBold]}>
                  {f.removeAttachment}
                </Text>
              </Pressable>
            </View>
          ))}

          <View style={styles.deviceRow}>
            <View style={styles.deviceTextWrap}>
              <Text style={[styles.deviceTitle, isTamil && styles.tamilSemiBold]}>
                {f.deviceInfoToggle}
              </Text>
              <Text style={[styles.deviceSub, isTamil && styles.tamilRegular]}>
                {deviceSummary}
              </Text>
            </View>
            <Switch
              value={draft.includeDeviceInfo}
              onValueChange={(v) => setDraft((p) => ({ ...p, includeDeviceInfo: v }))}
              trackColor={{ false: '#CBD5E1', true: '#74B75A' }}
              thumbColor={draft.includeDeviceInfo ? SUPPORT_COLORS.primary : '#F8FAFC'}
            />
          </View>
        </View>

        <View style={styles.actionsWrap}>
          <SupportPrimaryButton
            label={f.saveLocalRecordBtn}
            onPress={handleSaveLocalRecord}
            isTamil={isTamil}
          />
          <View style={styles.secondaryRow}>
            <View style={styles.flexHalf}>
              <SupportPrimaryButton
                label={f.saveDraftBtn}
                onPress={handleSaveDraft}
                variant="secondary"
                isTamil={isTamil}
              />
            </View>
            <View style={styles.flexHalf}>
              <SupportPrimaryButton
                label={f.viewHistoryBtn}
                onPress={() => router.push('/profile/feedback-history')}
                variant="secondary"
                isTamil={isTamil}
              />
            </View>
          </View>
          <Pressable onPress={handleClear} style={styles.clearLink}>
            <Text style={[styles.clearLinkText, isTamil && styles.tamilSemiBold]}>
              {f.clearDraftBtn}
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: SUPPORT_COLORS.bg },
  scroll: { flex: 1 },
  content: { padding: 16, paddingBottom: 36 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: SUPPORT_COLORS.border,
    padding: 15,
    gap: 10,
    marginBottom: 16,
  },
  label: {
    fontFamily: 'Sora_700Bold',
    fontSize: 13.5,
    color: SUPPORT_COLORS.forest,
    marginTop: 4,
  },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: SUPPORT_COLORS.border,
    backgroundColor: '#FAFBF9',
  },
  chipActive: {
    backgroundColor: SUPPORT_COLORS.softGreen,
    borderColor: SUPPORT_COLORS.primary,
  },
  chipText: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 12.5,
    color: SUPPORT_COLORS.textSecondary,
  },
  chipTextActive: { color: SUPPORT_COLORS.primary },
  ratingRow: { flexDirection: 'row', gap: 8 },
  starBtn: {
    width: 42,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: SUPPORT_COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FAFBF9',
  },
  starBtnActive: {
    backgroundColor: SUPPORT_COLORS.warningBg,
    borderColor: '#F59E0B',
  },
  starText: { fontSize: 18, color: '#94A3B8' },
  starTextActive: { color: '#D97706' },
  input: {
    minHeight: 46,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: SUPPORT_COLORS.border,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: 'Manrope_500Medium',
    fontSize: 14,
    color: SUPPORT_COLORS.textPrimary,
    backgroundColor: '#FAFBF9',
    minWidth: 0,
  },
  textArea: { minHeight: 105 },
  attachHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  addImgBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: SUPPORT_COLORS.softGreen,
  },
  addImgText: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 12.5,
    color: SUPPORT_COLORS.primary,
  },
  attRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 10,
  },
  attName: {
    flex: 1,
    fontFamily: 'Manrope_500Medium',
    fontSize: 12.5,
    color: SUPPORT_COLORS.textPrimary,
  },
  removeText: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 12.5,
    color: SUPPORT_COLORS.dangerText,
  },
  deviceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#EEF2EC',
    gap: 10,
  },
  deviceTextWrap: { flex: 1, minWidth: 0 },
  deviceTitle: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 13.5,
    color: SUPPORT_COLORS.forest,
  },
  deviceSub: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 12,
    color: SUPPORT_COLORS.textSecondary,
    marginTop: 2,
  },
  actionsWrap: { gap: 10 },
  secondaryRow: { flexDirection: 'row', gap: 10 },
  flexHalf: { flex: 1 },
  clearLink: { alignItems: 'center', paddingVertical: 8 },
  clearLinkText: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 13,
    color: SUPPORT_COLORS.textSecondary,
  },
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
  tamilSemiBold: { fontFamily: 'NotoSansTamil_600SemiBold' },
  tamilRegular: { fontFamily: 'NotoSansTamil_400Regular' },
});
