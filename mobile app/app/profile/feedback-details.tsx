import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useLanguage } from '../../context/LanguageContext';
import {
  deleteLocalFeedbackRecord,
  getLocalFeedbackById,
} from '../../services/feedbackService';
import type { LocalFeedbackRecord } from '../../types/feedback';
import {
  SUPPORT_COLORS,
  SupportNoticeBanner,
  SupportPrimaryButton,
  SupportScreenHeader,
} from '../../components/profile/support/SupportShared';

export default function FeedbackDetailsScreen() {
  const router = useRouter();
  const { localId } = useLocalSearchParams<{ localId?: string }>();
  const { t, language } = useLanguage();
  const isTamil = language === 'ta';
  const f = t.feedback;
  const [record, setRecord] = useState<LocalFeedbackRecord | null>(null);

  useEffect(() => {
    getLocalFeedbackById(localId).then((found) => setRecord(found ?? null));
  }, [localId]);

  const handleDelete = async () => {
    if (!record) return;
    await deleteLocalFeedbackRecord(record.localId);
    if (router.canGoBack()) router.back();
    else router.replace('/profile/feedback-history');
  };

  return (
    <View style={styles.root}>
      <SupportScreenHeader
        title={f.detailsTitle}
        subtitle={f.detailsSubtitle}
        fallbackRoute="/profile/feedback-history"
        isTamil={isTamil}
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {!record ? (
          <SupportNoticeBanner
            tone="warning"
            title={f.historyEmptyTitle}
            body={f.historyEmptyBody}
            isTamil={isTamil}
          />
        ) : (
          <>
            <View style={styles.card}>
              <View style={styles.badge}>
                <Text style={[styles.badgeText, isTamil && styles.tamilSemiBold]}>
                  {f.statusSavedLocally}
                </Text>
              </View>
              <Text style={[styles.subject, isTamil && styles.tamilBold]}>
                {record.subject}
              </Text>
              <Text style={styles.dateText}>
                {new Date(record.createdAt).toLocaleString()} • v{record.appVersion} ({record.platform})
              </Text>
              {record.rating > 0 ? (
                <Text style={styles.rating}>
                  {'★'.repeat(record.rating)}
                  {'☆'.repeat(5 - record.rating)}
                </Text>
              ) : null}
              <Text style={[styles.body, isTamil && styles.tamilRegular]}>
                {record.description}
              </Text>
              {record.attachments.length > 0 ? (
                <View style={styles.attBox}>
                  {record.attachments.map((a, idx) => (
                    <Text key={idx} style={styles.attItem}>
                      • {a.fileName}
                    </Text>
                  ))}
                </View>
              ) : null}
            </View>

            <SupportPrimaryButton
              label={f.deleteRecordBtn}
              onPress={handleDelete}
              variant="danger"
              isTamil={isTamil}
            />
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: SUPPORT_COLORS.bg },
  scroll: { flex: 1 },
  content: { padding: 16, paddingBottom: 36, gap: 16 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: SUPPORT_COLORS.border,
    padding: 16,
    gap: 8,
  },
  badge: {
    alignSelf: 'flex-start',
    backgroundColor: SUPPORT_COLORS.softGreen,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  badgeText: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 11.5,
    color: SUPPORT_COLORS.primary,
  },
  subject: {
    fontFamily: 'Sora_700Bold',
    fontSize: 16.5,
    color: SUPPORT_COLORS.forest,
  },
  dateText: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 12,
    color: SUPPORT_COLORS.textSecondary,
  },
  rating: { fontSize: 16, color: '#D97706' },
  body: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 14,
    lineHeight: 21,
    color: SUPPORT_COLORS.textPrimary,
    marginTop: 4,
  },
  attBox: {
    marginTop: 6,
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    padding: 10,
    gap: 4,
  },
  attItem: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 12.5,
    color: SUPPORT_COLORS.textSecondary,
  },
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
  tamilSemiBold: { fontFamily: 'NotoSansTamil_600SemiBold' },
  tamilRegular: { fontFamily: 'NotoSansTamil_400Regular' },
});
