import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useLanguage } from '../../context/LanguageContext';
import {
  getArticlesByCategory,
  getCategoryById,
  getFaqsByCategory,
} from '../../services/helpCenterService';
import {
  ChevronRightSmall,
  SUPPORT_COLORS,
  SupportScreenHeader,
} from '../../components/profile/support/SupportShared';

export default function HelpCategoryScreen() {
  const router = useRouter();
  const { categoryId } = useLocalSearchParams<{ categoryId?: string }>();
  const { t, language } = useLanguage();
  const isTamil = language === 'ta';
  const h = t.helpCenter;
  const [expandedFaqId, setExpandedFaqId] = useState<string | null>(null);

  const category = useMemo(() => getCategoryById(categoryId), [categoryId]);
  const articles = useMemo(() => getArticlesByCategory(categoryId), [categoryId]);
  const faqs = useMemo(() => getFaqsByCategory(categoryId), [categoryId]);

  const title = category
    ? isTamil
      ? category.titleTa
      : category.titleEn
    : h.title;
  const subtitle = category
    ? isTamil
      ? category.subtitleTa
      : category.subtitleEn
    : h.subtitle;

  return (
    <View style={styles.root}>
      <SupportScreenHeader
        title={title}
        subtitle={subtitle}
        fallbackRoute="/profile/help-center"
        isTamil={isTamil}
      />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.listCard}>
          {articles.map((art, idx) => (
            <Pressable
              key={art.id}
              onPress={() =>
                router.push({
                  pathname: '/profile/help-article',
                  params: { articleId: art.id },
                })
              }
              style={[styles.articleRow, idx < articles.length - 1 && styles.rowDivider]}
            >
              <View style={styles.articleTextWrap}>
                <Text style={[styles.articleTitle, isTamil && styles.tamilBold]}>
                  {isTamil ? art.titleTa : art.titleEn}
                </Text>
                <Text style={[styles.articleSummary, isTamil && styles.tamilRegular]}>
                  {isTamil ? art.summaryTa : art.summaryEn}
                </Text>
                <Text style={[styles.articleMeta, isTamil && styles.tamilSemiBold]}>
                  {art.readMinutes} {h.readTimeSuffix}
                </Text>
              </View>
              <ChevronRightSmall />
            </Pressable>
          ))}
        </View>

        {faqs.length > 0 ? (
          <>
            <Text style={[styles.sectionHeading, isTamil && styles.tamilBold]}>
              {h.faqSection}
            </Text>
            <View style={styles.listCard}>
              {faqs.map((faq, idx) => {
                const open = expandedFaqId === faq.id;
                return (
                  <Pressable
                    key={faq.id}
                    onPress={() => setExpandedFaqId(open ? null : faq.id)}
                    style={[styles.faqRow, idx < faqs.length - 1 && styles.rowDivider]}
                  >
                    <View style={styles.faqQRow}>
                      <Text style={[styles.faqQ, isTamil && styles.tamilSemiBold]}>
                        {isTamil ? faq.questionTa : faq.questionEn}
                      </Text>
                      <Text style={styles.faqToggle}>{open ? '−' : '+'}</Text>
                    </View>
                    {open ? (
                      <Text style={[styles.faqA, isTamil && styles.tamilRegular]}>
                        {isTamil ? faq.answerTa : faq.answerEn}
                      </Text>
                    ) : null}
                  </Pressable>
                );
              })}
            </View>
          </>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: SUPPORT_COLORS.bg },
  scroll: { flex: 1 },
  content: { padding: 16, paddingBottom: 36 },
  sectionHeading: {
    fontFamily: 'Sora_700Bold',
    fontSize: 15,
    color: SUPPORT_COLORS.forest,
    marginBottom: 10,
  },
  listCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: SUPPORT_COLORS.border,
    overflow: 'hidden',
    marginBottom: 18,
  },
  articleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    gap: 10,
  },
  rowDivider: { borderBottomWidth: 1, borderBottomColor: '#EEF2EC' },
  articleTextWrap: { flex: 1, minWidth: 0, gap: 4 },
  articleTitle: {
    fontFamily: 'Sora_700Bold',
    fontSize: 14.5,
    color: SUPPORT_COLORS.forest,
  },
  articleSummary: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 13,
    lineHeight: 18,
    color: SUPPORT_COLORS.textSecondary,
  },
  articleMeta: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 12,
    color: SUPPORT_COLORS.primary,
  },
  faqRow: { padding: 14, gap: 6 },
  faqQRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  faqQ: {
    flex: 1,
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 14,
    color: SUPPORT_COLORS.forest,
  },
  faqToggle: {
    fontFamily: 'Sora_700Bold',
    fontSize: 18,
    color: SUPPORT_COLORS.primary,
  },
  faqA: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 13,
    lineHeight: 19,
    color: SUPPORT_COLORS.textSecondary,
  },
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
  tamilSemiBold: { fontFamily: 'NotoSansTamil_600SemiBold' },
  tamilRegular: { fontFamily: 'NotoSansTamil_400Regular' },
});
