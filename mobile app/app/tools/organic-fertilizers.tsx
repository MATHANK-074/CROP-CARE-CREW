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
import {
  TRArrowRightIcon,
  TR_COLORS,
  TRFilterChips,
  TRHeader,
  TRHeroBanner,
  TRPrimaryButton,
  TRSearchBar,
} from '../../components/tools/TreatmentRecoveryShared';
import {
  ToolDisclaimer,
  ToolEmptyState,
} from '../../components/tools/ToolsShared';
import { ORGANIC_FERTILIZERS } from '../../data/fertilizerCatalogue';
import { TOOLS_IMAGES } from '../../data/toolsCatalog';
import { useAuth, useLanguage } from '../../hooks';
import { useActiveFarmCrops } from '../../hooks/useActiveFarmCrops';
import {
  fetchTreatmentAdvisory,
  saveAdvisoryItem,
  type TreatmentAdvisoryResponse,
} from '../../services/treatmentRecoveryService';
import type { FertilizerGroup } from '../../types/tools';

const HERO_IMG = require('../../assets/images/treatment-recovery/organic-fertilizer.webp');

const GROUP_LABELS: Partial<Record<FertilizerGroup, { en: string; ta: string }>> = {
  organic_manure: { en: 'Organic manure', ta: 'இயற்கை எரு' },
  oil_cake: { en: 'Plant-based manure', ta: 'தாவரப் புண்ணாக்கு' },
  green_manure: { en: 'Green manure', ta: 'பசுந்தாள் உரம்' },
  biofertilizer: { en: 'Biofertilizer', ta: 'உயிர் உரம்' },
};

