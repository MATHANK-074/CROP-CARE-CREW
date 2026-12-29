import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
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
import { getCropImageSource } from '../../data/cropCatalogue';
import { useAuth, useLanguage } from '../../hooks';
import { useFarmWeather } from '../../hooks/useFarmWeather';
import {
  type CultivationSeason,
  type FarmSuitabilityContext,
  type SuitabilityAssessmentInput,
  type SuitabilityFarmingMethod,
  type WaterAvailabilityLevel,
  extractNutrientSummary,
  loadFarmSuitabilityContext,
  runCropSuitabilityAssessment,
} from '../../services/cropSuitabilityService';
import { toCanonicalAcres } from '../../services/plotService';

const SOIL_IMG = require('../../assets/images/crop-suitability/soil-assessment.webp');
const IRRIGATION_IMG = require('../../assets/images/crop-suitability/irrigation-assessment.webp');
const FARM_BG_IMG = require('../../assets/images/crop-suitability/suitability-farm-background.webp');

const UI = {
  primary: '#164521',
  deepForest: '#142A10',
  actionGreen: '#08752B',
  bg: '#F8FAF8',
  card: '#FFFFFF',
  textPrimary: '#14251A',
  textSecondary: '#536052',
  softGreen: '#EDF6E5',
  softAmber: '#FFF3DA',
  softRed: '#FDEAEA',
  border: '#E1E8E1',
};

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

