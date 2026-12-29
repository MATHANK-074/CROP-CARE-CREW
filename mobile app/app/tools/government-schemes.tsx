import React, { useMemo, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { KrishiBottomNav } from '../../components/navigation/KrishiBottomNav';
import {
  AdvisoryCard,
  TOOLS_COLORS,
  ToolDisclaimer,
  ToolEmptyState,
  ToolScreenHeader,
  ToolsSearchBar,
} from '../../components/tools/ToolsShared';
import { GOVERNMENT_SCHEMES } from '../../data/toolsReferences';
import { useLanguage } from '../../hooks';
import type { GovernmentScheme } from '../../types/tools';

type SchemeFilter = 'all' | GovernmentScheme['category'];

const FILTER_OPTIONS: { key: SchemeFilter; labelEn: string; labelTa: string }[] = [
  { key: 'all', labelEn: 'All', labelTa: 'அனைத்தும்' },
  { key: 'income_support', labelEn: 'Income', labelTa: 'வருமானம்' },
  { key: 'crop_insurance', labelEn: 'Insurance', labelTa: 'காப்பீடு' },
  { key: 'credit', labelEn: 'Credit', labelTa: 'கடன்' },
  { key: 'irrigation_soil', labelEn: 'Soil & Water', labelTa: 'மண் & நீர்' },
  { key: 'infrastructure', labelEn: 'Infra', labelTa: 'உள்கட்டமைப்பு' },
  { key: 'tamil_nadu', labelEn: 'Tamil Nadu', labelTa: 'தமிழ்நாடு' },
];

export default function GovernmentSchemesScreen() {
  const router = useRouter();
  const { language } = useLanguage();
  const isTamil = language === 'ta';
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<SchemeFilter>('all');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return GOVERNMENT_SCHEMES.filter((scheme) => {
      if (filter !== 'all' && scheme.category !== filter) return false;
      if (!q) return true;
      return (
        scheme.nameEn.toLowerCase().includes(q) ||
        scheme.nameTa.toLowerCase().includes(q) ||
        scheme.overviewEn.toLowerCase().includes(q) ||
        scheme.departmentEn.toLowerCase().includes(q)
      );
    });
  }, [filter, query]);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ToolScreenHeader
        title={isTamil ? 'அரசு திட்டங்கள்' : 'Government Schemes'}
        subtitle={
          isTamil
            ? 'தமிழ்நாடு மற்றும் மத்திய அரசு விவசாயத் திட்டங்கள்'
            : 'Tamil Nadu & Central Government farmer support schemes'
        }
        isTamil={isTamil}
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <ToolsSearchBar
          value={query}
          onChangeText={setQuery}
          placeholder={
            isTamil
              ? 'திட்டங்களைத் தேடுங்கள் (எ.கா. காப்பீடு, கடன்)...'
              : 'Search schemes (e.g. insurance, KCC, Uzhavan)...'
          }
          isTamil={isTamil}
        />

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {FILTER_OPTIONS.map((opt) => {
            const active = opt.key === filter;
            return (
              <TouchableOpacity
                key={opt.key}
                onPress={() => setFilter(opt.key)}
                style={[styles.filterChip, active && styles.filterChipActive]}
              >
                <Text
                  style={[
                    styles.filterText,
                    active && styles.filterTextActive,
                  ]}
                >
                  {isTamil ? opt.labelTa : opt.labelEn}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {filtered.length === 0 ? (
          <ToolEmptyState
            title={isTamil ? 'திட்டங்கள் இல்லை' : 'No matching schemes'}
            body={
              isTamil
                ? 'வேறு தேடல் சொல் அல்லது வகையைத் தேர்ந்தெடுக்கவும்.'
                : 'Try another search keyword or category filter.'
            }
            isTamil={isTamil}
          />
        ) : (
          <View style={styles.list}>
            {filtered.map((scheme) => (
              <AdvisoryCard
                key={scheme.id}
                title={isTamil ? scheme.nameTa : scheme.nameEn}
                subtitle={`${isTamil ? scheme.departmentTa : scheme.departmentEn}\n${
                  isTamil ? scheme.overviewTa : scheme.overviewEn
                }`}
                badgeText={scheme.category.replace('_', ' ').toUpperCase()}
                isTamil={isTamil}
                onPress={() =>
                  router.push({
                    pathname: '/tools/scheme-details',
                    params: { id: scheme.id },
                  } as never)
                }
              />
            ))}
          </View>
        )}

        <ToolDisclaimer
          text={
            isTamil
              ? 'விண்ணப்பக் காலக்கெடு மற்றும் தகுதி விதிமுறைகளை அருகிலுள்ள வேளாண் அலுவலகம் அல்லது அதிகாரப்பூர்வ இணையதளத்தில் உறுதிப்படுத்தவும்.'
              : 'Verify seasonal enrollment deadlines and eligibility with your local Agriculture Office or the official portal.'
          }
          isTamil={isTamil}
        />
      </ScrollView>
      <KrishiBottomNav activeTab="tools" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: TOOLS_COLORS.bg },
  scroll: { flex: 1 },
  scrollContent: { padding: 16, gap: 14, paddingBottom: 100 },
  filterRow: { gap: 8, paddingVertical: 2 },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: TOOLS_COLORS.white,
    borderWidth: 1,
    borderColor: TOOLS_COLORS.border,
  },
  filterChipActive: {
    backgroundColor: TOOLS_COLORS.primary,
    borderColor: TOOLS_COLORS.primary,
  },
  filterText: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 12,
    color: TOOLS_COLORS.textPrimary,
  },
  filterTextActive: { color: TOOLS_COLORS.white },
  list: { gap: 12 },
});
