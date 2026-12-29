import React, { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useLanguage } from '../../context/LanguageContext';
import { loadLocalFeedbackRecords } from '../../services/feedbackService';
import type { LocalFeedbackRecord } from '../../types/feedback';
import {
  ChevronRightSmall,
  SUPPORT_COLORS,
  SupportNoticeBanner,
  SupportScreenHeader,
} from '../../components/profile/support/SupportShared';

export default function FeedbackHistoryScreen() {
  const router = useRouter();
  const { t, language } = useLanguage();
  const isTamil = language === 'ta';
  const f = t.feedback;
  const [records, setRecords] = useState<LocalFeedbackRecord[]>([]);

  useFocusEffect(
    useCallback(() => {
      loadLocalFeedbackRecords().then(setRecords);
    }, [])
  );

  return (
    <View style={styles.root}>
      <SupportScreenHeader
        title={f.historyTitle}
        subtitle={f.historySubtitle}
        fallbackRoute="/profile/feedback"
        isTamil={isTamil}
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {records.length === 0 ? (
          <SupportNoticeBanner
            tone="info"
            title={f.historyEmptyTitle}
            body={f.historyEmptyBody}
            isTamil={isTamil}
          />
        ) : (
          <View style={styles.listCard}>
            {records.map((rec, idx) => (
              <Pressable
                key={rec.localId}
                onPress={() =>
                  router.push({
                    pathname: '/profile/feedback-details',
                    params: { localId: rec.localId },
                  })
                }
                style={[styles.row, idx < records.length - 1 && styles.rowDivider]}
              >
                <View style={styles.textWrap}>
                  <Text style={[styles.subject, isTamil && styles.tamilBold]} numberOfLines={1}>
                    {rec.subject}
                  </Text>
                  <Text style={[styles.meta, isTamil && styles.tamilRegular]}>
                    {new Date(rec.createdAt).toLocaleDateString()} • {f.statusSavedLocally}
                  </Text>
                </View>
                <ChevronRightSmall />
              </Pressable>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: SUPPORT_COLORS.bg },
  scroll: { flex: 1 },
  content: { padding: 16, paddingBottom: 36 },
  listCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: SUPPORT_COLORS.border,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    gap: 10,
  },
  rowDivider: { borderBottomWidth: 1, borderBottomColor: '#EEF2EC' },
  textWrap: { flex: 1, minWidth: 0, gap: 3 },
  subject: {
    fontFamily: 'Sora_700Bold',
    fontSize: 14.5,
    color: SUPPORT_COLORS.forest,
  },
  meta: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 12.5,
    color: SUPPORT_COLORS.textSecondary,
  },
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
  tamilRegular: { fontFamily: 'NotoSansTamil_400Regular' },
});
