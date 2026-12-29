import React, { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useLanguage } from '../../context/LanguageContext';
import {
  getArticlesByCategory,
  getFaqsByCategory,
  getHelpCategories,
  getPopularArticles,
  searchHelpContent,
} from '../../services/helpCenterService';
import {
  ChevronRightSmall,
  SUPPORT_COLORS,
  SupportIcon,
  SupportPrimaryButton,
  SupportScreenHeader,
} from '../../components/profile/support/SupportShared';

export default function HelpCenterScreen() {
  const router = useRouter();
  const { t, language } = useLanguage();
  const isTamil = language === 'ta';
  const h = t.helpCenter;

  const [query, setQuery] = useState('');
  const [expandedFaqId, setExpandedFaqId] = useState<string | null>(null);

  const categories = useMemo(() => getHelpCategories(), []);
  const popular = useMemo(() => getPopularArticles(), []);
  const faqs = useMemo(() => getFaqsByCategory().slice(0, 8), []);
  const searchResults = useMemo(() => searchHelpContent(query), [query]);
  const isSearching = query.trim().length > 0;

  return (
    <View style={styles.root}>
      <SupportScreenHeader
        title={h.title}
        subtitle={h.subtitle}
        fallbackRoute="/profile"
        isTamil={isTamil}
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.searchBar}>
          <SupportIcon name="search" size={18} color={SUPPORT_COLORS.textSecondary} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={h.searchPlaceholder}
            placeholderTextColor="#94A3B8"
            style={[styles.searchInput, isTamil && styles.tamilRegular]}
          />
          {isSearching ? (
            <Pressable onPress={() => setQuery('')} style={styles.clearPill}>
              <Text style={styles.clearPillText}>✕</Text>
            </Pressable>
          ) : (
            <View style={styles.offlinePill}>
              <Text style={[styles.offlinePillText, isTamil && styles.tamilSemiBold]}>
                {h.offlineBadge}
              </Text>
            </View>
          )}
        </View>

        {isSearching ? (
          <View style={styles.sectionBlock}>
            {searchResults.articles.length === 0 && searchResults.faqs.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={[styles.emptyTitle, isTamil && styles.tamilBold]}>
                  {h.noResultsTitle}
                </Text>
                <Text style={[styles.emptyBody, isTamil && styles.tamilRegular]}>
                  {h.noResultsBody}
                </Text>
                <SupportPrimaryButton
                  label={h.clearSearch}
                  onPress={() => setQuery('')}
                  variant="secondary"
                  isTamil={isTamil}
                />
              </View>
            ) : (
              <>
                {searchResults.articles.length > 0 ? (
                  <View style={styles.listCard}>
                    {searchResults.articles.map((art, idx) => (
                      <Pressable
                        key={art.id}
                        onPress={() =>
                          router.push({
                            pathname: '/profile/help-article',
                            params: { articleId: art.id },
                          })
                        }
                        style={[
                          styles.articleRow,
                          idx < searchResults.articles.length - 1 && styles.rowDivider,
                        ]}
                      >
                        <View style={styles.articleTextWrap}>
                          <Text style={[styles.articleTitle, isTamil && styles.tamilSemiBold]}>
                            {isTamil ? art.titleTa : art.titleEn}
                          </Text>
                          <Text style={[styles.articleSub, isTamil && styles.tamilRegular]}>
                            {isTamil ? art.summaryTa : art.summaryEn}
                          </Text>
                        </View>
                        <ChevronRightSmall />
                      </Pressable>
                    ))}
                  </View>
                ) : null}

                {searchResults.faqs.length > 0 ? (
                  <View style={styles.faqGroup}>
                    <Text style={[styles.sectionHeading, isTamil && styles.tamilBold]}>
                      {h.faqSection}
                    </Text>
                    <View style={styles.listCard}>
                      {searchResults.faqs.map((faq, idx) => {
                        const open = expandedFaqId === faq.id;
                        return (
                          <Pressable
                            key={faq.id}
                            onPress={() => setExpandedFaqId(open ? null : faq.id)}
                            style={[
                              styles.faqRow,
                              idx < searchResults.faqs.length - 1 && styles.rowDivider,
                            ]}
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
                  </View>
                ) : null}
              </>
            )}
          </View>
        ) : (
          <>
            <Text style={[styles.sectionHeading, isTamil && styles.tamilBold]}>
              {h.categoriesSection}
            </Text>
            <View style={styles.grid}>
              {categories.map((cat) => {
                const count = getArticlesByCategory(cat.id).length;
                return (
                  <Pressable
                    key={cat.id}
                    onPress={() =>
                      router.push({
                        pathname: '/profile/help-category',
                        params: { categoryId: cat.id },
                      })
                    }
                    style={({ pressed }) => [styles.catCard, pressed && { opacity: 0.9 }]}
                  >
                    <View style={[styles.catIcon, { backgroundColor: cat.softBg }]}>
                      <SupportIcon name={cat.iconName} color={cat.accentColor} size={20} />
                    </View>
                    <Text style={[styles.catTitle, isTamil && styles.tamilBold]}>
                      {isTamil ? cat.titleTa : cat.titleEn}
                    </Text>
                    <Text style={[styles.catCount, isTamil && styles.tamilRegular]}>
                      {count} {h.articlesCountSuffix}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={[styles.sectionHeading, isTamil && styles.tamilBold]}>
              {h.popularSection}
            </Text>
            <View style={styles.listCard}>
              {popular.map((art, idx) => (
                <Pressable
                  key={art.id}
                  onPress={() =>
                    router.push({
                      pathname: '/profile/help-article',
                      params: { articleId: art.id },
                    })
                  }
                  style={[styles.articleRow, idx < popular.length - 1 && styles.rowDivider]}
                >
                  <View style={styles.articleTextWrap}>
                    <Text style={[styles.articleTitle, isTamil && styles.tamilSemiBold]}>
                      {isTamil ? art.titleTa : art.titleEn}
                    </Text>
                    <Text style={[styles.articleMeta, isTamil && styles.tamilRegular]}>
                      {art.readMinutes} {h.readTimeSuffix}
                    </Text>
                  </View>
                  <ChevronRightSmall />
                </Pressable>
              ))}
            </View>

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

            <View style={styles.ctaCard}>
              <Text style={[styles.ctaTitle, isTamil && styles.tamilBold]}>
                {h.stillNeedHelpTitle}
              </Text>
              <Text style={[styles.ctaBody, isTamil && styles.tamilRegular]}>
                {h.stillNeedHelpBody}
              </Text>
              <SupportPrimaryButton
                label={h.sendFeedbackBtn}
                onPress={() => router.push('/profile/feedback')}
                isTamil={isTamil}
              />
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: SUPPORT_COLORS.bg },
  scroll: { flex: 1 },
  content: { padding: 16, paddingBottom: 36 },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: SUPPORT_COLORS.border,
    paddingHorizontal: 12,
    minHeight: 48,
    gap: 8,
    marginBottom: 18,
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    fontFamily: 'Manrope_500Medium',
    fontSize: 14,
    color: SUPPORT_COLORS.textPrimary,
    paddingVertical: 10,
  },
  offlinePill: {
    backgroundColor: SUPPORT_COLORS.softGreen,
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  offlinePillText: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 11,
    color: SUPPORT_COLORS.primary,
  },
  clearPill: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearPillText: { fontSize: 13, color: '#475569', fontWeight: '700' },
  sectionHeading: {
    fontFamily: 'Sora_700Bold',
    fontSize: 15,
    color: SUPPORT_COLORS.forest,
    marginBottom: 10,
    marginTop: 4,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 18,
  },
  catCard: {
    width: '48.5%',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: SUPPORT_COLORS.border,
    padding: 13,
    gap: 8,
  },
  catIcon: {
    width: 38,
    height: 38,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  catTitle: {
    fontFamily: 'Sora_700Bold',
    fontSize: 13.5,
    color: SUPPORT_COLORS.forest,
  },
  catCount: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 12,
    color: SUPPORT_COLORS.textSecondary,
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
    paddingHorizontal: 14,
    paddingVertical: 13,
    gap: 10,
  },
  rowDivider: { borderBottomWidth: 1, borderBottomColor: '#EEF2EC' },
  articleTextWrap: { flex: 1, minWidth: 0 },
  articleTitle: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 14,
    color: SUPPORT_COLORS.textPrimary,
  },
  articleSub: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 12.5,
    color: SUPPORT_COLORS.textSecondary,
    marginTop: 3,
  },
  articleMeta: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 12,
    color: SUPPORT_COLORS.primary,
    marginTop: 2,
  },
  faqGroup: { marginTop: 4 },
  faqRow: { paddingHorizontal: 14, paddingVertical: 13, gap: 6 },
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
    width: 20,
    textAlign: 'center',
  },
  faqA: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 13,
    lineHeight: 19,
    color: SUPPORT_COLORS.textSecondary,
  },
  sectionBlock: { gap: 12 },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: SUPPORT_COLORS.border,
    padding: 18,
    gap: 8,
  },
  emptyTitle: {
    fontFamily: 'Sora_700Bold',
    fontSize: 15,
    color: SUPPORT_COLORS.forest,
  },
  emptyBody: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 13,
    color: SUPPORT_COLORS.textSecondary,
    marginBottom: 4,
  },
  ctaCard: {
    backgroundColor: SUPPORT_COLORS.softGreen,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#CFE6BF',
    padding: 16,
    gap: 8,
  },
  ctaTitle: {
    fontFamily: 'Sora_700Bold',
    fontSize: 15,
    color: SUPPORT_COLORS.forest,
  },
  ctaBody: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 13,
    color: SUPPORT_COLORS.textSecondary,
    marginBottom: 4,
  },
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
  tamilSemiBold: { fontFamily: 'NotoSansTamil_600SemiBold' },
  tamilRegular: { fontFamily: 'NotoSansTamil_400Regular' },
});
