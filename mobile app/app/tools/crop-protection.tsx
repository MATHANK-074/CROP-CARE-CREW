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
  TRHeader,
  TRHeroBanner,
  TRPrimaryButton,
  TRSafetyCard,
  TRSearchBar,
} from '../../components/tools/TreatmentRecoveryShared';
import { ToolEmptyState } from '../../components/tools/ToolsShared';
import { TOOLS_IMAGES } from '../../data/toolsCatalog';
import { useActiveFarmCrops } from '../../hooks/useActiveFarmCrops';
import { useLanguage } from '../../hooks';

const HERO_IMG = require('../../assets/images/treatment-recovery/crop-protection.webp');
const CULTURAL_IMG = TOOLS_IMAGES['pest-identification'];
const BIOLOGICAL_IMG = TOOLS_IMAGES['organic-fertilizer'];
const CHEMICAL_IMG = TOOLS_IMAGES['pesticide-calculator'];

interface ProtectionCategoryItem {
  id: 'cultural' | 'biological' | 'chemical';
  titleEn: string;
  titleTa: string;
  descEn: string;
  descTa: string;
  image: number;
  keywords: string;
}

const PROTECTION_CATEGORIES: ProtectionCategoryItem[] = [
  {
    id: 'cultural',
    titleEn: 'Cultural control',
    titleTa: 'சாகுபடி முறை கட்டுப்பாடு',
    descEn: 'Field and crop practices that reduce pest problems.',
    descTa: 'பூச்சிப் பிரச்சனைகளைக் குறைக்கும் வயல் மற்றும் பயிர் முறைகள்.',
    image: CULTURAL_IMG,
    keywords: 'cultural field sanitation trap crop rotation monitoring',
  },
  {
    id: 'biological',
    titleEn: 'Biological control',
    titleTa: 'உயிரியல் கட்டுப்பாடு',
    descEn: 'Use of natural enemies (e.g., beneficial insects).',
    descTa: 'நன்மை செய்யும் பூச்சிகள் மற்றும் இயற்கை எதிரிகளைப் பயன்படுத்துதல்.',
    image: BIOLOGICAL_IMG,
    keywords: 'biological natural enemies beneficial insects trichoderma neem',
  },
  {
    id: 'chemical',
    titleEn: 'Chemical options',
    titleTa: 'ரசாயன பாதுகாப்பு முறைகள்',
    descEn: 'Approved crop protection options when needed.',
    descTa: 'தேவைப்படும்போது அங்கீகரிக்கப்பட்ட பயிர் பாதுகாப்பு முறைகள்.',
    image: CHEMICAL_IMG,
    keywords: 'chemical label registered pesticide spray safety phi',
  },
];

export default function CropProtectionScreen() {
  const router = useRouter();
  const { language, t } = useLanguage();
  const isTamil = language === 'ta';
  const tt = t.tools;
  const { activeCrops } = useActiveFarmCrops();

  const [query, setQuery] = useState('');

  const defaultCropId = activeCrops[0]?.cropId || 'tomato';

  const filteredCategories = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return PROTECTION_CATEGORIES;
    return PROTECTION_CATEGORIES.filter((cat) =>
      `${cat.titleEn} ${cat.titleTa} ${cat.descEn} ${cat.descTa} ${cat.keywords}`
        .toLowerCase()
        .includes(q)
    );
  }, [query]);

  const openOverview = (focus?: string) => {
    router.push({
      pathname: '/tools/crop-protection-overview',
      params: {
        cropId: defaultCropId,
        focus: focus || 'overview',
      },
    } as never);
  };

  return (
    <View style={styles.root}>
      <TRHeader
        title={isTamil ? 'பயிர் பாதுகாப்பு' : 'Crop Protection'}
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
            headline={isTamil ? 'உங்கள் பயிரைப் பாதுகாப்பாகப் பாதுகாக்கவும்.' : 'Protect your crop safely.'}
            isTamil={isTamil}
          />

          <TRSearchBar
            value={query}
            onChangeText={setQuery}
            placeholder={isTamil ? 'பூச்சி அல்லது பயிர் தேடுக' : 'Search pest or crop'}
            isTamil={isTamil}
          />

          {filteredCategories.length === 0 ? (
            <ToolEmptyState
              title={tt.noSearchTitle}
              body={tt.noSearchBody}
              isTamil={isTamil}
            />
          ) : (
            filteredCategories.map((cat) => (
              <Pressable
                key={cat.id}
                style={styles.catCard}
                onPress={() => openOverview(cat.id)}
              >
                <Image source={cat.image} style={styles.catThumb} contentFit="cover" />
                <View style={styles.catBody}>
                  <Text style={[styles.catTitle, isTamil && styles.tamilBold]}>
                    {isTamil ? cat.titleTa : cat.titleEn}
                  </Text>
                  <Text style={[styles.catDesc, isTamil && styles.tamilBody]} numberOfLines={2}>
                    {isTamil ? cat.descTa : cat.descEn}
                  </Text>
                </View>
                <TRArrowRightIcon color={TR_COLORS.secondary} size={17} />
              </Pressable>
            ))
          )}

          <TRSafetyCard
            title={isTamil ? 'பாதுகாப்பே முதன்மை' : 'Safety first'}
            body={
              isTamil
                ? 'அங்கீகரிக்கப்பட்ட லேபிள், பயிர்-பூச்சி பொருத்தம், பாதுகாப்பு கவசங்கள், அறுவடைக்கு முந்தைய இடைவெளி (PHI) மற்றும் சுற்றுச்சூழல் முன்னெச்சரிக்கைகளைச் சரிபார்க்கவும்.'
                : 'Check product registration, approved crop and target pest labels, protective equipment, pre-harvest intervals, re-entry intervals and environmental precautions.'
            }
            isTamil={isTamil}
          />

          <TRPrimaryButton
            label={isTamil ? 'பாதுகாப்பு வழிகாட்டிகளைப் பார்' : 'Explore protection guides'}
            onPress={() => openOverview('overview')}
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
  catCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: TR_COLORS.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: TR_COLORS.border,
    padding: 11,
  },
  catThumb: {
    width: 82,
    height: 68,
    borderRadius: 12,
    backgroundColor: TR_COLORS.accent,
  },
  catBody: { flex: 1, gap: 3 },
  catTitle: {
    fontFamily: 'Sora_700Bold',
    fontSize: 15.5,
    color: TR_COLORS.heading,
  },
  catDesc: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 12.5,
    lineHeight: 17,
    color: TR_COLORS.secondary,
  },
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
  tamilBody: { fontFamily: 'NotoSansTamil_500Medium' },
});