function ChevronIcon({ color, rotated }: { color: string; rotated?: boolean }) {
  return (
    <Svg
      width={18}
      height={18}
      viewBox="0 0 24 24"
      fill="none"
      style={rotated ? { transform: [{ rotate: '90deg' }] } : undefined}
    >
      <Path
        d="M9 6l6 6-6 6"
        stroke={color}
        strokeWidth={2.1}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function ArrowRightIcon({ color }: { color: string }) {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
      <Path
        d="M5 12h14M13 6l6 6-6 6"
        stroke={color}
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function parseMonthFromIso(dateStr: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) return null;
  const m = Number(match[2]);
  return m >= 1 && m <= 12 ? m : null;
}

export default function CropSuitabilityAssessmentScreen() {
  const router = useRouter();
  const { session } = useAuth();
  const { language } = useLanguage();
  const isTamil = language === 'ta';
  const { activeFarm, weather } = useFarmWeather();

  const [ctx, setCtx] = useState<FarmSuitabilityContext | null>(null);
  const [loadingCtx, setLoadingCtx] = useState(true);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  // Editable assessment fields
  const [soilType, setSoilType] = useState('');
  const [drainage, setDrainage] = useState('');
  const [soilPhText, setSoilPhText] = useState('');
  const [season, setSeason] = useState<CultivationSeason | ''>('');
  const [sowingDate, setSowingDate] = useState(new Date().toISOString().slice(0, 10));
  const [irrigated, setIrrigated] = useState(true);
  const [waterSource, setWaterSource] = useState('');
  const [irrigationMethod, setIrrigationMethod] = useState('');
  const [waterAvailability, setWaterAvailability] = useState<WaterAvailabilityLevel>('MEDIUM');
  const [proposedArea, setProposedArea] = useState('');
  const [areaUnit, setAreaUnit] = useState<'acre' | 'hectare' | 'cent'>('acre');
  const [farmingMethod, setFarmingMethod] = useState<SuitabilityFarmingMethod>('integrated');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoadingCtx(true);
      try {
        const loaded = await loadFarmSuitabilityContext(session, activeFarm);
        if (!active) return;
        setCtx(loaded);
        setSoilType(loaded.soilType || '');
        setDrainage(loaded.drainageCondition || '');
        setSoilPhText(
          typeof loaded.soilTest?.ph === 'number' ? String(loaded.soilTest.ph) : ''
        );
        setIrrigationMethod(loaded.preferredIrrigationMethod || '');
        setFarmingMethod(loaded.preferredFarmingMethod || 'integrated');
        if (loaded.preferredIrrigationMethod === 'rainfed') {
          setIrrigated(false);
          setWaterAvailability('LOW');
        }
      } finally {
        if (active) setLoadingCtx(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [activeFarm, session?.token, session?.user?.id]);

  const nutrients = useMemo(
    () => extractNutrientSummary(ctx?.soilAdvisory || null, ctx?.soilTest || null),
    [ctx?.soilAdvisory, ctx?.soilTest]
  );

  const toggleCard = (key: string) => {
    setExpanded((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const proposedAcres = useMemo(() => {
    const val = Number(proposedArea);
    if (!Number.isFinite(val) || val <= 0) return null;
    const unitArg =
      areaUnit === 'acre' ? 'acres' : areaUnit === 'hectare' ? 'hectares' : 'cents';
    return toCanonicalAcres(val, unitArg);
  }, [proposedArea, areaUnit]);

  const areaExceedsAvailable =
    ctx?.availableAcres !== null &&
    ctx?.availableAcres !== undefined &&
    proposedAcres !== null &&
    proposedAcres > ctx.availableAcres + 0.001;

  const handleSubmit = async () => {
    setErrorMsg(null);
    if (!activeFarm?.farmId) {
      setErrorMsg(
        isTamil
          ? 'பொருத்த மதிப்பீட்டிற்கு முதலில் ஒரு பண்ணையைத் தேர்ந்தெடுக்கவும்.'
          : 'Please select a farm in My Farm before running suitability prediction.'
      );
      return;
    }
    if (!season) {
      setErrorMsg(
        isTamil
          ? 'தயவுசெய்து சாகுபடிப் பருவத்தைத் தேர்ந்தெடுக்கவும்.'
          : 'Please select your intended cultivation season.'
      );
      return;
    }
    if (areaExceedsAvailable) {
      setErrorMsg(
        isTamil
          ? 'முன்மொழியப்பட்ட பரப்பளவு கிடைக்கும் நிலத்தை விட அதிகமாக உள்ளது.'
          : 'Proposed area exceeds available unallocated farm land.'
      );
      return;
    }

    const parsedPh = soilPhText.trim() ? Number(soilPhText.trim()) : null;
    const sowingMonth = parseMonthFromIso(sowingDate);

    const prevCrop = ctx?.previousCrop || null;
    const input: SuitabilityAssessmentInput = {
      farmId: activeFarm.farmId,
      farmName: activeFarm.name,
      district:
        activeFarm.administrativeLocation?.districtName || activeFarm.district || '',
      soilType: soilType.trim(),
      soilPh: parsedPh !== null && Number.isFinite(parsedPh) ? parsedPh : null,
      organicCarbon: ctx?.soilTest?.oc ?? null,
      drainageCondition: drainage.trim(),
      nValue: nutrients.nValue,
      pValue: nutrients.pValue,
      kValue: nutrients.kValue,
      npkUnit: nutrients.npkUnit,
      nRating: nutrients.nRating,
      pRating: nutrients.pRating,
      kRating: nutrients.kRating,
      season,
      sowingDate,
      sowingMonth,
      irrigated,
      waterSource: waterSource.trim(),
      irrigationMethod: irrigationMethod.trim(),
      waterAvailability,
      proposedArea: proposedArea.trim(),
      areaUnit,
      availableAcres: ctx?.availableAcres ?? null,
      totalAcres: ctx?.totalAcres ?? null,
      previousCropName: prevCrop?.cropName || null,
      previousCropId: prevCrop?.cropName?.toLowerCase() || null,
      previousCropPeriod: prevCrop?.plantingDate
        ? `${prevCrop.plantingDate}${
            prevCrop.actualHarvestDate ? ` - ${prevCrop.actualHarvestDate}` : ''
          }`
        : null,
      previousCropStatus: prevCrop?.status || null,
      farmingMethod,
    };

    setSubmitting(true);
    try {
      const result = await runCropSuitabilityAssessment({
        token: session?.token || null,
        userId: session?.user?.id || '',
        input,
        weatherContext: weather
          ? {
              tempC: weather.current?.tempC ?? null,
              fetchedAt: weather.fetchedAt || null,
            }
          : null,
      });
      router.push({
        pathname: '/tools/crop-suitability-result' as never,
        params: { payload: JSON.stringify(result) },
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : isTamil
            ? 'பயிர் பொருத்தத்தைக் கணக்கிட முடியவில்லை.'
            : 'Failed to run crop suitability prediction.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/tools/crop-suitability' as never);
    }
  };

  const fontBody = isTamil ? 'NotoSansTamil_500Medium' : 'Manrope_500Medium';
  const fontSemi = isTamil ? 'NotoSansTamil_600SemiBold' : 'Manrope_600SemiBold';
  const fontHeading = isTamil ? 'NotoSansTamil_700Bold' : 'Sora_700Bold';

  const notRecorded = isTamil ? 'பதிவு இல்லை' : 'Not recorded';

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <View style={styles.bgLayer} pointerEvents="none">
        <Image source={FARM_BG_IMG} style={styles.bgFarmImage} contentFit="cover" />
        <View style={styles.bgFadeOverlay}>
          <Svg width="100%" height="100%" viewBox="0 0 400 800" preserveAspectRatio="none">
            <Defs>
              <LinearGradient id="csAssessFade" x1="0%" y1="0%" x2="0%" y2="100%">
                <Stop offset="0%" stopColor="#F8FAF8" stopOpacity="1" />
                <Stop offset="66%" stopColor="#F8FAF8" stopOpacity="0.96" />
                <Stop offset="88%" stopColor="#F8FAF8" stopOpacity="0.68" />
                <Stop offset="100%" stopColor="#F8FAF8" stopOpacity="0.22" />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="400" height="800" fill="url(#csAssessFade)" />
          </Svg>
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.container}>
          {/* Header */}
          <View style={styles.headerRow}>
            <Pressable
              onPress={handleBack}
              style={styles.backBtn}
              accessibilityRole="button"
              accessibilityLabel={isTamil ? 'பின் செல்ல' : 'Go back'}
            >
              <BackArrowIcon color={UI.deepForest} />
            </Pressable>
            <View style={styles.headerTextWrap}>
              <Text style={[styles.headerTitle, { fontFamily: fontHeading }]}>
                {isTamil ? 'பயிர் பொருத்த மதிப்பீடு' : 'Crop Suitability Assessment'}
              </Text>
              <Text style={[styles.headerSub, { fontFamily: fontBody }]}>
                {isTamil
                  ? 'வயல் நிலைமைகளை உறுதிப்படுத்தவும்'
                  : 'Confirm or update your field conditions'}
              </Text>
            </View>
          </View>

          {/* 3-Step Progress Indicator */}
          <View style={styles.stepperCard}>
            <View style={styles.stepItem}>
              <View style={[styles.stepCircle, styles.stepDone]}>
                <Text style={[styles.stepNumWhite, { fontFamily: fontSemi }]}>1</Text>
              </View>
              <Text style={[styles.stepLabel, { fontFamily: fontSemi }]}>
                {isTamil ? 'பண்ணை' : 'Farm Details'}
              </Text>
            </View>
            <View style={[styles.stepLine, styles.stepLineActive]} />
            <View style={styles.stepItem}>
              <View style={[styles.stepCircle, styles.stepActive]}>
                <Text style={[styles.stepNumWhite, { fontFamily: fontSemi }]}>2</Text>
              </View>
              <Text
                style={[styles.stepLabel, styles.stepLabelActive, { fontFamily: fontSemi }]}
              >
                {isTamil ? 'அளவுருக்கள்' : 'Parameters'}
              </Text>
            </View>
            <View style={styles.stepLine} />
            <View style={styles.stepItem}>
              <View style={styles.stepCircle}>
                <Text style={[styles.stepNumMuted, { fontFamily: fontSemi }]}>3</Text>
              </View>
              <Text style={[styles.stepLabel, { fontFamily: fontBody }]}>
                {isTamil ? 'பரிந்துரைகள்' : 'Recommended'}
              </Text>
            </View>
          </View>

          <Text style={[styles.sectionLead, { fontFamily: fontHeading }]}>
            {isTamil ? 'மதிப்பீட்டு அளவுருக்கள்' : 'Assessment Parameters'}
          </Text>

          {loadingCtx ? (
            <View style={styles.loadingRow}>
              <ActivityIndicator color={UI.primary} />
              <Text style={[styles.loadingText, { fontFamily: fontBody }]}>
                {isTamil ? 'பண்ணை விவரங்கள் ஏற்றப்படுகின்றன...' : 'Loading farm & soil context...'}
              </Text>
            </View>
          ) : null}

          {/* Card 1: Soil Information */}
          <View style={styles.card}>
            <Pressable style={styles.cardHeaderRow} onPress={() => toggleCard('soil')}>
              <View style={styles.cardMain}>
                <Text style={[styles.cardTitle, { fontFamily: fontHeading }]}>
                  {isTamil ? 'மண் தகவல்' : 'Soil Information'}
                </Text>
                <Text style={[styles.cardSummary, { fontFamily: fontBody }]}>
                  {`${soilType || notRecorded} • pH ${soilPhText || notRecorded} • OC ${
                    ctx?.soilTest?.oc !== undefined && ctx?.soilTest?.oc !== null
                      ? `${ctx.soilTest.oc}%`
                      : notRecorded
                  }`}
                </Text>
                <Text style={[styles.cardMeta, { fontFamily: fontBody }]}>
                  {`${isTamil ? 'வடிகால்' : 'Drainage'}: ${drainage || notRecorded}`}
                </Text>
              </View>
              <Image source={SOIL_IMG} style={styles.cardThumb} contentFit="cover" />
              <ChevronIcon color={UI.textSecondary} rotated={expanded.soil} />
            </Pressable>

            {expanded.soil ? (
              <View style={styles.expandedBody}>
                <Text style={[styles.inputLabel, { fontFamily: fontSemi }]}>
                  {isTamil ? 'மண் வகை' : 'Soil Type'}
                </Text>
                <TextInput
                  style={[styles.input, { fontFamily: fontBody }]}
                  value={soilType}
                  onChangeText={setSoilType}
                  placeholder={isTamil ? 'எ.கா. செம்மண் / Red Loam' : 'e.g. Red Loam'}
                  placeholderTextColor="#8B968A"
                />
                <Text style={[styles.inputLabel, { fontFamily: fontSemi }]}>
                  {isTamil ? 'மண் pH (விருப்பம்)' : 'Soil pH (optional)'}
                </Text>
                <TextInput
                  style={[styles.input, { fontFamily: fontBody }]}
                  value={soilPhText}
                  onChangeText={setSoilPhText}
                  keyboardType="decimal-pad"
                  placeholder="e.g. 6.5"
                  placeholderTextColor="#8B968A"
                />
                <Pressable
                  style={styles.inlineLinkBtn}
                  onPress={() => router.push('/tools/soil-health' as never)}
                >
                  <Text style={[styles.inlineLinkText, { fontFamily: fontSemi }]}>
                    {isTamil ? 'மண் ஆரோக்கியப் பதிவைத் திறக்க →' : 'Open Soil Health Records →'}
                  </Text>
                </Pressable>
              </View>
            ) : null}
          </View>

          {/* Card 2: Nutrient Status */}
          <View style={styles.card}>
            <Text style={[styles.cardTitle, { fontFamily: fontHeading }]}>
              {isTamil
                ? `ஊட்டச்சத்து நிலை (${nutrients.npkUnit})`
                : `Nutrient Status (${nutrients.npkUnit})`}
            </Text>
            <View style={styles.npkRow}>
              {[
                { key: 'N', val: nutrients.nValue, rating: nutrients.nRating, bg: '#FDEAEA' },
                { key: 'P', val: nutrients.pValue, rating: nutrients.pRating, bg: '#FFF3DA' },
                { key: 'K', val: nutrients.kValue, rating: nutrients.kRating, bg: '#EDF6E5' },
              ].map((item) => (
                <View key={item.key} style={[styles.npkBox, { backgroundColor: item.bg }]}>
                  <Text style={[styles.npkKey, { fontFamily: fontHeading }]}>{item.key}</Text>
                  <Text style={[styles.npkVal, { fontFamily: fontHeading }]}>
                    {item.val !== null ? String(item.val) : notRecorded}
                  </Text>
                  {item.rating ? (
                    <Text style={[styles.npkRating, { fontFamily: fontSemi }]}>
                      ({item.rating})
                    </Text>
                  ) : null}
                </View>
              ))}
            </View>
          </View>

          {/* Card 3: Cultivation Season */}
          <View style={styles.card}>
            <Pressable style={styles.cardHeaderRow} onPress={() => toggleCard('season')}>
              <View style={styles.cardMain}>
                <Text style={[styles.cardTitle, { fontFamily: fontHeading }]}>
                  {isTamil ? 'சாகுபடிப் பருவம்' : 'Cultivation Season'}
                </Text>
                <Text style={[styles.cardSummary, { fontFamily: fontBody }]}>
                  {season
                    ? `${season.toUpperCase()} • ${sowingDate}`
                    : isTamil
                      ? 'பருவத்தைத் தேர்ந்தெடுக்கவும்'
                      : 'Select intended cultivation season'}
                </Text>
              </View>
              <ChevronIcon color={UI.textSecondary} rotated={expanded.season !== false} />
            </Pressable>

            <View style={styles.expandedBody}>
              <View style={styles.chipWrap}>
                {(
                  [
                    { id: 'kharif', en: 'Kharif', ta: 'காரீப்' },
                    { id: 'rabi', en: 'Rabi', ta: 'ரபி' },
                    { id: 'summer', en: 'Summer', ta: 'கோடை' },
                    { id: 'perennial', en: 'Perennial', ta: 'ஆண்டுப் பயிர்' },
                  ] as const
                ).map((opt) => {
                  const active = season === opt.id;
                  return (
                    <Pressable
                      key={opt.id}
                      style={[styles.choiceChip, active && styles.choiceChipActive]}
                      onPress={() => setSeason(opt.id)}
                    >
                      <Text
                        style={[
                          styles.choiceChipText,
                          { fontFamily: fontSemi },
                          active && styles.choiceChipTextActive,
                        ]}
                      >
                        {isTamil ? opt.ta : opt.en}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={[styles.inputLabel, { fontFamily: fontSemi }]}>
                {isTamil ? 'விதைப்பு தேதி (YYYY-MM-DD)' : 'Intended Sowing Date (YYYY-MM-DD)'}
              </Text>
              <TextInput
                style={[styles.input, { fontFamily: fontBody }]}
                value={sowingDate}
                onChangeText={setSowingDate}
                placeholder="YYYY-MM-DD"
                placeholderTextColor="#8B968A"
              />
            </View>
          </View>

          {/* Card 4: Irrigation Availability */}
          <View style={styles.card}>
            <Pressable style={styles.cardHeaderRow} onPress={() => toggleCard('irrigation')}>
              <View style={styles.cardMain}>
                <Text style={[styles.cardTitle, { fontFamily: fontHeading }]}>
                  {isTamil ? 'நீர்ப்பாசன வசதி' : 'Irrigation Availability'}
                </Text>
                <Text style={[styles.cardSummary, { fontFamily: fontBody }]}>
                  {`${
                    irrigated
                      ? isTamil
                        ? 'நீர்ப்பாசனம் உள்ளது'
                        : 'Irrigated'
                      : isTamil
                        ? 'மானாவாரி'
                        : 'Rainfed'
                  } • ${irrigationMethod || notRecorded} • ${waterAvailability}`}
                </Text>
              </View>
              <Image source={IRRIGATION_IMG} style={styles.cardThumb} contentFit="cover" />
              <ChevronIcon color={UI.textSecondary} rotated={expanded.irrigation} />
            </Pressable>

            {expanded.irrigation ? (
              <View style={styles.expandedBody}>
                <View style={styles.chipWrap}>
                  <Pressable
                    style={[styles.choiceChip, irrigated && styles.choiceChipActive]}
                    onPress={() => setIrrigated(true)}
                  >
                    <Text
                      style={[
                        styles.choiceChipText,
                        { fontFamily: fontSemi },
                        irrigated && styles.choiceChipTextActive,
                      ]}
                    >
                      {isTamil ? 'நீர்ப்பாசனம்' : 'Irrigated'}
                    </Text>
                  </Pressable>
                  <Pressable
                    style={[styles.choiceChip, !irrigated && styles.choiceChipActive]}
                    onPress={() => {
                      setIrrigated(false);
                      setWaterAvailability('LOW');
                    }}
                  >
                    <Text
                      style={[
                        styles.choiceChipText,
                        { fontFamily: fontSemi },
                        !irrigated && styles.choiceChipTextActive,
                      ]}
                    >
                      {isTamil ? 'மானாவாரி' : 'Rainfed'}
                    </Text>
                  </Pressable>
                </View>

                <Text style={[styles.inputLabel, { fontFamily: fontSemi }]}>
                  {isTamil ? 'நீர் கிடைக்கும் நிலை' : 'Water Availability'}
                </Text>
                <View style={styles.chipWrap}>
                  {(['LOW', 'MEDIUM', 'HIGH'] as const).map((lvl) => {
                    const active = waterAvailability === lvl;
                    return (
                      <Pressable
                        key={lvl}
                        style={[styles.choiceChip, active && styles.choiceChipActive]}
                        onPress={() => setWaterAvailability(lvl)}
                      >
                        <Text
                          style={[
                            styles.choiceChipText,
                            { fontFamily: fontSemi },
                            active && styles.choiceChipTextActive,
                          ]}
                        >
                          {lvl}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <Text style={[styles.inputLabel, { fontFamily: fontSemi }]}>
                  {isTamil ? 'நீர் ஆதாரம்' : 'Water Source'}
                </Text>
                <TextInput
                  style={[styles.input, { fontFamily: fontBody }]}
                  value={waterSource}
                  onChangeText={setWaterSource}
                  placeholder={isTamil ? 'எ.கா. ஆழ்துளை கிணறு' : 'e.g. Borewell / Canal'}
                  placeholderTextColor="#8B968A"
                />
              </View>
            ) : null}
          </View>

          {/* Card 5: Land Available for New Crop */}
          <View style={styles.card}>
            <Text style={[styles.cardTitle, { fontFamily: fontHeading }]}>
              {isTamil ? 'புதிய பயிருக்கான நிலம்' : 'Land Available for New Crop'}
            </Text>
            <Text style={[styles.cardMeta, { fontFamily: fontBody }]}>
              {ctx?.availableAcres !== null && ctx?.availableAcres !== undefined
                ? isTamil
                  ? `கிடைக்கும் நிலம்: ${ctx.availableAcres.toFixed(2)} ஏக்கர் (மொத்தம்: ${
                      ctx.totalAcres?.toFixed(2) ?? '—'
                    } ஏக்கர்)`
                  : `Available unallocated: ${ctx.availableAcres.toFixed(2)} Acres (Total: ${
                      ctx.totalAcres?.toFixed(2) ?? '—'
                    } Acres)`
                : notRecorded}
            </Text>

            <View style={styles.areaRow}>
              <TextInput
                style={[styles.input, styles.areaInput, { fontFamily: fontBody }]}
                value={proposedArea}
                onChangeText={setProposedArea}
                keyboardType="decimal-pad"
                placeholder={isTamil ? 'பரப்பளவு' : 'Proposed area'}
                placeholderTextColor="#8B968A"
              />
              <View style={styles.unitGroup}>
                {(['acre', 'hectare', 'cent'] as const).map((u) => {
                  const active = areaUnit === u;
                  return (
                    <Pressable
                      key={u}
                      style={[styles.unitBtn, active && styles.unitBtnActive]}
                      onPress={() => setAreaUnit(u)}
                    >
                      <Text
                        style={[
                          styles.unitBtnText,
                          { fontFamily: fontSemi },
                          active && styles.unitBtnTextActive,
                        ]}
                      >
                        {u === 'acre'
                          ? isTamil
                            ? 'ஏக்கர்'
                            : 'Acre'
                          : u === 'hectare'
                            ? isTamil
                              ? 'ஹெக்'
                              : 'Ha'
                            : isTamil
                              ? 'சென்ட்'
                              : 'Cent'}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
            {areaExceedsAvailable ? (
              <Text style={[styles.warnText, { fontFamily: fontSemi }]}>
                {isTamil
                  ? 'கிடைக்கும் நிலத்தை விட அதிக பரப்பளவு உள்ளிடப்பட்டுள்ளது.'
                  : 'Proposed area exceeds available unallocated land.'}
              </Text>
            ) : null}
          </View>

          {/* Card 6: Previous Crop */}
          <View style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <View style={styles.cardMain}>
                <Text style={[styles.cardTitle, { fontFamily: fontHeading }]}>
                  {isTamil ? 'முந்தைய பயிர்' : 'Previous Crop'}
                </Text>
                {ctx?.previousCrop ? (
                  <>
                    <Text style={[styles.cardSummary, { fontFamily: fontBody }]}>
                      {ctx.previousCrop.cropName}
                    </Text>
                    <Text style={[styles.cardMeta, { fontFamily: fontBody }]}>
                      {`${ctx.previousCrop.plantingDate || ''} • ${ctx.previousCrop.status}`}
                    </Text>
                  </>
                ) : (
                  <Text style={[styles.cardSummary, { fontFamily: fontBody }]}>
                    {isTamil ? 'முந்தைய பயிர் பதிவு இல்லை' : 'No previous crop recorded'}
                  </Text>
                )}
              </View>
              {ctx?.previousCrop ? (
                <Image
                  source={getCropImageSource(ctx.previousCrop.cropName.toLowerCase())}
                  style={styles.cardThumb}
                  contentFit="cover"
                />
              ) : null}
            </View>
          </View>

          {/* Card 7: Farming Method */}
          <View style={styles.card}>
            <Text style={[styles.cardTitle, { fontFamily: fontHeading }]}>
              {isTamil ? 'சாகுபடி முறை' : 'Farming Method'}
            </Text>
            <View style={styles.segmentWrap}>
              {(
                [
                  { id: 'organic', en: 'Organic', ta: 'இயற்கை' },
                  { id: 'chemical', en: 'Chemical', ta: 'ரசாயன' },
                  { id: 'integrated', en: 'Integrated', ta: 'ஒருங்கிணைந்த' },
                ] as const
              ).map((m) => {
                const active = farmingMethod === m.id;
                return (
                  <Pressable
                    key={m.id}
                    style={[styles.segmentBtn, active && styles.segmentBtnActive]}
                    onPress={() => setFarmingMethod(m.id)}
                  >
                    <Text
                      style={[
                        styles.segmentText,
                        { fontFamily: fontSemi },
                        active && styles.segmentTextActive,
                      ]}
                    >
                      {isTamil ? m.ta : m.en}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* Card 8: Weather Context */}
          <View style={styles.card}>
            <Pressable style={styles.cardHeaderRow} onPress={() => toggleCard('weather')}>
              <View style={styles.cardMain}>
                <Text style={[styles.cardTitle, { fontFamily: fontHeading }]}>
                  {isTamil ? 'தற்போதைய வானிலை சூழல்' : 'Weather Context'}
                </Text>
                <Text style={[styles.cardSummary, { fontFamily: fontBody }]}>
                  {weather
                    ? `${weather.current.tempC ?? '—'}°C • ${
                        isTamil ? 'ஈரப்பதம்' : 'Humidity'
                      } ${weather.current.humidity ?? '—'}% • ${
                        isTamil ? 'மழை' : 'Rain'
                      } ${weather.todayForecast.rainChancePct ?? '—'}%`
                    : notRecorded}
                </Text>
              </View>
              <ChevronIcon color={UI.textSecondary} rotated={expanded.weather} />
            </Pressable>
            {expanded.weather ? (
              <Text style={[styles.weatherDisclaimer, { fontFamily: fontBody }]}>
                {isTamil
                  ? 'குறிப்பு: தற்போதைய வானிலை நீண்டகால பருவகால காலநிலையிலிருந்து வேறுபட்டது.'
                  : 'Note: Current weather conditions do not replace seasonal climate requirements.'}
              </Text>
            ) : null}
          </View>

          {errorMsg ? (
            <View style={styles.errorBanner}>
              <Text style={[styles.errorText, { fontFamily: fontSemi }]}>{errorMsg}</Text>
            </View>
          ) : null}

          {/* Primary CTA */}
          <Pressable
            style={[styles.submitBtn, submitting && styles.submitBtnDisabled]}
            onPress={handleSubmit}
            disabled={submitting}
          >
            {submitting ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <>
                <Text style={[styles.submitText, { fontFamily: fontHeading }]}>
                  {isTamil ? 'ஏற்ற பயிர்களைக் கண்டறி' : 'Find Suitable Crops'}
                </Text>
                <ArrowRightIcon color="#FFFFFF" />
              </>
            )}
          </Pressable>
        </View>
      </ScrollView>

      <KrishiBottomNav activeTab="tools" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: UI.bg },
  bgLayer: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  bgFarmImage: { position: 'absolute', bottom: 0, left: 0, right: 0, height: '40%', opacity: 0.7 },
  bgFadeOverlay: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  scroll: { flex: 1 },
  scrollContent: { paddingBottom: 120, alignItems: 'center' },
  container: { width: '100%', maxWidth: 680, paddingHorizontal: 16, paddingTop: 10 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 14 },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: UI.card,
    borderWidth: 1,
    borderColor: UI.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTextWrap: { flex: 1 },
  headerTitle: { fontSize: 19.5, color: UI.deepForest },
  headerSub: { fontSize: 12.5, color: UI.textSecondary, marginTop: 2 },
  stepperCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: UI.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: UI.border,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 16,
  },
  stepItem: { alignItems: 'center', gap: 4 },
  stepCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#E6ECE6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepDone: { backgroundColor: UI.actionGreen },
  stepActive: { backgroundColor: UI.primary },
  stepNumWhite: { fontSize: 12, color: '#FFFFFF' },
  stepNumMuted: { fontSize: 12, color: UI.textSecondary },
  stepLabel: { fontSize: 11, color: UI.textSecondary },
  stepLabelActive: { color: UI.primary },
  stepLine: { flex: 1, height: 2, backgroundColor: '#E6ECE6', marginHorizontal: 6, marginBottom: 16 },
  stepLineActive: { backgroundColor: UI.actionGreen },
  sectionLead: { fontSize: 16, color: UI.textPrimary, marginBottom: 10 },
  loadingRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
  loadingText: { fontSize: 12.5, color: UI.textSecondary },
  card: {
    backgroundColor: UI.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: UI.border,
    padding: 13,
    marginBottom: 10,
    gap: 8,
  },
  cardHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  cardMain: { flex: 1, gap: 2 },
  cardTitle: { fontSize: 14.5, color: UI.textPrimary },
  cardSummary: { fontSize: 12.5, color: UI.textSecondary },
  cardMeta: { fontSize: 11.5, color: UI.textSecondary },
  cardThumb: { width: 58, height: 46, borderRadius: 10, backgroundColor: UI.softGreen },
  expandedBody: { marginTop: 4, gap: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: '#EFF3EF' },
  inputLabel: { fontSize: 12, color: UI.textPrimary },
  input: {
    backgroundColor: '#F6F9F6',
    borderWidth: 1,
    borderColor: UI.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13.5,
    color: UI.textPrimary,
  },
  inlineLinkBtn: { alignSelf: 'flex-start', paddingVertical: 4 },
  inlineLinkText: { fontSize: 12.5, color: UI.actionGreen },
  npkRow: { flexDirection: 'row', gap: 8 },
  npkBox: { flex: 1, borderRadius: 12, padding: 10, alignItems: 'center', gap: 2 },
  npkKey: { fontSize: 12.5, color: UI.textSecondary },
  npkVal: { fontSize: 14, color: UI.textPrimary, textAlign: 'center' },
  npkRating: { fontSize: 11, color: UI.textSecondary },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choiceChip: {
    backgroundColor: '#F3F6F3',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: UI.border,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  choiceChipActive: { backgroundColor: UI.primary, borderColor: UI.primary },
  choiceChipText: { fontSize: 12.5, color: UI.textPrimary },
  choiceChipTextActive: { color: '#FFFFFF' },
  areaRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  areaInput: { flex: 1 },
  unitGroup: { flexDirection: 'row', gap: 4 },
  unitBtn: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: UI.border,
    paddingHorizontal: 10,
    paddingVertical: 9,
    backgroundColor: '#F6F9F6',
  },
  unitBtnActive: { backgroundColor: UI.primary, borderColor: UI.primary },
  unitBtnText: { fontSize: 12, color: UI.textPrimary },
  unitBtnTextActive: { color: '#FFFFFF' },
  warnText: { fontSize: 12, color: '#B42318' },
  segmentWrap: {
    flexDirection: 'row',
    backgroundColor: '#EDF2ED',
    borderRadius: 12,
    padding: 4,
    gap: 4,
  },
  segmentBtn: { flex: 1, borderRadius: 9, paddingVertical: 9, alignItems: 'center' },
  segmentBtnActive: { backgroundColor: UI.primary },
  segmentText: { fontSize: 12.5, color: UI.textSecondary },
  segmentTextActive: { color: '#FFFFFF' },
  weatherDisclaimer: { fontSize: 12, color: UI.textSecondary, lineHeight: 17 },
  errorBanner: {
    backgroundColor: UI.softRed,
    borderRadius: 12,
    padding: 12,
    marginTop: 4,
    marginBottom: 8,
  },
  errorText: { fontSize: 12.5, color: '#991B1B' },
  submitBtn: {
    marginTop: 6,
    backgroundColor: UI.primary,
    borderRadius: 16,
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  submitBtnDisabled: { opacity: 0.7 },
  submitText: { fontSize: 15.5, color: '#FFFFFF' },
});
