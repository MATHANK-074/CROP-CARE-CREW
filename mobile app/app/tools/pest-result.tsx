import React, { useEffect, useMemo, useState } from 'react';
import {
  Linking,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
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
  TOOLS_COLORS,
  ToolDisclaimer,
  ToolEmptyState,
  ToolLoadingState,
  ToolPrimaryButton,
  ToolSecondaryButton,
  ToolSectionCard,
} from '../../components/tools/ToolsShared';
import { useAuth, useLanguage } from '../../hooks';
import { fetchPestRecordById } from '../../services/toolsPestService';
import type { PestIdentificationRecord } from '../../types/tools';

const FARM_BG_IMAGE = require('../../assets/images/pest/pest-farm-background.webp');

const UI_COLORS = {
  primary: '#194E32',
  deepGreen: '#064C2C',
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

type ResultTab = 'overview' | 'symptoms' | 'management';
type MgmtCardKey = 'organic' | 'chemical' | 'ipm';

const PART_LABELS_TA: Record<string, string> = {
  leaf: 'இலை',
  fruit: 'காய்',
  stem: 'தண்டு',
  shoot: 'தளிர்',
  root: 'வேர்',
  tuber: 'கிழங்கு',
  bulb: 'பூண்டு / கிழங்கு',
  rhizome: 'மஞ்சள் கிழங்கு',
  pseudostem: 'போலித்தண்டு',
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

function ShareIcon({ color }: { color: string }) {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
      <Circle cx={18} cy={5} r={3} stroke={color} strokeWidth={1.9} />
      <Circle cx={6} cy={12} r={3} stroke={color} strokeWidth={1.9} />
      <Circle cx={18} cy={19} r={3} stroke={color} strokeWidth={1.9} />
      <Path
        d="M8.59 13.51l6.83 3.98M15.41 6.51l-6.82 3.98"
        stroke={color}
        strokeWidth={1.9}
        strokeLinecap="round"
      />
    </Svg>
  );
}

function LeafBadgeIcon({ color, size = 18 }: { color: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M17 8C8 10 5.9 16.17 3.82 21.34L5.71 22l1-2.3A4.49 4.49 0 0 0 8 20C19 20 22 3 22 3c-1 2-8 2.25-13 3.25S2 11.5 2 13.5s1.75 3.75 1.75 3.75"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function FlaskIcon({ color, size = 18 }: { color: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M9 3h6M10 3v5.5L5.2 17.6A2 2 0 0 0 7 20.5h10a2 2 0 0 0 1.8-2.9L14 8.5V3"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function ShieldIcon({ color, size = 18 }: { color: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path d="M9 12l2 2 4-4" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

function ShieldAlertIcon({ color }: { color: string }) {
  return (
    <Svg width={17} height={17} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path d="M12 8v4M12 16h.01" stroke={color} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

function SproutIcon({ color }: { color: string }) {
  return (
    <Svg width={17} height={17} viewBox="0 0 24 24" fill="none">
      <Path
        d="M7 20h10M12 20v-9M12 11c0-4 3-7 7-7 0 4-3 7-7 7zM12 13c0-3.5-2.5-6-6-6 0 3.5 2.5 6 6 6z"
        stroke={color}
        strokeWidth={1.9}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function CheckCircleIcon({ color }: { color: string }) {
  return (
    <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
      <Circle cx={12} cy={12} r={9} stroke={color} strokeWidth={1.9} />
      <Path d="M8.5 12.5l2.3 2.3 4.7-4.8" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export default function PestResultScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isNarrow = width < 380;

  const params = useLocalSearchParams<{
    pestRecordId?: string;
    imageUri?: string;
    payload?: string;
  }>();
  const { session } = useAuth();
  const { language } = useLanguage();
  const isTamil = language === 'ta';

  const [record, setRecord] = useState<PestIdentificationRecord | null>(() => {
    if (!params.payload) return null;
    try {
      return JSON.parse(params.payload) as PestIdentificationRecord;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(!record);
  const [activeTab, setActiveTab] = useState<ResultTab>('overview');
  const [selectedMgmt, setSelectedMgmt] = useState<MgmtCardKey | null>('organic');
  const [showSources, setShowSources] = useState(false);

  useEffect(() => {
    if (params.payload) {
      try {
        const parsed = JSON.parse(params.payload) as PestIdentificationRecord;
        setRecord(parsed);
        setLoading(false);
        return;
      } catch {
        // Fallback to API/cache lookup
      }
    }

    let mounted = true;
    const loadFromBackend = async () => {
      if (!params.pestRecordId || !session?.user?.id || !session?.token) {
        if (mounted) setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const match = await fetchPestRecordById({
          token: session.token,
          userId: session.user.id,
          pestRecordId: params.pestRecordId,
        });
        if (mounted) setRecord(match);
      } finally {
        if (mounted) setLoading(false);
      }
    };

    void loadFromBackend();
    return () => {
      mounted = false;
    };
  }, [params.payload, params.pestRecordId, session?.token, session?.user?.id]);

  const previewUri = params.imageUri || record?.imageUrl || null;
  const isInconclusive =
    record?.status === 'inconclusive' || record?.status === 'invalid_image';
  const isBeneficial = record?.status === 'beneficial_insect';
  const isNonPest = record?.status === 'non_pest';
  const isAbsentRegionally = record?.regionalStatus === 'INDIA_REPORTED_ABSENT';
  const isReferenceOnlyMatch = Boolean(
    record?.canonicalPestId && record?.referenceOnly && !isAbsentRegionally && !isBeneficial
  );
  const isUnverifiedSuggestion = Boolean(
    record &&
      !isInconclusive &&
      !isBeneficial &&
      !isNonPest &&
      !record.canonicalPestId
  );

  const statusMeta = useMemo(() => {
    if (!record) {
      return { label: '', bg: '#FEF3C7', text: '#92400E', border: '#FDE68A' };
    }
    if (record.status === 'beneficial_insect') {
      return {
        label: isTamil ? 'நன்மை செய்யும் உயிரினம்' : 'Possible Beneficial Organism',
        bg: '#DCFCE7',
        text: '#166534',
        border: '#86EFAC',
      };
    }
    if (record.status === 'non_pest') {
      return {
        label: isTamil ? 'பூச்சி அல்லாதது' : 'Non-Pest Observation',
        bg: UI_COLORS.softGreen,
        text: UI_COLORS.primary,
        border: '#C5DFB6',
      };
    }
    if (isAbsentRegionally) {
      return {
        label: isTamil ? 'இந்தியாவில் பதிவு இல்லை (குறிப்பு)' : 'International — Absent in India',
        bg: '#FEF3C7',
        text: '#92400E',
        border: '#FDE68A',
      };
    }
    if (isReferenceOnlyMatch) {
      return {
        label:
          record.regionalStatus === 'INTERNATIONAL_REFERENCE_LOCAL_STATUS_UNKNOWN'
            ? isTamil
              ? 'வெளிநாட்டு குறிப்பு பதிவு'
              : 'International Reference Only'
            : isTamil
              ? 'குறிப்பு பதிவு (ஆய்வு தேவை)'
              : 'Reference Only — Review Needed',
        bg: '#FEF3C7',
        text: '#92400E',
        border: '#FDE68A',
      };
    }
    if (!record.canonicalPestId) {
      return {
        label: isTamil ? 'சரிபார்க்கப்படாத AI பரிந்துரை' : 'Possible Pest — Unverified',
        bg: '#FEF3C7',
        text: '#92400E',
        border: '#FDE68A',
      };
    }
    return {
      label: isTamil ? 'சாத்தியமான பூச்சி (ஆய்வு)' : 'Possible Pest (Screening)',
      bg: '#FEF3C7',
      text: '#92400E',
      border: '#FDE68A',
    };
  }, [isAbsentRegionally, isReferenceOnlyMatch, isTamil, record]);

  const pestDisplayName = record
    ? (isTamil ? record.pestName?.ta : record.pestName?.en) ||
      record.pestName?.en ||
      (isTamil ? 'பூச்சி ஆய்வு' : 'Pest Assessment')
    : '';

  const visibleCharacteristics = record
    ? (isTamil ? record.visibleCharacteristics?.ta : record.visibleCharacteristics?.en) || []
    : [];

  const observedDamage = record
    ? (isTamil ? record.observedCropDamage?.ta : record.observedCropDamage?.en) || []
    : [];

  const kbSymptomList = record
    ? (isTamil ? record.kbSymptoms?.ta : record.kbSymptoms?.en) || []
    : [];

  const effectiveOverview = record
    ? (isTamil
        ? record.overview?.ta || record.updatedV2Reference?.overview?.ta
        : record.overview?.en || record.updatedV2Reference?.overview?.en) || ''
    : '';

  const effectiveImpact = record
    ? (isTamil
        ? record.possibleImpact?.ta || record.updatedV2Reference?.possibleImpact?.ta
        : record.possibleImpact?.en || record.updatedV2Reference?.possibleImpact?.en) || ''
    : '';

  const effectiveRegionalNotice = record
    ? (isTamil
        ? record.regionalNotice?.ta || record.updatedV2Reference?.regionalNotice?.ta
        : record.regionalNotice?.en || record.updatedV2Reference?.regionalNotice?.en) || ''
    : '';

  const nextSteps = record
    ? (isTamil ? record.recommendedNextSteps?.ta : record.recommendedNextSteps?.en) || []
    : [];

  const ipmList = record?.ipmGuidance
    ? (isTamil ? record.ipmGuidance.guidanceTa : record.ipmGuidance.guidanceEn) || []
    : [];

  const mgmt = record?.managementGuidance;
  const organicItems = mgmt?.organic
    ? (isTamil ? mgmt.organic.itemsTa : mgmt.organic.itemsEn) || []
    : [];
  const ipmItems = mgmt?.ipm
    ? (isTamil ? mgmt.ipm.itemsTa : mgmt.ipm.itemsEn) || []
    : ipmList;
  const chemicalMessage = mgmt?.chemical
    ? isTamil
      ? mgmt.chemical.messageTa
      : mgmt.chemical.messageEn
    : isTamil
      ? 'சரிபார்க்கப்பட்ட ரசாயன பூச்சிக்கொல்லி வழிகாட்டுதல் தற்போது இல்லை. பூச்சிக்கொல்லி பயன்படுத்துவதற்கு முன் வேளாண் அலுவலரை அணுகவும்.'
      : 'Verified chemical treatment guidance is currently unavailable. Consult an agricultural officer before applying pesticides.';
  const sourceRefs = record?.sourceReferences || [];

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/tools/pest-identification' as never);
    }
  };

  const handleShare = async () => {
    if (!record) return;
    try {
      await Share.share({
        message: `${pestDisplayName}${record.scientificName ? ` (${record.scientificName})` : ''}${
          record.cropName ? ` — ${record.cropName}` : ''
        }\n${statusMeta.label}`,
      });
    } catch {
      // Ignore cancelled share
    }
  };

  const handleStartRecovery = () => {
    if (!record) return;
    const verificationStatus =
      isInconclusive || isUnverifiedSuggestion || isAbsentRegionally || isReferenceOnlyMatch
        ? 'unverified_monitoring'
        : record.assessmentMethod === 'symptom_based'
          ? 'symptom_assisted_suspected'
          : 'ai_screened_suspected';
    router.push({
      pathname: '/tools/recovery-create',
      params: {
        diagnosisId: record.pestRecordId,
        cropId: record.cropId || '',
        cropName: record.cropName || '',
        conditionId: record.canonicalPestId || '',
        conditionName: pestDisplayName,
        sourceType:
          record.assessmentMethod === 'symptom_based' ? 'symptom_assessment' : 'manual',
        conditionVerificationStatus: verificationStatus,
        problemCategory: 'pest_attack',
        symptoms: observedDamage.join('; '),
        firstObservedAt: record.createdAt ? record.createdAt.slice(0, 10) : '',
        notes: ipmItems.join('\n'),
        imageUrl: previewUri || '',
      },
    } as never);
  };

  const handleOpenFertilizer = () => {
    if (!record) return;
    router.push({
      pathname: '/tools/fertilizer-recommendation',
      params: {
        farmId: record.farmId || '',
        cultivationId: record.cultivationId || '',
        cropId: record.cropId || '',
        cropName: record.cropName || '',
      },
    } as never);
  };

  const handleViewHistory = () => {
    router.replace({
      pathname: '/tools/pest-identification',
      params: { openHistory: '1' },
    } as never);
  };

  const localizedPart = record?.affectedPlantPart
    ? isTamil
      ? PART_LABELS_TA[record.affectedPlantPart.toLowerCase()] || record.affectedPlantPart
      : record.affectedPlantPart
    : null;

  const fontBody = isTamil ? 'NotoSansTamil_500Medium' : 'Manrope_500Medium';
  const fontSemi = isTamil ? 'NotoSansTamil_600SemiBold' : 'Manrope_600SemiBold';
  const fontHeading = isTamil ? 'NotoSansTamil_700Bold' : 'Sora_700Bold';

  const renderMgmtDetailCard = (key: MgmtCardKey) => {
    if (key === 'organic') {
      return (
        <View style={[styles.mgmtDetailBox, { backgroundColor: UI_COLORS.organicBg }]}>
          <Text style={[styles.mgmtDetailTitle, { color: UI_COLORS.primary, fontFamily: fontHeading }]}>
            {isTamil ? 'இயற்கை & உயிரியல் மேலாண்மை' : 'Organic Management'}
          </Text>
          {isBeneficial ? (
            <Text style={[styles.mgmtDetailBody, { fontFamily: fontBody }]}>
              {isTamil
                ? 'நன்மை செய்யும் பூச்சிகளை பாதுகாக்கவும். இவையே தீங்கு விளைவிக்கும் பூச்சிகளை இயற்கையாக கட்டுப்படுத்தும்.'
                : 'Conserve beneficial insects and pollinators; they naturally suppress harmful crop pests.'}
            </Text>
          ) : organicItems.length > 0 ? (
            organicItems.map((item, idx) => (
              <Text key={idx} style={[styles.mgmtDetailBody, { fontFamily: fontBody }]}>
                • {item}
              </Text>
            ))
          ) : (
            <Text style={[styles.mgmtDetailBody, { fontFamily: fontBody }]}>
              {isTamil
                ? 'இந்த பதிவிற்கு சரிபார்க்கப்பட்ட இயற்கை மேலாண்மை வழிகாட்டல் இல்லை. வேளாண் அலுவலரை அணுகவும்.'
                : 'Verified pest-specific organic management guidance is unavailable for this identification.'}
            </Text>
          )}
        </View>
      );
    }
    if (key === 'chemical') {
      return (
        <View style={[styles.mgmtDetailBox, { backgroundColor: UI_COLORS.chemicalBg }]}>
          <Text style={[styles.mgmtDetailTitle, { color: '#1E40AF', fontFamily: fontHeading }]}>
            {isTamil ? 'ரசாயன கட்டுப்பாடு' : 'Chemical Management'}
          </Text>
          <Text style={[styles.mgmtDetailBody, { fontFamily: fontBody }]}>{chemicalMessage}</Text>
          {!isBeneficial && mgmt?.chemical?.safetyNoteEn ? (
            <Text style={[styles.mgmtNoteSub, { fontFamily: fontBody }]}>
              {isTamil ? mgmt.chemical.safetyNoteTa : mgmt.chemical.safetyNoteEn}
            </Text>
          ) : null}
        </View>
      );
    }
    return (
      <View style={[styles.mgmtDetailBox, { backgroundColor: UI_COLORS.ipmBg }]}>
        <Text style={[styles.mgmtDetailTitle, { color: '#7C4A03', fontFamily: fontHeading }]}>
          {isTamil ? 'ஒருங்கிணைந்த பூச்சி மேலாண்மை (IPM)' : 'Integrated Pest Management'}
        </Text>
        {ipmItems.length > 0 ? (
          ipmItems.map((item, idx) => (
            <Text key={idx} style={[styles.mgmtDetailBody, { fontFamily: fontBody }]}>
              • {item}
            </Text>
          ))
        ) : (
          <Text style={[styles.mgmtDetailBody, { fontFamily: fontBody }]}>
            {isTamil
              ? 'வயலைத் தொடர்ந்து ஆய்வு செய்து வேளாண் அலுவலரிடம் ஆலோசனை பெறவும்.'
              : 'Monitor the crop regularly and consult your local agricultural officer before control action.'}
          </Text>
        )}
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      {/* Subtle Farm Landscape Background with Smooth Top White Fade */}
      <View style={styles.bgLayer} pointerEvents="none">
        <Image source={FARM_BG_IMAGE} style={styles.bgFarmImage} contentFit="cover" />
        <View style={styles.bgFadeOverlay}>
          <Svg width="100%" height="100%" viewBox="0 0 400 800" preserveAspectRatio="none">
            <Defs>
              <LinearGradient id="pestResultFade" x1="0%" y1="0%" x2="0%" y2="100%">
                <Stop offset="0%" stopColor="#F7FAF6" stopOpacity="1" />
                <Stop offset="62%" stopColor="#F7FAF6" stopOpacity="0.96" />
                <Stop offset="84%" stopColor="#F7FAF6" stopOpacity="0.68" />
                <Stop offset="100%" stopColor="#F7FAF6" stopOpacity="0.22" />
              </LinearGradient>
            </Defs>
            <Rect x={0} y={0} width={400} height={800} fill="url(#pestResultFade)" />
          </Svg>
        </View>
      </View>

      {/* Compact Header */}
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
            {isTamil ? 'பூச்சி கண்டறிதல் முடிவு' : 'Pest Identification Result'}
          </Text>

          {record ? (
            <Pressable
              onPress={() => void handleShare()}
              style={styles.circleBtn}
              accessibilityLabel={isTamil ? 'பகிர்' : 'Share'}
            >
              <ShareIcon color={UI_COLORS.textPrimary} />
            </Pressable>
          ) : (
            <View style={{ width: 38 }} />
          )}
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.centeredContainer}>
          {loading ? (
            <ToolLoadingState
              message={isTamil ? 'முடிவு ஏற்றப்படுகிறது...' : 'Loading pest result...'}
            />
          ) : !record ? (
            <>
              <ToolEmptyState
                title={isTamil ? 'பூச்சி முடிவு கிடைக்கவில்லை' : 'Pest Result Not Found'}
                body={
                  isTamil
                    ? 'தயவுசெய்து மீண்டும் பூச்சி படத்தை ஆய்வு செய்யவும்.'
                    : 'Please scan a crop pest photo again to view results.'
                }
                isTamil={isTamil}
              />
              <ToolPrimaryButton
                label={isTamil ? 'பூச்சி கண்டறிதலுக்கு செல்' : 'Go to Pest Scan'}
                onPress={() => router.replace('/tools/pest-identification' as never)}
                isTamil={isTamil}
              />
            </>
          ) : isInconclusive ? (
            <>
              <View style={styles.inconclusiveCard}>
                <View style={styles.inconclusiveHeader}>
                  <View style={styles.inconclusiveIconWrap}>
                    <ShieldAlertIcon color="#92400E" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.inconclusiveTitle, { fontFamily: fontHeading }]}>
                      {isTamil
                        ? 'பூச்சியைத் தெளிவாக அடையாளம் காண முடியவில்லை'
                        : 'Unable to Identify the Pest Reliably'}
                    </Text>
                    <Text style={[styles.inconclusiveSub, { fontFamily: fontBody }]}>
                      {record.cropName || (isTamil ? 'படம் மேலும் தெளிவாக தேவை' : 'Clearer photo needed')}
                    </Text>
                  </View>
                </View>

                {previewUri ? (
                  <Image source={{ uri: previewUri }} style={styles.inconclusiveImage} contentFit="cover" />
                ) : null}

                <Text style={[styles.inconclusiveBody, { fontFamily: fontBody }]}>
                  {isTamil
                    ? 'படத்தில் பூச்சி அல்லது சேத அறிகுறி போதுமான தெளிவுடன் தெரியவில்லை. இயற்கை வெளிச்சத்தில் பூச்சியை அருகிலிருந்து தெளிவாக படம் எடுத்து மீண்டும் முயற்சிக்கவும்.'
                    : 'The photo does not show enough clear detail to identify a specific pest reliably. Try capturing a sharp close-up in natural daylight or use symptom assessment.'}
                </Text>

                {nextSteps.length > 0 ? (
                  <View style={styles.inconclusiveSteps}>
                    {nextSteps.map((step, i) => (
                      <Text key={i} style={[styles.bulletText, { fontFamily: fontBody }]}>
                        • {step}
                      </Text>
                    ))}
                  </View>
                ) : null}
              </View>

              <ToolPrimaryButton
                label={isTamil ? 'மற்றொரு படத்தை ஸ்கேன் செய்' : 'Retry Photo Scan'}
                onPress={() => router.replace('/tools/pest-identification' as never)}
                isTamil={isTamil}
              />
              <ToolSecondaryButton
                label={isTamil ? 'அறிகுறிகள் மூலம் கண்டறி' : 'Identify from Symptoms'}
                onPress={() =>
                  router.push({
                    pathname: '/tools/pest-symptoms',
                    params: {
                      cropId: record.cropId || 'tomato',
                      cropName: record.cropName || '',
                      farmId: record.farmId || '',
                      cultivationId: record.cultivationId || '',
                    },
                  } as never)
                }
                isTamil={isTamil}
              />
              {record.farmId ? (
                <ToolSecondaryButton
                  label={
                    isTamil
                      ? 'கண்காணிப்பு மட்டும் தொடங்கு'
                      : 'Start Observation-Only Monitoring'
                  }
                  onPress={handleStartRecovery}
                  isTamil={isTamil}
                />
              ) : null}
            </>
          ) : (
            <>
              {/* Pest Overview Card */}
              <View style={styles.overviewCard}>
                <View style={styles.overviewTopRow}>
                  {previewUri ? (
                    <Image
                      source={{ uri: previewUri }}
                      style={styles.overviewThumb}
                      contentFit="cover"
                    />
                  ) : (
                    <View style={[styles.overviewThumb, styles.noPhotoThumb]}>
                      <LeafBadgeIcon color={UI_COLORS.primary} size={32} />
                    </View>
                  )}

                  <View style={styles.overviewMetaCol}>
                    <View
                      style={[
                        styles.statusBadge,
                        { backgroundColor: statusMeta.bg, borderColor: statusMeta.border },
                      ]}
                    >
                      <Text
                        style={[
                          styles.statusBadgeText,
                          { color: statusMeta.text, fontFamily: fontSemi },
                        ]}
                      >
                        {statusMeta.label}
                      </Text>
                    </View>

                    <Text style={[styles.pestName, { fontFamily: fontHeading }]} numberOfLines={2}>
                      {pestDisplayName}
                    </Text>

                    {record.scientificName ? (
                      <Text style={styles.scientificName} numberOfLines={1}>
                        {record.scientificName}
                      </Text>
                    ) : null}

                    <Text style={[styles.uncertaintyLine, { fontFamily: fontBody }]}>
                      {isBeneficial
                        ? isTamil
                          ? 'நன்மை செய்யும் பூச்சிகளைப் பாதுகாக்கவும்'
                          : 'Protect beneficial insects — no spray'
                        : record.requiresExpertConfirmation !== false
                          ? isTamil
                            ? 'வேளாண் அலுவலர் உறுதிப்படுத்தல் பரிந்துரைக்கப்படுகிறது'
                            : 'Expert confirmation recommended'
                          : ''}
                    </Text>
                  </View>
                </View>

                <View style={styles.metaPillRow}>
                  {record.cropName ? (
                    <View style={styles.metaChip}>
                      <Text style={[styles.metaChipText, { fontFamily: fontSemi }]}>
                        {isTamil ? 'பயிர்: ' : 'Crop: '}
                        {record.cropName}
                      </Text>
                    </View>
                  ) : null}
                  {record.farmName ? (
                    <View style={styles.metaChip}>
                      <Text style={[styles.metaChipText, { fontFamily: fontSemi }]}>
                        {isTamil ? 'பண்ணை: ' : 'Farm: '}
                        {record.farmName}
                      </Text>
                    </View>
                  ) : null}
                  {localizedPart ? (
                    <View style={styles.metaChip}>
                      <Text style={[styles.metaChipText, { fontFamily: fontSemi }]}>
                        {isTamil ? 'பகுதி: ' : 'Affected Part: '}
                        {localizedPart}
                      </Text>
                    </View>
                  ) : null}
                </View>

                {isBeneficial ? (
                  <View style={styles.beneficialBanner}>
                    <LeafBadgeIcon color="#166534" />
                    <Text style={[styles.beneficialText, { fontFamily: fontSemi }]}>
                      {isTamil
                        ? 'இது பயிர்களுக்கு உதவும் நன்மை செய்யும் பூச்சி. பூச்சிக்கொல்லி தெளிக்க வேண்டாம்.'
                        : 'Beneficial insect or pollinator detected. Do not apply pesticides.'}
                    </Text>
                  </View>
                ) : null}

                {effectiveRegionalNotice && !isBeneficial ? (
                  <View style={styles.unverifiedBanner}>
                    <ShieldAlertIcon color="#92400E" />
                    <Text style={[styles.unverifiedText, { fontFamily: fontSemi }]}>
                      {effectiveRegionalNotice}
                    </Text>
                  </View>
                ) : isUnverifiedSuggestion ? (
                  <View style={styles.unverifiedBanner}>
                    <ShieldAlertIcon color="#92400E" />
                    <Text style={[styles.unverifiedText, { fontFamily: fontSemi }]}>
                      {isTamil
                        ? 'சரிபார்க்கப்பட்ட V2 பூச்சி பட்டியலுக்கு வெளியே உள்ள AI பரிந்துரை. வேளாண் அலுவலரிடம் உறுதிப்படுத்தவும்.'
                        : 'Outside the verified KrishiGuard V2 catalogue. Confirm with an agricultural officer.'}
                    </Text>
                  </View>
                ) : null}
              </View>

              {/* Rounded Segmented Tabs */}
              <View style={styles.tabRow}>
                {(
                  [
                    { id: 'overview', label: isTamil ? 'மேலோட்டம்' : 'Overview' },
                    { id: 'symptoms', label: isTamil ? 'அறிகுறிகள்' : 'Symptoms' },
                    { id: 'management', label: isTamil ? 'மேலாண்மை' : 'Management' },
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

              {/* Tab Content */}
              {activeTab === 'overview' ? (
                <View style={styles.infoCard}>
                  {/* About this Pest */}
                  <View style={styles.infoSection}>
                    <Text style={[styles.infoTitle, { fontFamily: fontHeading }]}>
                      {isTamil ? 'இந்த பூச்சி பற்றி' : 'About this Pest'}
                    </Text>
                    <Text style={[styles.infoBody, { fontFamily: fontBody }]}>
                      {effectiveOverview
                        ? effectiveOverview
                        : isUnverifiedSuggestion
                          ? isTamil
                            ? 'இது சரிபார்க்கப்படாத AI தகவல் மட்டுமே; அறிவுத் தளப் பதிவு இல்லை. கீழே உள்ள புகைப்பட அவதானிப்புகளைப் பார்த்து வேளாண் அலுவலரிடம் உறுதிப்படுத்தவும்.'
                            : 'Unverified AI suggestion (not source-backed in the knowledge base). Review the photo observations below and confirm with an agricultural officer.'
                          : isTamil
                            ? 'சரிபார்க்கப்பட்ட வேளாண் விரிவாக்க ஆதாரங்களின் அடிப்படையில் இந்தப் பதிவு வழங்கப்பட்டுள்ளது.'
                            : 'Grounded in verified agricultural extension records for the selected crop.'}
                    </Text>
                    {record.updatedV2Reference ? (
                      <Text style={[styles.mutedText, { fontFamily: fontBody }]}>
                        {isTamil
                          ? `குறிப்பு: இது V${record.updatedV2Reference.version} அறிவுத் தளத்திலிருந்து புதுப்பிக்கப்பட்ட தகவல்.`
                          : `Updated reference from Knowledge Base v${record.updatedV2Reference.version}.`}
                      </Text>
                    ) : null}
                  </View>

                  {/* Two-Column Soft Green Card: Affected Parts & Possible Impact */}
                  <View style={styles.twoColCard}>
                    <View style={styles.twoColHalf}>
                      <Text style={[styles.twoColHeading, { fontFamily: fontHeading }]}>
                        {isTamil ? 'பாதிக்கப்பட்ட பகுதி' : 'Affected Parts'}
                      </Text>
                      <Text style={[styles.twoColBody, { fontFamily: fontBody }]}>
                        {localizedPart ||
                          (isTamil ? 'இலை / தண்டு / காய்' : 'Leaves, shoots or fruit')}
                      </Text>
                    </View>
                    <View style={styles.twoColDivider} />
                    <View style={styles.twoColHalf}>
                      <Text style={[styles.twoColHeading, { fontFamily: fontHeading }]}>
                        {isTamil ? 'சாத்தியமான பாதிப்பு' : 'Possible Impact'}
                      </Text>
                      <Text style={[styles.twoColBody, { fontFamily: fontBody }]}>
                        {effectiveImpact ||
                          observedDamage[0] ||
                          (isTamil
                            ? 'பயிர் சேதம் ஏற்பட வாய்ப்புள்ளது'
                            : 'Potential crop feeding damage')}
                      </Text>
                    </View>
                  </View>

                  {/* Key Observations (AI-observed from photo) */}
                  <View style={styles.infoSection}>
                    <Text style={[styles.infoTitle, { fontFamily: fontHeading }]}>
                      {record.assessmentMethod === 'symptom_based'
                        ? isTamil
                          ? 'அறிகுறி அவதானிப்புகள்'
                          : 'Reported Observations'
                        : isTamil
                          ? 'படத்தில் காணப்பட்டவை (AI)'
                          : 'Key Observations (From Photo)'}
                    </Text>
                    {visibleCharacteristics.length > 0 ? (
                      visibleCharacteristics.map((item, idx) => (
                        <Text key={idx} style={[styles.bulletText, { fontFamily: fontBody }]}>
                          • {item}
                        </Text>
                      ))
                    ) : (
                      <Text style={[styles.mutedText, { fontFamily: fontBody }]}>
                        {isTamil
                          ? 'படத்திலிருந்து கூடுதல் புறத் தோற்ற விவரங்கள் பதிவு செய்யப்படவில்லை.'
                          : 'No additional photo-specific characteristics recorded.'}
                      </Text>
                    )}
                  </View>

                  {/* Next Steps */}
                  {nextSteps.length > 0 ? (
                    <View style={styles.nextStepsBox}>
                      <Text style={[styles.infoTitle, { fontFamily: fontHeading }]}>
                        {isTamil ? 'அடுத்த படிகள்' : 'Next Steps'}
                      </Text>
                      {nextSteps.map((step, idx) => (
                        <View key={idx} style={styles.checkRow}>
                          <CheckCircleIcon color={UI_COLORS.primary} />
                          <Text style={[styles.checkText, { fontFamily: fontBody }]}>
                            {step}
                          </Text>
                        </View>
                      ))}
                    </View>
                  ) : null}
                </View>
              ) : null}

              {activeTab === 'symptoms' ? (
                <View style={styles.infoCard}>
                  <View style={styles.infoSection}>
                    <Text style={[styles.infoTitle, { fontFamily: fontHeading }]}>
                      {isTamil ? 'படத்தில் காணப்பட்ட சேதம்' : 'Observed Damage (From Photo)'}
                    </Text>
                    {observedDamage.length > 0 ? (
                      observedDamage.map((dmg, idx) => (
                        <Text key={idx} style={[styles.bulletText, { fontFamily: fontBody }]}>
                          • {dmg}
                        </Text>
                      ))
                    ) : (
                      <Text style={[styles.mutedText, { fontFamily: fontBody }]}>
                        {isTamil
                          ? 'படத்திலிருந்து குறிப்பிட்ட சேத அறிகுறிகள் பதிவு செய்யப்படவில்லை.'
                          : 'No specific crop damage symptoms were observed in the uploaded photo.'}
                      </Text>
                    )}
                  </View>

                  {kbSymptomList.length > 0 ? (
                    <View style={styles.infoSection}>
                      <Text style={[styles.infoTitle, { fontFamily: fontHeading }]}>
                        {isTamil
                          ? 'பொதுவான குறிப்பு அறிகுறிகள் (அறிவுத் தளம்)'
                          : 'General Reference Symptoms (Knowledge Base)'}
                      </Text>
                      {kbSymptomList.map((sym, idx) => (
                        <Text key={idx} style={[styles.bulletText, { fontFamily: fontBody }]}>
                          • {sym}
                        </Text>
                      ))}
                    </View>
                  ) : null}
                </View>
              ) : null}

              {/* 3 Equal-Width Management Cards (shown in Overview & Management tabs) */}
              {!isBeneficial && activeTab !== 'symptoms' ? (
                <View style={styles.mgmtSection}>
                  <View style={styles.mgmtRow}>
                    <Pressable
                      onPress={() => setSelectedMgmt('organic')}
                      style={[
                        styles.mgmtTile,
                        { backgroundColor: UI_COLORS.organicBg },
                        selectedMgmt === 'organic' && styles.mgmtTileSelected,
                      ]}
                    >
                      <LeafBadgeIcon color={UI_COLORS.primary} size={22} />
                      <Text
                        style={[
                          styles.mgmtTileText,
                          { color: UI_COLORS.primary, fontFamily: fontHeading },
                        ]}
                      >
                        {isTamil ? 'இயற்கை\nமேலாண்மை' : 'Organic\nManagement'}
                      </Text>
                    </Pressable>

                    <Pressable
                      onPress={() => setSelectedMgmt('chemical')}
                      style={[
                        styles.mgmtTile,
                        { backgroundColor: UI_COLORS.chemicalBg },
                        selectedMgmt === 'chemical' && styles.mgmtTileSelected,
                      ]}
                    >
                      <FlaskIcon color="#1E40AF" size={22} />
                      <Text
                        style={[
                          styles.mgmtTileText,
                          { color: '#1E40AF', fontFamily: fontHeading },
                        ]}
                      >
                        {isTamil ? 'ரசாயன\nமேலாண்மை' : 'Chemical\nManagement'}
                      </Text>
                    </Pressable>

                    <Pressable
                      onPress={() => setSelectedMgmt('ipm')}
                      style={[
                        styles.mgmtTile,
                        { backgroundColor: UI_COLORS.ipmBg },
                        selectedMgmt === 'ipm' && styles.mgmtTileSelected,
                      ]}
                    >
                      <ShieldIcon color="#92400E" size={22} />
                      <Text
                        style={[
                          styles.mgmtTileText,
                          { color: '#7C4A03', fontFamily: fontHeading },
                        ]}
                      >
                        {isTamil ? 'ஒருங்கிணைந்த\nபூச்சி மேலாண்மை' : 'Integrated\nPest\nManagement'}
                      </Text>
                    </Pressable>
                  </View>

                  {activeTab === 'management' ? (
                    <View style={{ gap: 10 }}>
                      {renderMgmtDetailCard('organic')}
                      {renderMgmtDetailCard('chemical')}
                      {renderMgmtDetailCard('ipm')}
                    </View>
                  ) : selectedMgmt ? (
                    renderMgmtDetailCard(selectedMgmt)
                  ) : null}
                </View>
              ) : null}

              {/* Bottom Action Buttons */}
              <View style={styles.bottomActionsCard}>
                <View style={[styles.actionBtnRow, isNarrow && styles.actionBtnStack]}>
                  {record.farmId && !isBeneficial && !isNonPest ? (
                    <Pressable
                      onPress={handleStartRecovery}
                      style={[styles.recoveryBtn, isNarrow && { width: '100%' }]}
                    >
                      <SproutIcon color="#FFFFFF" />
                      <Text style={[styles.recoveryBtnText, { fontFamily: fontHeading }]}>
                        {isUnverifiedSuggestion
                          ? isTamil
                            ? 'கண்காணிப்பு மட்டும்'
                            : 'Start Recovery Monitoring'
                          : isTamil
                            ? 'மீட்பு கண்காணிப்பு'
                            : 'Start Recovery Monitoring'}
                      </Text>
                    </Pressable>
                  ) : (
                    <Pressable
                      onPress={() => router.replace('/tools/pest-identification' as never)}
                      style={[styles.recoveryBtn, isNarrow && { width: '100%' }]}
                    >
                      <SproutIcon color="#FFFFFF" />
                      <Text style={[styles.recoveryBtnText, { fontFamily: fontHeading }]}>
                        {isTamil ? 'மற்றொரு படம் ஸ்கேன் செய்' : 'Scan Another Photo'}
                      </Text>
                    </Pressable>
                  )}

                  <Pressable
                    onPress={handleOpenFertilizer}
                    style={[styles.fertilizerBtn, isNarrow && { width: '100%' }]}
                  >
                    <LeafBadgeIcon color={UI_COLORS.primary} size={17} />
                    <Text style={[styles.fertilizerBtnText, { fontFamily: fontHeading }]}>
                      {isTamil ? 'உரப் பரிந்துரை' : 'Fertilizer Recommendation'}
                    </Text>
                  </Pressable>
                </View>

                <Text style={[styles.fertilizerNote, { fontFamily: fontBody }]}>
                  {isTamil
                    ? 'உரம் பயிரின் ஊட்டச்சத்தை மட்டுமே ஆதரிக்கும். இது பூச்சிகளை நேரடியாகக் கட்டுப்படுத்தாது.'
                    : 'Fertilizer supports crop nutrition. It does not directly control pests.'}
                </Text>

                <View style={styles.utilityLinkRow}>
                  <Pressable onPress={handleViewHistory}>
                    <Text style={[styles.utilityLink, { fontFamily: fontSemi }]}>
                      {isTamil ? 'பூச்சி வரலாறு' : 'View History'}
                    </Text>
                  </Pressable>
                  <Text style={styles.utilityDot}>·</Text>
                  <Pressable onPress={() => router.replace('/tools/pest-identification' as never)}>
                    <Text style={[styles.utilityLink, { fontFamily: fontSemi }]}>
                      {isTamil ? 'புதிய ஸ்கேன்' : 'Scan Another Photo'}
                    </Text>
                  </Pressable>
                </View>
              </View>
            </>
          )}

          {sourceRefs.length > 0 ? (
            <View style={styles.sourcesCard}>
              <Pressable
                onPress={() => setShowSources((prev) => !prev)}
                style={styles.sourcesHeader}
              >
                <Text style={[styles.sourcesTitle, { fontFamily: fontSemi }]}>
                  {isTamil
                    ? `வேளாண் ஆதாரங்கள் (${sourceRefs.length})`
                    : `Agricultural References (${sourceRefs.length})`}
                </Text>
                <Text style={[styles.sourcesToggle, { fontFamily: fontSemi }]}>
                  {showSources ? '▲' : '▼'}
                </Text>
              </Pressable>
              {showSources ? (
                <View style={styles.sourcesList}>
                  {sourceRefs.map((src) => (
                    <Pressable
                      key={src.sourceId}
                      onPress={() => void Linking.openURL(src.url)}
                    >
                      <Text style={[styles.sourceLink, { fontFamily: fontBody }]}>
                        [{src.sourceId}] {src.publisher} — {src.scope} ({src.reviewedDate})
                      </Text>
                    </Pressable>
                  ))}
                </View>
              ) : null}
            </View>
          ) : null}

          <ToolDisclaimer
            text={
              isTamil
                ? 'இது AI உதவியுடன் கூடிய ஆரம்ப பூச்சி ஆய்வு ஆகும். பூச்சிக்கொல்லி பயன்படுத்துவதற்கு முன் வேளாண் அலுவலரிடம் உறுதிப்படுத்தவும்.'
                : 'AI-assisted pest screening only. Confirm with your local Agricultural Officer before applying any pesticide.'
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
  bgLayer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  bgFarmImage: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '62%',
  },
  bgFadeOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },

  headerOuter: {
    alignItems: 'center',
  },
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
  centeredContainer: {
    width: '100%',
    maxWidth: 680,
    gap: 13,
  },

  overviewCard: {
    backgroundColor: UI_COLORS.card,
    borderRadius: 20,
    padding: 14,
    borderWidth: 1,
    borderColor: UI_COLORS.border,
    gap: 12,
  },
  overviewTopRow: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
  },
  overviewThumb: {
    width: 108,
    height: 108,
    borderRadius: 15,
    backgroundColor: UI_COLORS.softGreen,
  },
  noPhotoThumb: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  overviewMetaCol: {
    flex: 1,
    gap: 4,
  },
  statusBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  statusBadgeText: {
    fontSize: 11,
  },
  pestName: {
    fontSize: 18,
    color: UI_COLORS.textPrimary,
    lineHeight: 23,
  },
  scientificName: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 13,
    fontStyle: 'italic',
    color: UI_COLORS.primary,
  },
  uncertaintyLine: {
    fontSize: 11.5,
    color: UI_COLORS.textSecondary,
    lineHeight: 16,
  },
  metaPillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    paddingTop: 4,
    borderTopWidth: 1,
    borderTopColor: '#EEF3EC',
  },
  metaChip: {
    backgroundColor: UI_COLORS.bg,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: UI_COLORS.border,
  },
  metaChipText: {
    fontSize: 11.5,
    color: UI_COLORS.textPrimary,
  },

  beneficialBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#DCFCE7',
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: '#86EFAC',
  },
  beneficialText: {
    flex: 1,
    fontSize: 12.5,
    color: '#166534',
    lineHeight: 18,
  },
  unverifiedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFBEB',
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  unverifiedText: {
    flex: 1,
    fontSize: 12.5,
    color: '#92400E',
    lineHeight: 18,
  },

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
    paddingHorizontal: 8,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabPillActive: {
    backgroundColor: UI_COLORS.primary,
  },
  tabPillIdle: {
    backgroundColor: 'transparent',
  },
  tabText: {
    fontSize: 12.5,
  },
  tabTextActive: {
    color: '#FFFFFF',
  },
  tabTextIdle: {
    color: UI_COLORS.primary,
  },

  infoCard: {
    backgroundColor: UI_COLORS.card,
    borderRadius: 18,
    padding: 15,
    borderWidth: 1,
    borderColor: UI_COLORS.border,
    gap: 14,
  },
  infoSection: {
    gap: 6,
  },
  infoTitle: {
    fontSize: 14.5,
    color: UI_COLORS.textPrimary,
  },
  infoBody: {
    fontSize: 13,
    color: UI_COLORS.textSecondary,
    lineHeight: 19,
  },
  twoColCard: {
    flexDirection: 'row',
    backgroundColor: UI_COLORS.softGreenAlt,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: UI_COLORS.border,
    gap: 10,
  },
  twoColHalf: {
    flex: 1,
    gap: 3,
  },
  twoColDivider: {
    width: 1,
    backgroundColor: UI_COLORS.border,
  },
  twoColHeading: {
    fontSize: 12.5,
    color: UI_COLORS.primary,
  },
  twoColBody: {
    fontSize: 12.5,
    color: UI_COLORS.textPrimary,
    lineHeight: 17,
  },
  bulletText: {
    fontSize: 13,
    color: UI_COLORS.textPrimary,
    lineHeight: 19,
  },
  mutedText: {
    fontSize: 13,
    color: UI_COLORS.textSecondary,
    lineHeight: 19,
  },
  nextStepsBox: {
    backgroundColor: UI_COLORS.softGreen,
    borderRadius: 14,
    padding: 12,
    gap: 7,
  },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  checkText: {
    flex: 1,
    fontSize: 13,
    color: UI_COLORS.textPrimary,
    lineHeight: 18,
  },

  mgmtSection: {
    gap: 10,
  },
  mgmtRow: {
    flexDirection: 'row',
    gap: 8,
  },
  mgmtTile: {
    flex: 1,
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  mgmtTileSelected: {
    borderColor: UI_COLORS.primary,
  },
  mgmtTileText: {
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 16,
  },
  mgmtDetailBox: {
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: UI_COLORS.border,
    gap: 6,
  },
  mgmtDetailTitle: {
    fontSize: 14,
  },
  mgmtDetailBody: {
    fontSize: 13,
    color: UI_COLORS.textPrimary,
    lineHeight: 19,
  },
  mgmtNoteSub: {
    fontSize: 12,
    color: UI_COLORS.textSecondary,
    lineHeight: 17,
  },

  bottomActionsCard: {
    backgroundColor: UI_COLORS.card,
    borderRadius: 18,
    padding: 13,
    borderWidth: 1,
    borderColor: UI_COLORS.border,
    gap: 10,
  },
  actionBtnRow: {
    flexDirection: 'row',
    gap: 10,
  },
  actionBtnStack: {
    flexDirection: 'column',
  },
  recoveryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: UI_COLORS.primary,
    borderRadius: 13,
    paddingVertical: 12,
    paddingHorizontal: 10,
  },
  recoveryBtnText: {
    fontSize: 13,
    color: '#FFFFFF',
    textAlign: 'center',
  },
  fertilizerBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: UI_COLORS.card,
    borderRadius: 13,
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderWidth: 1.2,
    borderColor: UI_COLORS.primary,
  },
  fertilizerBtnText: {
    fontSize: 13,
    color: UI_COLORS.primary,
    textAlign: 'center',
  },
  fertilizerNote: {
    fontSize: 12,
    color: UI_COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 17,
  },
  utilityLinkRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
    paddingTop: 2,
  },
  utilityLink: {
    fontSize: 12.5,
    color: UI_COLORS.primary,
  },
  utilityDot: {
    color: UI_COLORS.textSecondary,
  },

  inconclusiveCard: {
    backgroundColor: '#FFFBEB',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#FDE68A',
    gap: 12,
  },
  inconclusiveHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  inconclusiveIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#FEF3C7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  inconclusiveTitle: {
    fontSize: 16,
    color: '#92400E',
    lineHeight: 22,
  },
  inconclusiveSub: {
    fontSize: 12.5,
    color: '#78350F',
    marginTop: 2,
  },
  inconclusiveImage: {
    width: '100%',
    height: 180,
    borderRadius: 14,
    backgroundColor: '#FDE68A',
  },
  inconclusiveBody: {
    fontSize: 13.5,
    color: TOOLS_COLORS.textPrimary,
    lineHeight: 20,
  },
  inconclusiveSteps: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 12,
    gap: 6,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },

  sourcesCard: {
    backgroundColor: UI_COLORS.card,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: UI_COLORS.border,
    gap: 8,
  },
  sourcesHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sourcesTitle: {
    fontSize: 13,
    color: UI_COLORS.primary,
  },
  sourcesToggle: {
    fontSize: 12,
    color: UI_COLORS.primary,
  },
  sourcesList: {
    gap: 6,
    paddingTop: 4,
  },
  sourceLink: {
    fontSize: 12,
    color: UI_COLORS.primary,
    textDecorationLine: 'underline',
    lineHeight: 17,
  },
});
