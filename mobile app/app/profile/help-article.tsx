import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useLanguage } from '../../context/LanguageContext';
import {
  getArticleById,
  getCategoryById,
  getRelatedArticles,
  loadHelpfulVotes,
  recordRecentArticle,
  saveHelpfulVote,
} from '../../services/helpCenterService';
import {
  ChevronRightSmall,
  SUPPORT_COLORS,
  SupportNoticeBanner,
  SupportScreenHeader,
} from '../../components/profile/support/SupportShared';

export default function HelpArticleScreen() {
  const router = useRouter();
  const { articleId } = useLocalSearchParams<{ articleId?: string }>();
  const { t, language } = useLanguage();
  const isTamil = language === 'ta';
  const h = t.helpCenter;

  const article = useMemo(() => getArticleById(articleId), [articleId]);
  const category = useMemo(
    () => (article ? getCategoryById(article.categoryId) : undefined),
    [article]
  );
  const related = useMemo(() => (article ? getRelatedArticles(article) : []), [article]);

  const [vote, setVote] = useState<'yes' | 'no' | null>(null);

  useEffect(() => {
    if (!article?.id) return;
    recordRecentArticle(article.id);
    loadHelpfulVotes().then((map) => setVote(map[article.id] ?? null));
  }, [article?.id]);

  const handleVote = async (choice: 'yes' | 'no') => {
    if (!article?.id) return;
    setVote(choice);
    await saveHelpfulVote(article.id, choice);
  };

  if (!article) {
    return (
      <View style={styles.root}>
        <SupportScreenHeader
          title={h.title}
          subtitle={h.subtitle}
          fallbackRoute="/profile/help-center"
          isTamil={isTamil}
        />
        <View style={styles.content}>
          <SupportNoticeBanner
            tone="warning"
            title={h.noResultsTitle}
            body={h.noResultsBody}
            isTamil={isTamil}
          />
        </View>
      </View>
    );
  }

  const steps = isTamil ? article.stepsTa : article.stepsEn;
  const tips = isTamil ? article.tipsTa : article.tipsEn;

  return (
    <View style={styles.root}>
      <SupportScreenHeader
        title={category ? (isTamil ? category.titleTa : category.titleEn) : h.title}
        subtitle={`${article.readMinutes} ${h.readTimeSuffix}`}
        fallbackRoute="/profile/help-center"
        isTamil={isTamil}
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.heroCard}>
          <Text style={[styles.title, isTamil && styles.tamilBold]}>
            {isTamil ? article.titleTa : article.titleEn}
          </Text>
          <Text style={[styles.summary, isTamil && styles.tamilRegular]}>
            {isTamil ? article.summaryTa : article.summaryEn}
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={[styles.sectionTitle, isTamil && styles.tamilBold]}>
            {h.stepsHeading}
          </Text>
          {steps.map((step, index) => (
            <View key={index} style={styles.stepRow}>
              <View style={styles.stepBadge}>
                <Text style={styles.stepNum}>{index + 1}</Text>
              </View>
              <Text style={[styles.stepText, isTamil && styles.tamilRegular]}>{step}</Text>
            </View>
          ))}
        </View>

        {tips.length > 0 ? (
          <View style={styles.tipsCard}>
            <Text style={[styles.tipsTitle, isTamil && styles.tamilBold]}>
              {h.tipsHeading}
            </Text>
            {tips.map((tip, idx) => (
              <Text key={idx} style={[styles.tipText, isTamil && styles.tamilRegular]}>
                • {tip}
              </Text>
            ))}
          </View>
        ) : null}

        <View style={styles.voteCard}>
          <Text style={[styles.votePrompt, isTamil && styles.tamilBold]}>
            {h.helpfulPrompt}
          </Text>
          <View style={styles.voteRow}>
            <Pressable
              onPress={() => handleVote('yes')}
              style={[styles.voteBtn, vote === 'yes' && styles.voteBtnActive]}
            >
              <Text
                style={[
                  styles.voteBtnText,
                  vote === 'yes' && styles.voteBtnTextActive,
                  isTamil && styles.tamilSemiBold,
                ]}
              >
                {h.helpfulYes}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => handleVote('no')}
              style={[styles.voteBtn, vote === 'no' && styles.voteBtnActive]}
            >
              <Text
                style={[
                  styles.voteBtnText,
                  vote === 'no' && styles.voteBtnTextActive,
                  isTamil && styles.tamilSemiBold,
                ]}
              >
                {h.helpfulNo}
              </Text>
            </Pressable>
          </View>
          {vote ? (
            <Text style={[styles.voteThanks, isTamil && styles.tamilRegular]}>
              {h.helpfulThanks}
            </Text>
          ) : null}
        </View>

        {related.length > 0 ? (
          <View style={styles.card}>
            <Text style={[styles.sectionTitle, isTamil && styles.tamilBold]}>
              {h.relatedHeading}
            </Text>
            {related.map((rel, idx) => (
              <Pressable
                key={rel.id}
                onPress={() =>
                  router.replace({
                    pathname: '/profile/help-article',
                    params: { articleId: rel.id },
                  })
                }
                style={[styles.relatedRow, idx < related.length - 1 && styles.rowDivider]}
              >
                <Text style={[styles.relatedText, isTamil && styles.tamilSemiBold]}>
                  {isTamil ? rel.titleTa : rel.titleEn}
                </Text>
                <ChevronRightSmall />
              </Pressable>
            ))}
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: SUPPORT_COLORS.bg },
  scroll: { flex: 1 },
  content: { padding: 16, paddingBottom: 36, gap: 14 },
  heroCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: SUPPORT_COLORS.border,
    padding: 16,
    gap: 6,
  },
  title: {
    fontFamily: 'Sora_700Bold',
    fontSize: 17,
    lineHeight: 23,
    color: SUPPORT_COLORS.forest,
  },
  summary: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 13.5,
    lineHeight: 20,
    color: SUPPORT_COLORS.textSecondary,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: SUPPORT_COLORS.border,
    padding: 16,
    gap: 12,
  },
  sectionTitle: {
    fontFamily: 'Sora_700Bold',
    fontSize: 15,
    color: SUPPORT_COLORS.forest,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  stepBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: SUPPORT_COLORS.softGreen,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  stepNum: {
    fontFamily: 'Sora_700Bold',
    fontSize: 12,
    color: SUPPORT_COLORS.primary,
  },
  stepText: {
    flex: 1,
    fontFamily: 'Manrope_500Medium',
    fontSize: 13.5,
    lineHeight: 20,
    color: SUPPORT_COLORS.textPrimary,
  },
  tipsCard: {
    backgroundColor: SUPPORT_COLORS.softGreen,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#CFE6BF',
    padding: 15,
    gap: 6,
  },
  tipsTitle: {
    fontFamily: 'Sora_700Bold',
    fontSize: 14,
    color: SUPPORT_COLORS.forest,
  },
  tipText: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 13,
    lineHeight: 19,
    color: SUPPORT_COLORS.textPrimary,
  },
  voteCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: SUPPORT_COLORS.border,
    padding: 15,
    gap: 10,
  },
  votePrompt: {
    fontFamily: 'Sora_700Bold',
    fontSize: 14,
    color: SUPPORT_COLORS.forest,
  },
  voteRow: { flexDirection: 'row', gap: 10 },
  voteBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: SUPPORT_COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FAFBF9',
  },
  voteBtnActive: {
    backgroundColor: SUPPORT_COLORS.softGreen,
    borderColor: SUPPORT_COLORS.primary,
  },
  voteBtnText: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 13.5,
    color: SUPPORT_COLORS.textSecondary,
  },
  voteBtnTextActive: { color: SUPPORT_COLORS.primary },
  voteThanks: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 12.5,
    color: SUPPORT_COLORS.primary,
  },
  relatedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    gap: 10,
  },
  rowDivider: { borderBottomWidth: 1, borderBottomColor: '#EEF2EC' },
  relatedText: {
    flex: 1,
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 13.5,
    color: SUPPORT_COLORS.textPrimary,
  },
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
  tamilSemiBold: { fontFamily: 'NotoSansTamil_600SemiBold' },
  tamilRegular: { fontFamily: 'NotoSansTamil_400Regular' },
});
