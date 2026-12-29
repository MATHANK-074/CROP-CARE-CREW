import React, { useMemo, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, {
  Circle,
  Defs,
  LinearGradient,
  Path,
  Rect,
  Stop,
} from 'react-native-svg';
import { KrishiBottomNav } from '../../components/navigation/KrishiBottomNav';
import {
  ToolDisclaimer,
  ToolEmptyState,
  ToolPrimaryButton,
} from '../../components/tools/ToolsShared';
import { getCropImageSource } from '../../data/cropCatalogue';
import { TOOLS_IMAGES } from '../../data/toolsCatalog';
import {
  CROP_PROTECTION_REFERENCES,
  DISEASE_ADVISORIES,
} from '../../data/toolsReferences';
import { useLanguage } from '../../hooks';
import type {
  CropProtectionReference,
  DiseaseAdvisory,
  PestLibraryItem,
} from '../../types/tools';

const FARM_BG_IMAGE = require('../../assets/images/crop-protection/protection-farm-background.webp');

const UI_COLORS = {
  primary: '#194E32',
  bg: '#F7FAF6',
  card: '#FFFFFF',
  softGreen: '#E8F3DF',
  softGreenAlt: '#F2F8EC',
  border: '#DCE7D8',
  textPrimary: '#14251B',
  textSecondary: '#536052',
  organicBg: '#E5F3D9',
  chemicalBg: '#DCEEF8',
  ipmBg: '#FFF0D6',
};

type DetailTab = 'about' | 'management' | 'prevention';

function BackArrowIcon({ color }: { color: string }) {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
      <Path
        d="M15 18l-6-6 6-6"
        stroke={color}
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function InfoCircleIcon({ color }: { color: string }) {
  return (
    <Svg width={19} height={19} viewBox="0 0 24 24" fill="none">
      <Circle cx={12} cy={12} r={9} stroke={color} strokeWidth={1.8} />
      <Path d="M12 11v5M12 8h.01" stroke={color} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

function CheckIcon({ color }: { color: string }) {
  return (
    <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
      <Circle cx={12} cy={12} r={9} stroke={color} strokeWidth={1.8} />
      <Path
        d="M8.5 12.5l2.3 2.3 4.7-4.8"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

const DISEASE_CATEGORY_TA: Record<DiseaseAdvisory['category'], string> = {
  fungal: 'பூஞ்சாண நோய்',
  bacterial: 'பாக்டீரியா நோய்',
  viral: 'வைரஸ் நோய்',
  physiological: 'உடலியல் பாதிப்பு',
};

const PROT_CATEGORY_TA: Record<CropProtectionReference['category'], string> = {
  fungicides: 'பூஞ்சாணக் கொல்லி',
  insecticides: 'பூச்சிக்கொல்லி',
  bactericides: 'பாக்டீரியா கட்டுப்பாடு',
  herbicides: 'களைக்கொல்லி',
  biological_controls: 'உயிரியல் கட்டுப்பாடு',
  cultural_controls: 'உழவியல் கட்டுப்பாடு',
};

const PROT_CATEGORY_EN: Record<CropProtectionReference['category'], string> = {
  fungicides: 'Chemical Safety · Fungicides',
  insecticides: 'Chemical Safety · Insecticides',
  bactericides: 'Bactericides & Hygiene',
  herbicides: 'Weed Management',
  biological_controls: 'Biological Control',
  cultural_controls: 'Cultural & IPM Practices',
};

export default function CropProtectionDetailScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    kind?: 'disease' | 'pest' | 'protection';
    id?: string;
    payload?: string;
    cropId?: string;
    cropName?: string;
  }>();
  const { language } = useLanguage();
  const isTamil = language === 'ta';

  const [activeTab, setActiveTab] = useState<DetailTab>('about');
  const [showRefs, setShowRefs] = useState(false);
  const [showInfoNote, setShowInfoNote] = useState(false);

  const diseaseRecord = useMemo(
    () =>
      params.kind === 'disease'
        ? DISEASE_ADVISORIES.find((d) => d.id === params.id) || null
        : null,
    [params.id, params.kind]
  );

  const protectionRecord = useMemo(
    () =>
      params.kind === 'protection' || !params.kind
        ? CROP_PROTECTION_REFERENCES.find((p) => p.id === params.id) || null
        : null,
    [params.id, params.kind]
  );

  const pestRecord = useMemo<PestLibraryItem | null>(() => {
    if (params.kind !== 'pest' || !params.payload) return null;
    try {
      return JSON.parse(params.payload) as PestLibraryItem;
    } catch {
      return null;
    }
  }, [params.kind, params.payload]);

  const hasRecord = Boolean(diseaseRecord || protectionRecord || pestRecord);

  const headerTitle = diseaseRecord
    ? isTamil
      ? 'நோய் பாதுகாப்பு'
      : 'Disease Protection'
    : pestRecord
      ? isTamil
        ? 'பூச்சி பாதுகாப்பு'
        : 'Pest Protection'
      : isTamil
        ? 'பயிர் பாதுகாப்பு விவரம்'
        : 'Protection Details';

  const titleText = diseaseRecord
    ? isTamil
      ? diseaseRecord.diseaseNameTa
      : diseaseRecord.diseaseNameEn
    : pestRecord
      ? isTamil
        ? pestRecord.name.ta
        : pestRecord.name.en
      : protectionRecord
        ? isTamil
          ? protectionRecord.titleTa
          : protectionRecord.titleEn
        : '';

  const scientificText = pestRecord?.scientificName || null;

  const categoryBadge = diseaseRecord
    ? isTamil
      ? DISEASE_CATEGORY_TA[diseaseRecord.category]
      : `${diseaseRecord.category.charAt(0).toUpperCase()}${diseaseRecord.category.slice(1)}`
    : pestRecord
      ? pestRecord.referenceOnly
        ? isTamil
          ? 'உள்ளூர் குறிப்பு'
          : 'Reference Only'
        : isTamil
          ? 'ஆதார அடிப்படையிலான ஆய்வு'
          : 'Source-Backed Guide'
      : protectionRecord
        ? isTamil
          ? PROT_CATEGORY_TA[protectionRecord.category]
          : PROT_CATEGORY_EN[protectionRecord.category]
        : '';

  const cropScopeText = diseaseRecord
    ? isTamil
      ? diseaseRecord.cropNameTa
      : diseaseRecord.cropNameEn
    : pestRecord
      ? isTamil
        ? pestRecord.cropName.ta
        : pestRecord.cropName.en
      : protectionRecord
        ? protectionRecord.approvedCrops.join(', ')
        : params.cropName || '';

  const thumbSource = diseaseRecord
    ? getCropImageSource(diseaseRecord.cropId)
    : pestRecord
      ? getCropImageSource(pestRecord.cropId)
      : TOOLS_IMAGES['crop-protection'];

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/tools/crop-protection' as never);
    }
  };

  const fontBody = isTamil ? 'NotoSansTamil_500Medium' : 'Manrope_500Medium';
  const fontSemi = isTamil ? 'NotoSansTamil_600SemiBold' : 'Manrope_600SemiBold';
  const fontHeading = isTamil ? 'NotoSansTamil_700Bold' : 'Sora_700Bold';

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <View style={styles.bgLayer} pointerEvents="none">
        <Image source={FARM_BG_IMAGE} style={styles.bgFarmImage} contentFit="cover" />
        <View style={styles.bgFadeOverlay}>
          <Svg width="100%" height="100%" viewBox="0 0 400 800" preserveAspectRatio="none">
            <Defs>
              <LinearGradient id="protDetailFade" x1="0%" y1="0%" x2="0%" y2="100%">
                <Stop offset="0%" stopColor="#F7FAF6" stopOpacity="1" />
                <Stop offset="62%" stopColor="#F7FAF6" stopOpacity="0.96" />
                <Stop offset="84%" stopColor="#F7FAF6" stopOpacity="0.68" />
                <Stop offset="100%" stopColor="#F7FAF6" stopOpacity="0.22" />
              </LinearGradient>
            </Defs>
            <Rect x={0} y={0} width={400} height={800} fill="url(#protDetailFade)" />
          </Svg>
        </View>
      </View>

      <View style={styles.headerOuter}>
        <View style={styles.header}>
          <Pressable
            onPress={handleBack}
            style={styles.circleBtn}
            accessibilityLabel={isTamil ? 'பின் செல்' : 'Go back'}
          >
            <BackArrowIcon color={UI_COLORS.textPrimary} />
          </Pressable>

          <Text style={[styles.headerTitle, { fontFamily: fontHeading }]} numberOfLines={1}>
            {headerTitle}
          </Text>

          <Pressable
            onPress={() => setShowInfoNote((prev) => !prev)}
            style={[styles.circleBtn, showInfoNote && styles.circleBtnActive]}
            accessibilityLabel={isTamil ? 'தகவல்' : 'Information'}
          >
            <InfoCircleIcon color={showInfoNote ? '#FFFFFF' : UI_COLORS.primary} />
          </Pressable>
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.centeredContainer}>
          {showInfoNote ? (
            <View style={styles.infoNoteBanner}>
              <Text style={[styles.infoNoteText, { fontFamily: fontBody }]}>
                {isTamil
                  ? 'இது வேளாண் விரிவாக்க ஆதாரங்களைக் கொண்ட பாதுகாப்பு வழிகாட்டி. ரசாயன மருந்து தெளிப்பதற்கு முன் வேளாண் அலுவலரிடம் உறுதிப்படுத்தவும்.'
                  : 'Educational crop protection reference. Always verify product labels and consult an Agricultural Officer before applying chemicals.'}
              </Text>
            </View>
          ) : null}

          {!hasRecord ? (
            <>
              <ToolEmptyState
                title={isTamil ? 'பாதுகாப்பு பதிவு கிடைக்கவில்லை' : 'Protection Record Not Found'}
                body={
                  isTamil
                    ? 'பயிர் பாதுகாப்பு முகப்பிலிருந்து ஒரு பதிவைத் தேர்வு செய்யவும்.'
                    : 'Please select a protection guide from the Crop Protection dashboard.'
                }
                isTamil={isTamil}
              />
              <ToolPrimaryButton
                label={isTamil ? 'பயிர் பாதுகாப்பிற்கு செல்' : 'Back to Crop Protection'}
                onPress={() => router.replace('/tools/crop-protection' as never)}
                isTamil={isTamil}
              />
            </>
          ) : (
            <>
              {/* Overview Card */}
              <View style={styles.overviewCard}>
                <View style={styles.overviewTopRow}>
                  <Image source={thumbSource} style={styles.overviewThumb} contentFit="cover" />
                  <View style={styles.overviewMetaCol}>
                    <View style={styles.catBadge}>
                      <Text style={[styles.catBadgeText, { fontFamily: fontSemi }]}>
                        {categoryBadge}
                      </Text>
                    </View>
                    <Text style={[styles.titleText, { fontFamily: fontHeading }]} numberOfLines={2}>
                      {titleText}
                    </Text>
                    {scientificText ? (
                      <Text style={styles.scientificName}>{scientificText}</Text>
                    ) : null}
                    {cropScopeText ? (
                      <Text style={[styles.cropScopeText, { fontFamily: fontBody }]} numberOfLines={2}>
                        {isTamil ? 'பொருந்தும் பயிர்: ' : 'Crop: '}
                        {cropScopeText}
                      </Text>
                    ) : null}
                  </View>
                </View>
              </View>

              {/* Segmented Tabs */}
              <View style={styles.tabRow}>
                {(
                  [
                    { id: 'about', label: isTamil ? 'விவரம்' : 'About' },
                    { id: 'management', label: isTamil ? 'மேலாண்மை' : 'Management' },
                    { id: 'prevention', label: isTamil ? 'தடுப்பு' : 'Prevention' },
                  ] as const
                ).map((tab) => {
                  const active = activeTab === tab.id;
                  return (
                    <Pressable
                      key={tab.id}
                      onPress={() => setActiveTab(tab.id)}
                      style={[styles.tabPill, active ? styles.tabPillActive : styles.tabPillIdle]}
                    >
                      <Text
                        style={[
                          styles.tabText,
                          { fontFamily: fontSemi },
                          active ? styles.tabTextActive : styles.tabTextIdle,
                        ]}
                      >
                        {tab.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {/* Tab 1: About */}
              {activeTab === 'about' ? (
                <View style={styles.card}>
                  <View style={styles.section}>
                    <Text style={[styles.sectionTitle, { fontFamily: fontHeading }]}>
                      {isTamil ? 'மேலோட்டம்' : 'Overview'}
                    </Text>
                    <Text style={[styles.bodyText, { fontFamily: fontBody }]}>
                      {diseaseRecord
                        ? isTamil
                          ? `${diseaseRecord.cropNameTa} பயிரில் காணப்படும் ${diseaseRecord.diseaseNameTa} பற்றிய வேளாண் விரிவாக்க வழிகாட்டல்.`
                          : `Agricultural extension guidance for ${diseaseRecord.diseaseNameEn} in ${diseaseRecord.cropNameEn}.`
                        : pestRecord
                          ? isTamil
                            ? pestRecord.inspection.ta
                            : pestRecord.inspection.en
                          : protectionRecord
                            ? isTamil
                              ? protectionRecord.summaryTa
                              : protectionRecord.summaryEn
                            : ''}
                    </Text>
                  </View>

                  {/* Two-column info card */}
                  <View style={styles.twoColCard}>
                    <View style={styles.twoColHalf}>
                      <Text style={[styles.twoColHeading, { fontFamily: fontHeading }]}>
                        {pestRecord
                          ? isTamil
                            ? 'பாதிக்கப்பட்ட பகுதி'
                            : 'Affected Parts'
                          : protectionRecord
                            ? isTamil
                              ? 'இலக்கு நோய்கள் / பூச்சிகள்'
                              : 'Target Scope'
                            : isTamil
                              ? 'பயிர்'
                              : 'Crop'}
                      </Text>
                      <Text style={[styles.twoColBody, { fontFamily: fontBody }]}>
                        {pestRecord
                          ? pestRecord.affectedParts.join(', ')
                          : protectionRecord
                            ? protectionRecord.targetPestsOrDiseases.join(', ')
                            : cropScopeText}
                      </Text>
                    </View>
                    <View style={styles.twoColDivider} />
                    <View style={styles.twoColHalf}>
                      <Text style={[styles.twoColHeading, { fontFamily: fontHeading }]}>
                        {isTamil ? 'பொருந்தும் பயிர்கள்' : 'Applicable Crops'}
                      </Text>
                      <Text style={[styles.twoColBody, { fontFamily: fontBody }]}>
                        {cropScopeText}
                      </Text>
                    </View>
                  </View>

                  {/* Symptoms */}
                  {diseaseRecord || pestRecord ? (
                    <View style={styles.section}>
                      <Text style={[styles.sectionTitle, { fontFamily: fontHeading }]}>
                        {isTamil ? 'காணப்படும் அறிகுறிகள்' : 'Observable Symptoms'}
                      </Text>
                      {(diseaseRecord
                        ? isTamil
                          ? diseaseRecord.symptomsTa
                          : diseaseRecord.symptomsEn
                        : pestRecord
                          ? pestRecord.symptoms.map((s) => (isTamil ? s.ta : s.en))
                          : []
                      ).map((sym, idx) => (
                        <View key={idx} style={styles.bulletRow}>
                          <CheckIcon color={UI_COLORS.primary} />
                          <Text style={[styles.bulletText, { fontFamily: fontBody }]}>{sym}</Text>
                        </View>
                      ))}
                    </View>
                  ) : null}

                  {protectionRecord?.activeIngredient ? (
                    <View style={styles.section}>
                      <Text style={[styles.sectionTitle, { fontFamily: fontHeading }]}>
                        {isTamil ? 'விவரக்குறிப்பு' : 'Reference Details'}
                      </Text>
                      <Text style={[styles.bodyText, { fontFamily: fontBody }]}>
                        {isTamil ? 'செயலில் உள்ள பொருள்: ' : 'Active Ingredient: '}
                        {protectionRecord.activeIngredient}
                      </Text>
                      {protectionRecord.formulation ? (
                        <Text style={[styles.bodyText, { fontFamily: fontBody }]}>
                          {isTamil ? 'வடிவம்: ' : 'Formulation: '}
                          {protectionRecord.formulation}
                        </Text>
                      ) : null}
                    </View>
                  ) : null}
                </View>
              ) : null}

              {/* Tab 2: Management */}
              {activeTab === 'management' ? (
                <View style={styles.stack}>
                  <View style={[styles.mgmtCard, { backgroundColor: UI_COLORS.organicBg }]}>
                    <Text style={[styles.mgmtTitle, { color: UI_COLORS.primary, fontFamily: fontHeading }]}>
                      {isTamil ? 'உழவியல் & இயந்திர கட்டுப்பாடு' : 'Cultural & Mechanical Control'}
                    </Text>
                    {(diseaseRecord
                      ? isTamil
                        ? diseaseRecord.culturalControlsTa
                        : diseaseRecord.culturalControlsEn
                      : pestRecord
                        ? isTamil
                          ? pestRecord.managementGuidance.organic.itemsTa
                          : pestRecord.managementGuidance.organic.itemsEn
                        : protectionRecord
                          ? [isTamil ? protectionRecord.summaryTa : protectionRecord.summaryEn]
                          : []
                    ).length > 0 ? (
                      (diseaseRecord
                        ? isTamil
                          ? diseaseRecord.culturalControlsTa
                          : diseaseRecord.culturalControlsEn
                        : pestRecord
                          ? isTamil
                            ? pestRecord.managementGuidance.organic.itemsTa
                            : pestRecord.managementGuidance.organic.itemsEn
                          : protectionRecord
                            ? [isTamil ? protectionRecord.summaryTa : protectionRecord.summaryEn]
                            : []
                      ).map((item, idx) => (
                        <Text key={idx} style={[styles.bodyText, { fontFamily: fontBody }]}>
                          • {item}
                        </Text>
                      ))
                    ) : (
                      <Text style={[styles.mutedText, { fontFamily: fontBody }]}>
                        {isTamil
                          ? 'குறிப்பிட்ட உழவியல் கட்டுப்பாட்டு படிகள் பதிவு செய்யப்படவில்லை.'
                          : 'No specific cultural/mechanical steps recorded for this item.'}
                      </Text>
                    )}
                  </View>

                  {diseaseRecord ? (
                    <View style={[styles.mgmtCard, { backgroundColor: UI_COLORS.softGreenAlt }]}>
                      <Text style={[styles.mgmtTitle, { color: UI_COLORS.primary, fontFamily: fontHeading }]}>
                        {isTamil ? 'உயிரியல் / இயற்கை மேலாண்மை' : 'Biological & Natural Management'}
                      </Text>
                      {(isTamil ? diseaseRecord.biologicalOptionsTa : diseaseRecord.biologicalOptionsEn).map(
                        (item, idx) => (
                          <Text key={idx} style={[styles.bodyText, { fontFamily: fontBody }]}>
                            • {item}
                          </Text>
                        )
                      )}
                    </View>
                  ) : null}

                  <View style={[styles.mgmtCard, { backgroundColor: UI_COLORS.chemicalBg }]}>
                    <Text style={[styles.mgmtTitle, { color: '#1E40AF', fontFamily: fontHeading }]}>
                      {isTamil ? 'ரசாயன பாதுகாப்பு' : 'Chemical Safety'}
                    </Text>
                    <Text style={[styles.bodyText, { fontFamily: fontBody }]}>
                      {protectionRecord
                        ? isTamil
                          ? `${protectionRecord.ppeGuidanceTa}\n${protectionRecord.preHarvestIntervalNoteTa}`
                          : `${protectionRecord.ppeGuidanceEn}\n${protectionRecord.preHarvestIntervalNoteEn}`
                        : pestRecord
                          ? isTamil
                            ? pestRecord.managementGuidance.chemical.messageTa
                            : pestRecord.managementGuidance.chemical.messageEn
                          : isTamil
                            ? 'சரிபார்க்கப்பட்ட ரசாயன மருந்து அளவுகள் தற்போது இல்லை. அங்கீகரிக்கப்பட்ட தயாரிப்பு லேபிள் மற்றும் வேளாண் அலுவலரின் ஆலோசனையைப் பின்பற்றவும்.'
                            : 'Verified chemical treatment guidance is unavailable here. Confirm approved product labels with an Agricultural Officer before spraying.'}
                    </Text>
                  </View>

                  {pestRecord ? (
                    <View style={[styles.mgmtCard, { backgroundColor: UI_COLORS.ipmBg }]}>
                      <Text style={[styles.mgmtTitle, { color: '#7C4A03', fontFamily: fontHeading }]}>
                        {isTamil ? 'ஒருங்கிணைந்த மேலாண்மை (IPM)' : 'Integrated Management (IPM)'}
                      </Text>
                      {(isTamil
                        ? pestRecord.managementGuidance.ipm.itemsTa
                        : pestRecord.managementGuidance.ipm.itemsEn
                      ).map((item, idx) => (
                        <Text key={idx} style={[styles.bodyText, { fontFamily: fontBody }]}>
                          • {item}
                        </Text>
                      ))}
                    </View>
                  ) : null}
                </View>
              ) : null}

              {/* Tab 3: Prevention */}
              {activeTab === 'prevention' ? (
                <View style={styles.card}>
                  <Text style={[styles.sectionTitle, { fontFamily: fontHeading }]}>
                    {isTamil ? 'தடுப்பு & முன்னெச்சரிக்கை முறைகள்' : 'Preventive Practices'}
                  </Text>
                  {(diseaseRecord
                    ? [
                        ...(isTamil ? diseaseRecord.preventionTa : diseaseRecord.preventionEn),
                        ...(isTamil ? diseaseRecord.precautionsTa : diseaseRecord.precautionsEn),
                      ]
                    : pestRecord
                      ? isTamil
                        ? pestRecord.managementGuidance.ipm.itemsTa
                        : pestRecord.managementGuidance.ipm.itemsEn
                      : protectionRecord
                        ? [
                            isTamil
                              ? protectionRecord.ppeGuidanceTa
                              : protectionRecord.ppeGuidanceEn,
                            isTamil
                              ? protectionRecord.preHarvestIntervalNoteTa
                              : protectionRecord.preHarvestIntervalNoteEn,
                          ]
                        : []
                  ).map((item, idx) => (
                    <View key={idx} style={styles.bulletRow}>
                      <CheckIcon color={UI_COLORS.primary} />
                      <Text style={[styles.bulletText, { fontFamily: fontBody }]}>{item}</Text>
                    </View>
                  ))}
                </View>
              ) : null}

              {/* Agricultural References (Expandable) */}
              <View style={styles.refsCard}>
                <Pressable onPress={() => setShowRefs((prev) => !prev)} style={styles.refsHeader}>
                  <Text style={[styles.refsTitle, { fontFamily: fontSemi }]}>
                    {isTamil ? 'வேளாண் ஆதாரங்கள்' : 'Agricultural References'}
                  </Text>
                  <Text style={[styles.refsToggle, { fontFamily: fontSemi }]}>
                    {showRefs ? '▲' : '▼'}
                  </Text>
                </Pressable>
                {showRefs ? (
                  <View style={styles.refsBody}>
                    {diseaseRecord ? (
                      <Text style={[styles.mutedText, { fontFamily: fontBody }]}>
                        {diseaseRecord.referenceSource}
                      </Text>
                    ) : null}
                    {protectionRecord ? (
                      <Text style={[styles.mutedText, { fontFamily: fontBody }]}>
                        {protectionRecord.officialReference}
                      </Text>
                    ) : null}
                    {pestRecord?.sourceReferences?.map((src) => (
                      <Pressable key={src.sourceId} onPress={() => void Linking.openURL(src.url)}>
                        <Text style={[styles.refLink, { fontFamily: fontBody }]}>
                          [{src.sourceId}] {src.publisher} — {src.scope} ({src.reviewedDate})
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                ) : null}
              </View>
            </>
          )}

          <ToolDisclaimer
            text={
              isTamil
                ? 'KrishiGuard தானியங்கி ரசாயன மருந்து பரிந்துரைகளை வழங்காது. வேளாண் அலுவலரின் ஆலோசனையைப் பின்பற்றவும்.'
                : 'KrishiGuard does not issue automatic chemical prescriptions. Verify against approved product labels and local extension advice.'
            }
            isTamil={isTamil}
          />
        </View>
      </ScrollView>

      <KrishiBottomNav activeTab="tools" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: UI_COLORS.bg },
  bgLayer: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  bgFarmImage: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '60%' },
  bgFadeOverlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },

  headerOuter: { alignItems: 'center' },
  header: {
    width: '100%',
    maxWidth: 680,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 10,
    gap: 10,
  },
  circleBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: UI_COLORS.card,
    borderWidth: 1,
    borderColor: UI_COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleBtnActive: { backgroundColor: UI_COLORS.primary, borderColor: UI_COLORS.primary },
  headerTitle: {
    flex: 1,
    textAlign: 'center',
    fontSize: 17.5,
    color: UI_COLORS.textPrimary,
  },

  scroll: { flex: 1 },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 120,
    alignItems: 'center',
  },
  centeredContainer: { width: '100%', maxWidth: 680, gap: 13 },

  infoNoteBanner: {
    backgroundColor: UI_COLORS.softGreen,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: UI_COLORS.border,
  },
  infoNoteText: { fontSize: 12.5, color: UI_COLORS.primary, lineHeight: 18 },

  overviewCard: {
    backgroundColor: UI_COLORS.card,
    borderRadius: 20,
    padding: 14,
    borderWidth: 1,
    borderColor: UI_COLORS.border,
  },
  overviewTopRow: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  overviewThumb: {
    width: 104,
    height: 104,
    borderRadius: 15,
    backgroundColor: UI_COLORS.softGreen,
  },
  overviewMetaCol: { flex: 1, gap: 4 },
  catBadge: {
    alignSelf: 'flex-start',
    backgroundColor: UI_COLORS.softGreen,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  catBadgeText: { fontSize: 11, color: UI_COLORS.primary },
  titleText: { fontSize: 17.5, color: UI_COLORS.textPrimary, lineHeight: 22 },
  scientificName: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 12.5,
    fontStyle: 'italic',
    color: UI_COLORS.primary,
  },
  cropScopeText: { fontSize: 12.5, color: UI_COLORS.textSecondary, lineHeight: 17 },

  tabRow: {
    flexDirection: 'row',
    backgroundColor: UI_COLORS.softGreen,
    borderRadius: 999,
    padding: 4,
    gap: 4,
  },
  tabPill: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabPillActive: { backgroundColor: UI_COLORS.primary },
  tabPillIdle: { backgroundColor: 'transparent' },
  tabText: { fontSize: 12.5 },
  tabTextActive: { color: '#FFFFFF' },
  tabTextIdle: { color: UI_COLORS.primary },

  card: {
    backgroundColor: UI_COLORS.card,
    borderRadius: 18,
    padding: 15,
    borderWidth: 1,
    borderColor: UI_COLORS.border,
    gap: 12,
  },
  section: { gap: 6 },
  sectionTitle: { fontSize: 14.5, color: UI_COLORS.textPrimary },
  bodyText: { fontSize: 13, color: UI_COLORS.textPrimary, lineHeight: 19 },
  mutedText: { fontSize: 12.5, color: UI_COLORS.textSecondary, lineHeight: 18 },

  twoColCard: {
    flexDirection: 'row',
    backgroundColor: UI_COLORS.softGreenAlt,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: UI_COLORS.border,
    gap: 10,
  },
  twoColHalf: { flex: 1, gap: 3 },
  twoColDivider: { width: 1, backgroundColor: UI_COLORS.border },
  twoColHeading: { fontSize: 12.5, color: UI_COLORS.primary },
  twoColBody: { fontSize: 12.5, color: UI_COLORS.textPrimary, lineHeight: 17 },

  bulletRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  bulletText: { flex: 1, fontSize: 13, color: UI_COLORS.textPrimary, lineHeight: 19 },

  stack: { gap: 10 },
  mgmtCard: {
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: UI_COLORS.border,
    gap: 6,
  },
  mgmtTitle: { fontSize: 14 },

  refsCard: {
    backgroundColor: UI_COLORS.card,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: UI_COLORS.border,
    gap: 8,
  },
  refsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  refsTitle: { fontSize: 13, color: UI_COLORS.primary },
  refsToggle: { fontSize: 12, color: UI_COLORS.primary },
  refsBody: { gap: 6, paddingTop: 4 },
  refLink: {
    fontSize: 12,
    color: UI_COLORS.primary,
    textDecorationLine: 'underline',
    lineHeight: 17,
  },
});