export default function OrganicFertilizersScreen() {
  const router = useRouter();
  const { session } = useAuth();
  const { activeFarm, activeCrops } = useActiveFarmCrops();
  const activeCrop = activeCrops[0];
  const { language, t } = useLanguage();
  const isTamil = language === 'ta';
  const tt = t.tools;

  const [query, setQuery] = useState('');
  const [group, setGroup] = useState<'all' | FertilizerGroup>('all');
  const [orgAdvisory, setOrgAdvisory] = useState<TreatmentAdvisoryResponse | null>(null);
  const [orgLoading, setOrgLoading] = useState(false);
  const [orgNotice, setOrgNotice] = useState<string | null>(null);

  const handleCheckOrganicAdvisory = async () => {
    setOrgLoading(true);
    setOrgNotice(null);
    try {
      const res = await fetchTreatmentAdvisory({
        token: session?.token || null,
        advisoryType: 'ORGANIC_FERTILIZER',
        farmId: activeFarm?.farmId || null,
        cropId: activeCrop?.cropId || activeCrop?.cropName || 'tomato',
      });
      if (res.ok && res.advisory) {
        setOrgAdvisory(res.advisory);
      } else {
        setOrgAdvisory(null);
        setOrgNotice(
          res.message ||
            (isTamil
              ? 'ஆஃப்லைன் நிலை: உள்ளூர் இயற்கை உர வழிகாட்டி காட்டப்படுகிறது.'
              : 'Offline mode: showing local organic fertilizer guide.')
        );
      }
    } finally {
      setOrgLoading(false);
    }
  };

  const handleSaveOrganicAdvisory = async () => {
    if (!session?.user?.id || !orgAdvisory) return;
    await saveAdvisoryItem(session.user.id, {
      id: `org-fert-${activeFarm?.farmId || 'general'}-${orgAdvisory.cropId || 'crop'}`,
      category: 'fertilizer',
      farmId: activeFarm?.farmId,
      cropId: orgAdvisory.cropId || undefined,
      knowledgeVersion: orgAdvisory.knowledgeVersion,
      title: isTamil ? 'இயற்கை உர ஆலோசனை' : 'Organic Fertilizer Advisory',
      subtitle: `${activeFarm?.name || 'Farm'} · ${orgAdvisory.verificationStatus}`,
      summary: orgAdvisory.reasoning.join(' · '),
      route: '/tools/organic-fertilizers',
    });
    setOrgNotice(tt.savedToast);
    setTimeout(() => setOrgNotice(null), 2500);
  };

  const categoryOptions = useMemo(() => {
    const present = new Set(ORGANIC_FERTILIZERS.map((f) => f.group));
    const ordered: Array<{ id: 'all' | FertilizerGroup; label: string }> = [
      { id: 'all', label: isTamil ? 'அனைத்தும்' : 'All' },
    ];
    const candidates: Array<{ id: FertilizerGroup; en: string; ta: string }> = [
      { id: 'organic_manure', en: 'Manures', ta: 'எரு & மண்புழு' },
      { id: 'oil_cake', en: 'Oil cakes', ta: 'புண்ணாக்கு' },
      { id: 'green_manure', en: 'Green manure', ta: 'பசுந்தாள்' },
      { id: 'biofertilizer', en: 'Biofertilizers', ta: 'உயிர் உரங்கள்' },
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
    return ORGANIC_FERTILIZERS.filter((f) => {
      if (group !== 'all' && f.group !== group) return false;
      if (!q) return true;
      return `${f.nameEn} ${f.nameTa} ${f.purposeEn} ${f.purposeTa}`.toLowerCase().includes(q);
    });
  }, [query, group]);

  return (
    <View style={styles.root}>
      <TRHeader
        title={isTamil ? 'இயற்கை உரங்கள்' : 'Organic Fertilizers'}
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
            headline={isTamil ? 'ஆரோக்கியமான மண்ணை உருவாக்குங்கள்.' : 'Build healthier soil.'}
            isTamil={isTamil}
          />

          <TRSearchBar
            value={query}
            onChangeText={setQuery}
            placeholder={
              isTamil
                ? 'மண்புழு உரம், வேப்பம் புண்ணாக்கு தேடுக'
                : 'Search Vermicompost, Neem Cake, Biofertilizers'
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
              const badge = GROUP_LABELS[item.group] || {
                en: 'Organic input',
                ta: 'இயற்கை இடுபொருள்',
              };
              return (
                <Pressable
                  key={item.id}
                  style={styles.orgCard}
                  onPress={() =>
                    router.push({
                      pathname: '/tools/fertilizer-details',
                      params: { id: item.id },
                    } as never)
                  }
                >
                  <Image source={thumb} style={styles.orgThumb} contentFit="cover" />
                  <View style={styles.orgBody}>
                    <Text style={[styles.orgName, isTamil && styles.tamilBold]}>
                      {isTamil ? item.nameTa : item.nameEn}
                    </Text>
                    <View style={styles.orgBadge}>
                      <Text style={[styles.orgBadgeText, isTamil && styles.tamilBody]}>
                        {isTamil ? badge.ta : badge.en}
                      </Text>
                    </View>
                    <Text style={[styles.orgDesc, isTamil && styles.tamilBody]} numberOfLines={2}>
                      {isTamil ? item.purposeTa : item.purposeEn}
                    </Text>
                    <View style={styles.viewGuidePill}>
                      <Text style={[styles.viewGuideText, isTamil && styles.tamilBold]}>
                        {isTamil ? 'வழிகாட்டியைப் பார்' : 'View guide'}
                      </Text>
                      <TRArrowRightIcon color={TR_COLORS.primary} size={14} />
                    </View>
                  </View>
                </Pressable>
              );
            })
          )}

          <ToolDisclaimer
            text={
              isTamil
                ? 'இயற்கை உரங்களின் ஊட்டச்சத்து அளவு தயாரிப்பு முறையைப் பொறுத்து மாறுபடும்; துல்லியமற்ற NPK சதவீதங்கள் வழங்கப்படவில்லை.'
                : 'Nutrient levels in organic manures vary by feedstock and composting; exact NPK percentages are not fabricated.'
            }
            isTamil={isTamil}
          />

          <TRPrimaryButton
            label={
              orgLoading
                ? isTamil
                  ? 'சரிபார்க்கிறது...'
                  : 'Checking...'
                : isTamil
                  ? 'பயிர் & மண் இயற்கை ஆலோசனையைப் பார்'
                  : 'Check Organic Guidance for My Crop'
            }
            onPress={() => void handleCheckOrganicAdvisory()}
            isTamil={isTamil}
          />

          {orgNotice ? (
            <ToolDisclaimer text={orgNotice} isTamil={isTamil} />
          ) : null}

          {orgAdvisory ? (
            <View style={styles.orgCard}>
              <View style={styles.orgBody}>
                <Text style={[styles.orgName, isTamil && styles.tamilBold]}>
                  {isTamil
                    ? `இயற்கை உர நிலை: ${orgAdvisory.verificationStatus}`
                    : `Organic Advisory: ${orgAdvisory.verificationStatus}`}
                </Text>
                <Text style={[styles.orgDesc, isTamil && styles.tamilBody]}>
                  {String(orgAdvisory.recommendations.soilConditionNote || '')}
                </Text>
                {orgAdvisory.safetyLimitations.map((lim, idx) => (
                  <Text key={idx} style={[styles.orgDesc, isTamil && styles.tamilBody]}>
                    {`• ${lim}`}
                  </Text>
                ))}
                <Pressable style={styles.viewGuidePill} onPress={() => void handleSaveOrganicAdvisory()}>
                  <Text style={[styles.viewGuideText, isTamil && styles.tamilBold]}>
                    {isTamil ? 'ஆலோசனையை சேமி' : 'Save Advisory'}
                  </Text>
                </Pressable>
              </View>
            </View>
          ) : null}

          <TRPrimaryButton
            label={isTamil ? 'என் பயிருக்குத் தேர்ந்தெடு' : 'Choose for my crop'}
            onPress={() =>
              router.push({
                pathname: '/tools/fertilizer-assessment',
                params: { mode: 'ORGANIC' },
              } as never)
            }
            isTamil={isTamil}
          />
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
  orgCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: TR_COLORS.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: TR_COLORS.border,
    padding: 11,
  },
  orgThumb: {
    width: 90,
    height: 82,
    borderRadius: 12,
    backgroundColor: TR_COLORS.accent,
  },
  orgBody: { flex: 1, gap: 4 },
  orgName: {
    fontFamily: 'Sora_700Bold',
    fontSize: 15.5,
    color: TR_COLORS.heading,
  },
  orgBadge: {
    alignSelf: 'flex-start',
    backgroundColor: TR_COLORS.accent,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  orgBadgeText: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 11,
    color: TR_COLORS.primary,
  },
  orgDesc: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 12.5,
    lineHeight: 17,
    color: TR_COLORS.secondary,
  },
  viewGuidePill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: TR_COLORS.accent,
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 5,
    marginTop: 2,
  },
  viewGuideText: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 12,
    color: TR_COLORS.primary,
  },
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
  tamilBody: { fontFamily: 'NotoSansTamil_500Medium' },
});
