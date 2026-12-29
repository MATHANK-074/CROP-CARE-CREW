import React, { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import Svg, { Circle, Path } from 'react-native-svg';
import {
  TRArrowRightIcon,
  TR_COLORS,
  TRFilterChips,
  TRHeader,
  TRHeroBanner,
  TRSearchBar,
} from '../../components/tools/TreatmentRecoveryShared';
import { ToolEmptyState } from '../../components/tools/ToolsShared';
import { CHEMICAL_FERTILIZERS } from '../../data/fertilizerCatalogue';
import { TOOLS_IMAGES } from '../../data/toolsCatalog';
import { useAuth, useLanguage } from '../../hooks';
import { useActiveFarmCrops } from '../../hooks/useActiveFarmCrops';
import {
  fetchTreatmentAdvisory,
  saveAdvisoryItem,
  type TreatmentAdvisoryResponse,
} from '../../services/treatmentRecoveryService';
import type { FertilizerGroup } from '../../types/tools';

const HERO_IMG = require('../../assets/images/treatment-recovery/chemical-fertilizer.webp');

function SproutSoilIcon() {
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
      <Path
        d="M5 19c2.5-1.5 5-2 7-2s4.5.5 7 2M12 17V9M12 9c0-3 2.5-5 5-5 0 3-2 5-5 5zM12 11c0-2.5-2-4-4.5-4 0 2.5 1.8 4 4.5 4z"
        stroke={TR_COLORS.primary}
        strokeWidth={1.9}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function InfoCircleIcon() {
  return (
    <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
      <Circle cx={12} cy={12} r={9} stroke={TR_COLORS.secondary} strokeWidth={1.8} />
      <Path d="M12 11v5M12 8h.01" stroke={TR_COLORS.secondary} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

const GROUP_LABELS: Record<FertilizerGroup, { en: string; ta: string }> = {
  nitrogen: { en: 'Nitrogen fertilizer', ta: 'தழைச்சத்து உரம்' },
  phosphorus: { en: 'Phosphorus fertilizer', ta: 'மணிச்சத்து உரம்' },
  potassium: { en: 'Potash fertilizer', ta: 'சாம்பல் சத்து உரம்' },
  compound_specialty: { en: 'NPK fertilizer', ta: 'NPK கூட்டு உரம்' },
  secondary: { en: 'Secondary nutrient', ta: 'இரண்டாம் நிலை சத்து' },
  micronutrient: { en: 'Micronutrient', ta: 'நுண்ணூட்ட உரம்' },
  organic_manure: { en: 'Organic manure', ta: 'இயற்கை எரு' },
  oil_cake: { en: 'Oil cake', ta: 'புண்ணாக்கு' },
  green_manure: { en: 'Green manure', ta: 'பசுந்தாள் உரம்' },
  biofertilizer: { en: 'Biofertilizer', ta: 'உயிர் உரம்' },
};

export default function ChemicalFertilizersScreen() {
  const router = useRouter();
  const { session } = useAuth();
  const { activeFarm, activeCrops } = useActiveFarmCrops();
  const activeCrop = activeCrops[0];
  const { language, t } = useLanguage();
  const isTamil = language === 'ta';
  const tt = t.tools;

  const [query, setQuery] = useState('');
  const [group, setGroup] = useState<'all' | FertilizerGroup>('all');
  const [soilAdvisory, setSoilAdvisory] = useState<TreatmentAdvisoryResponse | null>(null);
  const [soilLoading, setSoilLoading] = useState(false);
  const [soilNotice, setSoilNotice] = useState<string | null>(null);

  const handleCheckSoilAdvisory = async () => {
    setSoilLoading(true);
    setSoilNotice(null);
    try {
      const res = await fetchTreatmentAdvisory({
        token: session?.token || null,
        advisoryType: 'CHEMICAL_FERTILIZER',
        farmId: activeFarm?.farmId || null,
        cropId: activeCrop?.cropId || activeCrop?.cropName || 'tomato',
      });
      if (res.ok && res.advisory) {
        setSoilAdvisory(res.advisory);
      } else {
        setSoilAdvisory(null);
        setSoilNotice(
          res.message ||
            (isTamil
              ? 'ஆஃப்லைன் நிலை: மண் அறிக்கை ஆலோசனைக்கு இணையம் தேவை.'
              : 'Offline mode: showing local fertilizer reference guide.')
        );
      }
    } finally {
      setSoilLoading(false);
    }
  };

  const handleSaveSoilAdvisory = async () => {
    if (!session?.user?.id || !soilAdvisory) return;
    await saveAdvisoryItem(session.user.id, {
      id: `chem-fert-${activeFarm?.farmId || 'general'}-${soilAdvisory.cropId || 'crop'}`,
      category: 'fertilizer',
      farmId: activeFarm?.farmId,
      cropId: soilAdvisory.cropId || undefined,
      knowledgeVersion: soilAdvisory.knowledgeVersion,
      title: isTamil ? 'மண் அறிக்கை உர வழிகாட்டுதல்' : 'Soil-Linked Fertilizer Advisory',
      subtitle: `${activeFarm?.name || 'Farm'} · ${soilAdvisory.verificationStatus}`,
      summary: soilAdvisory.reasoning.join(' · '),
      route: '/tools/chemical-fertilizers',
    });
    setSoilNotice(tt.savedToast);
    setTimeout(() => setSoilNotice(null), 2500);
  };

  const categoryOptions = useMemo(() => {
    const present = new Set(CHEMICAL_FERTILIZERS.map((f) => f.group));
    const ordered: Array<{ id: 'all' | FertilizerGroup; label: string }> = [
      { id: 'all', label: isTamil ? 'அனைத்தும்' : 'All' },
    ];
    const candidates: Array<{ id: FertilizerGroup; en: string; ta: string }> = [
      { id: 'nitrogen', en: 'Nitrogen', ta: 'தழைச்சத்து' },
      { id: 'phosphorus', en: 'Phosphorus', ta: 'மணிச்சத்து' },
      { id: 'potassium', en: 'Potassium', ta: 'சாம்பல் சத்து' },
      { id: 'compound_specialty', en: 'NPK', ta: 'NPK' },
      { id: 'secondary', en: 'Secondary', ta: 'இரண்டாம் நிலை' },
      { id: 'micronutrient', en: 'Micronutrients', ta: 'நுண்ணூட்டம்' },
    ];
    for (const c of candidates) {
      if (present.has(c.id)) {
        ordered.push({ id: c.id, label: isTamil ? c.ta : c.en });
      }
    }
    return ordered;
  }, [isTamil]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return CHEMICAL_FERTILIZERS.filter((f) => {
      if (group !== 'all' && f.group !== group) return false;
      if (!q) return true;
      return `${f.nameEn} ${f.nameTa} ${f.nutrientComposition} ${f.purposeEn} ${f.purposeTa}`
        .toLowerCase()
        .includes(q);
    });
  }, [query, group]);

  return (
    <View style={styles.root}>
      <TRHeader
        title={isTamil ? 'ரசாயன உரங்கள்' : 'Chemical Fertilizers'}
        fallbackRoute="/tools"
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.container}>
          <TRHeroBanner
            image={HERO_IMG}
            headline={isTamil ? 'சரியான ஊட்டச்சத்துகளைக் கண்டறியுங்கள்' : 'Find the right nutrients'}
            isTamil={isTamil}
          />

          {/* Highlighted Soil Intelligence Card */}
          <Pressable
            style={styles.soilCard}
            onPress={() => void handleCheckSoilAdvisory()}
          >
            <View style={styles.soilIconBox}>
              <SproutSoilIcon />
            </View>
            <View style={styles.soilText}>
              <Text style={[styles.soilTitle, isTamil && styles.tamilBold]}>
                {soilLoading
                  ? isTamil
                    ? 'மண் அறிக்கை சரிபார்க்கிறது...'
                    : 'Checking soil report...'
                  : isTamil
                    ? 'என் மண் அறிக்கையைப் பயன்படுத்து'
                    : 'Use my soil report'}
              </Text>
              <Text style={[styles.soilSub, isTamil && styles.tamilBody]}>
                {isTamil
                  ? 'மண் பரிசோதனை அடிப்படையில் உர வழிகாட்டுதலைப் பெறுங்கள்.'
                  : 'Get fertilizer guidance based on your soil test.'}
              </Text>
            </View>
            <TRArrowRightIcon color={TR_COLORS.primary} size={18} />
          </Pressable>

          {soilNotice ? (
            <View style={styles.safetyFooter}>
              <InfoCircleIcon />
              <Text style={[styles.safetyFooterText, isTamil && styles.tamilBody]}>
                {soilNotice}
              </Text>
            </View>
          ) : null}

          {soilAdvisory ? (
            <View style={styles.safetyFooter}>
              <View style={{ flex: 1, gap: 6 }}>
                <Text style={[styles.soilTitle, isTamil && styles.tamilBold]}>
                  {isTamil
                    ? `மண் ஆலோசனை நிலை: ${soilAdvisory.verificationStatus}`
                    : `Soil Advisory Status: ${soilAdvisory.verificationStatus}`}
                </Text>
                <Text style={[styles.soilSub, isTamil && styles.tamilBody]}>
                  {soilAdvisory.reasoning.join(' ')}
                </Text>
                {soilAdvisory.safetyLimitations.map((lim, idx) => (
                  <Text key={idx} style={[styles.safetyFooterText, isTamil && styles.tamilBody]}>
                    {`• ${lim}`}
                  </Text>
                ))}
                <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
                  <Pressable onPress={() => void handleSaveSoilAdvisory()}>
                    <Text style={[styles.soilTitle, { fontSize: 13 }]}>
                      {isTamil ? 'ஆலோசனையை சேமி' : 'Save Advisory'}
                    </Text>
                  </Pressable>
                  <Pressable onPress={() => router.push('/tools/soil-health' as never)}>
                    <Text style={[styles.soilTitle, { fontSize: 13 }]}>
                      {isTamil ? 'மண் அறிக்கைகள் →' : 'Open Soil Reports →'}
                    </Text>
                  </Pressable>
                </View>
              </View>
            </View>
          ) : null}

          <TRSearchBar
            value={query}
            onChangeText={setQuery}
            placeholder={
              isTamil
                ? 'உரத்தைத் தேடுக (எ.கா., யூரியா, DAP)'
                : 'Search fertilizer (e.g., Urea, DAP)'
            }
            isTamil={isTamil}
          />

          <TRFilterChips
            options={categoryOptions}
            selected={group}
            onSelect={setGroup}
            isTamil={isTamil}
          />

          {filtered.length === 0 ? (
            <ToolEmptyState
              title={tt.noSearchTitle}
              body={tt.noSearchBody}
              isTamil={isTamil}
            />
          ) : (
            filtered.map((item) => {
              const thumb =
                TOOLS_IMAGES[item.imageKey as keyof typeof TOOLS_IMAGES] || HERO_IMG;
              const badge = GROUP_LABELS[item.group];
              return (
                <Pressable
                  key={item.id}
                  style={styles.fertCard}
                  onPress={() =>
                    router.push({
                      pathname: '/tools/fertilizer-details',
                      params: { id: item.id },
                    } as never)
                  }
                >
                  <Image source={thumb} style={styles.fertThumb} contentFit="cover" />
                  <View style={styles.fertBody}>
                    <Text style={[styles.fertName, isTamil && styles.tamilBold]}>
                      {isTamil ? item.nameTa : item.nameEn}
                    </Text>
                    <View style={styles.badgeRow}>
                      <View style={styles.groupBadge}>
                        <Text style={[styles.groupBadgeText, isTamil && styles.tamilBody]}>
                          {isTamil ? badge.ta : badge.en}
                        </Text>
                      </View>
                      {item.nutrientComposition ? (
                        <Text style={styles.compText}>{item.nutrientComposition}</Text>
                      ) : null}
                    </View>
                    <Text style={[styles.fertDesc, isTamil && styles.tamilBody]} numberOfLines={2}>
                      {isTamil ? item.purposeTa : item.purposeEn}
                    </Text>
                  </View>
                  <TRArrowRightIcon color={TR_COLORS.secondary} size={17} />
                </Pressable>
              );
            })
          )}

          {/* Safety Footer */}
          <View style={styles.safetyFooter}>
            <InfoCircleIcon />
            <Text style={[styles.safetyFooterText, isTamil && styles.tamilBody]}>
              {isTamil
                ? 'மண் பரிசோதனை அடிப்படையிலான உர வழிகாட்டுதலைப் பின்பற்றவும்.'
                : 'Follow soil-test-based fertilizer guidance.'}
            </Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: TR_COLORS.bg },
  scroll: { flex: 1 },
  content: { paddingHorizontal: 16, paddingBottom: 36, alignItems: 'center' },
  container: { width: '100%', maxWidth: 680, gap: 12 },
  soilCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: TR_COLORS.accent,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#CEE2C4',
    padding: 13,
  },
  soilIconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  soilText: { flex: 1, gap: 2 },
  soilTitle: {
    fontFamily: 'Sora_700Bold',
    fontSize: 14.5,
    color: TR_COLORS.heading,
  },
  soilSub: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 12.5,
    color: TR_COLORS.secondary,
  },
  fertCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: TR_COLORS.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: TR_COLORS.border,
    padding: 11,
  },
  fertThumb: {
    width: 82,
    height: 70,
    borderRadius: 12,
    backgroundColor: TR_COLORS.accent,
  },
  fertBody: { flex: 1, gap: 4 },
  fertName: {
    fontFamily: 'Sora_700Bold',
    fontSize: 15,
    color: TR_COLORS.heading,
  },
  badgeRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  groupBadge: {
    backgroundColor: TR_COLORS.accent,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  groupBadgeText: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 11,
    color: TR_COLORS.primary,
  },
  compText: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 11.5,
    color: TR_COLORS.secondary,
  },
  fertDesc: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 12.5,
    lineHeight: 17,
    color: TR_COLORS.secondary,
  },
  safetyFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 6,
    paddingHorizontal: 4,
  },
  safetyFooterText: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 12.5,
    color: TR_COLORS.secondary,
  },
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
  tamilBody: { fontFamily: 'NotoSansTamil_500Medium' },
});
