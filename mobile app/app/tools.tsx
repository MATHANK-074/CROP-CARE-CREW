import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { KrishiBottomNav } from '../components/navigation/KrishiBottomNav';
import {
  TOOLS_COLORS,
  ToolCategorySection,
  ToolEmptyState,
  ToolFeaturedBanner,
  ToolPhotoCard,
  ToolPrimaryButton,
  ToolsHeader,
  ToolsSearchBar,
} from '../components/tools/ToolsShared';
import { ALL_TOOLS, TOOL_CATEGORIES, searchTools } from '../data/toolsCatalog';
import { useAuth, useLanguage } from '../hooks';
import { resolveProfileImageUrl } from '../services/profilePhotoService';

function getInitials(name?: string | null): string {
  const parts = String(name || 'F').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'F';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export default function ToolsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { session, isAuthenticated, isHydrating } = useAuth();
  const { language, t } = useLanguage();
  const isTamil = language === 'ta';
  const tt = t.tools;

  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!isHydrating && !isAuthenticated) {
      router.replace('/auth');
    }
  }, [isHydrating, isAuthenticated, router]);

  const cardWidthPercent = useMemo(() => {
    if (width >= 1000) return '23.8%';
    if (width >= 680) return '31.8%';
    return '48.3%';
  }, [width]);

  const filteredTools = useMemo(() => searchTools(query), [query]);
  const isSearching = query.trim().length > 0;

  if (isHydrating || !isAuthenticated) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={TOOLS_COLORS.primary} />
      </View>
    );
  }

  const profileImageUrl = resolveProfileImageUrl(session?.user?.profile_img);

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={{ paddingBottom: 20 }}
        showsVerticalScrollIndicator={false}
      >
        <ToolsHeader
          title={tt.dashboardTitle}
          subtitle={tt.dashboardSubtitle}
          userInitials={getInitials(session?.user?.name)}
          profileImageUrl={profileImageUrl}
          onPressNotifications={() => router.push('/notifications' as any)}
          onPressProfile={() => router.push('/profile')}
          isTamil={isTamil}
        />

        <View style={styles.body}>
          <ToolsSearchBar
            value={query}
            onChangeText={setQuery}
            placeholder={tt.searchPlaceholder}
            isTamil={isTamil}
          />

          {isSearching ? (
            filteredTools.length === 0 ? (
              <View style={styles.emptyWrap}>
                <ToolEmptyState
                  title={tt.noSearchTitle}
                  body={tt.noSearchBody}
                  isTamil={isTamil}
                />
                <ToolPrimaryButton
                  label={tt.clearSearch}
                  onPress={() => setQuery('')}
                  isTamil={isTamil}
                />
              </View>
            ) : (
              <View style={styles.searchGrid}>
                {filteredTools.map((tool) => (
                  <ToolPhotoCard
                    key={tool.id}
                    tool={tool}
                    widthPercent={cardWidthPercent}
                    onPress={() => router.push(tool.route as any)}
                    isTamil={isTamil}
                  />
                ))}
              </View>
            )
          ) : (
            <>
              <ToolFeaturedBanner
                title={tt.featuredTitle}
                description={tt.featuredDesc}
                ctaLabel={tt.featuredCta}
                onPress={() => router.push('/tools/disease-prediction' as any)}
                isTamil={isTamil}
              />

              <View style={styles.shortcutRow}>
                <Pressable
                  onPress={() => router.push('/tools/prediction-history' as any)}
                  style={styles.shortcutPill}
                  accessibilityRole="button"
                >
                  <Text style={[styles.shortcutText, isTamil && styles.tamilBold]}>
                    {tt.predictionHistoryBtn}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => router.push('/tools/saved-advisories' as any)}
                  style={styles.shortcutPill}
                  accessibilityRole="button"
                >
                  <Text style={[styles.shortcutText, isTamil && styles.tamilBold]}>
                    {tt.savedAdvisoriesBtn}
                  </Text>
                </Pressable>
              </View>

              {TOOL_CATEGORIES.map((cat) => {
                const catTools = ALL_TOOLS.filter((item) => item.categoryId === cat.id);
                return (
                  <ToolCategorySection
                    key={cat.id}
                    title={isTamil ? cat.titleTa : cat.titleEn}
                    subtitle={isTamil ? cat.subtitleTa : cat.subtitleEn}
                    isTamil={isTamil}
                  >
                    {catTools.map((tool) => (
                      <ToolPhotoCard
                        key={tool.id}
                        tool={tool}
                        widthPercent={cardWidthPercent}
                        onPress={() => router.push(tool.route as any)}
                        isTamil={isTamil}
                      />
                    ))}
                  </ToolCategorySection>
                );
              })}
            </>
          )}
        </View>
      </ScrollView>

      <KrishiBottomNav activeTab="tools" />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: TOOLS_COLORS.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: TOOLS_COLORS.bg },
  scroll: { flex: 1 },
  body: { paddingHorizontal: 16, paddingTop: 10, gap: 18 },
  searchGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  emptyWrap: { gap: 12 },
  shortcutRow: { flexDirection: 'row', gap: 10 },
  shortcutPill: {
    flex: 1,
    minHeight: 42,
    borderRadius: 12,
    backgroundColor: TOOLS_COLORS.white,
    borderWidth: 1,
    borderColor: TOOLS_COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  shortcutText: { fontFamily: 'Manrope_600SemiBold', fontSize: 12.5, color: TOOLS_COLORS.primary },
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
});
