import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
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
import { ToolDisclaimer } from '../../components/tools/ToolsShared';
import { getCropImageSource } from '../../data/cropCatalogue';
import { TOOLS_IMAGES } from '../../data/toolsCatalog';
import {
  CROP_PROTECTION_REFERENCES,
  DISEASE_ADVISORIES,
} from '../../data/toolsReferences';
import { useAuth, useLanguage } from '../../hooks';
import { useActiveFarmCrops } from '../../hooks/useActiveFarmCrops';
import { fetchPestLibrary } from '../../services/toolsPestService';
import {
  createConfirmedFollowUpTask,
  fetchTreatmentAdvisory,
  saveAdvisoryItem,
  type TreatmentAdvisoryResponse,
} from '../../services/treatmentRecoveryService';
import type { PestLibraryItem } from '../../types/tools';

const FARM_BG_IMAGE = require('../../assets/images/crop-protection/protection-farm-background.webp');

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
  amberBg: '#FFF0D6',
  amberBorder: '#F5DFB5',
  amberText: '#7C4A03',
};

type OverviewTab = 'overview' | 'preventive' | 'stage_care';
type ProtectionFocus = 'all' | 'cultural' | 'biological' | 'chemical';

function parseProtectionFocus(raw?: string): ProtectionFocus {
  const val = String(raw || '').trim().toLowerCase();
  if (val === 'cultural' || val === 'biological' || val === 'chemical') return val;
  return 'all';
}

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

function SproutIcon({ color }: { color: string }) {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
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

function ChevronRightIcon({ color }: { color: string }) {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
      <Path
        d="M9 18l6-6-6-6"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function SearchIcon({ color }: { color: string }) {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
      <Circle cx={11} cy={11} r={7} stroke={color} strokeWidth={1.9} />
      <Path d="M20 20l-3.5-3.5" stroke={color} strokeWidth={1.9} strokeLinecap="round" />
    </Svg>
  );
}

function ShieldCheckIcon({ color }: { color: string }) {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"
        stroke={color}
        strokeWidth={1.9}
        strokeLinejoin="round"
      />
      <Path d="M9 12l2 2 4-4" stroke={color} strokeWidth={1.9} strokeLinecap="round" />
    </Svg>
  );
}

function FlaskIcon({ color }: { color: string }) {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
      <Path
        d="M9 3h6M10 3v5.5L5.2 17.6A2 2 0 0 0 7 20.5h10a2 2 0 0 0 1.8-2.9L14 8.5V3"
        stroke={color}
        strokeWidth={1.9}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function BulbIcon({ color }: { color: string }) {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
      <Path
        d="M9 18h6M10 21h4M15.09 14c.18-.98.65-1.74 1.41-2.5A4.65 4.65 0 0 0 18 8 6 6 0 0 0 6 8c0 1.5.5 2.64 1.5 3.5.76.76 1.23 1.52 1.41 2.5"
        stroke={color}
        strokeWidth={1.9}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export default function CropProtectionOverviewScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    cropId?: string;
    cropName?: string;
    cropNameTa?: string;
    farmName?: string;
    focus?: string;
  }>();
  const { session } = useAuth();
  const { activeFarm } = useActiveFarmCrops();
  const { language } = useLanguage();
  const isTamil = language === 'ta';

  const cropId = (params.cropId || 'tomato').trim().toLowerCase();
  const cropDisplayName = isTamil
    ? params.cropNameTa || params.cropName || cropId
    : params.cropName || cropId;

  const [activeTab, setActiveTab] = useState<OverviewTab>('overview');
  const [focusFilter, setFocusFilter] = useState<ProtectionFocus>(() =>
    parseProtectionFocus(params.focus)
  );
  const [pestItems, setPestItems] = useState<PestLibraryItem[]>([]);
  const [loadingPests, setLoadingPests] = useState(true);
  const [protAdvisory, setProtAdvisory] = useState<TreatmentAdvisoryResponse | null>(null);
  const [protLoading, setProtLoading] = useState(false);
  const [protNotice, setProtNotice] = useState<string | null>(null);
  const [confirmTaskOpen, setConfirmTaskOpen] = useState(false);

  const handleLoadProtectionAdvisory = async () => {
    setProtLoading(true);
    setProtNotice(null);
    try {
      const res = await fetchTreatmentAdvisory({
        token: session?.token || null,
        advisoryType: 'CROP_PROTECTION',
        farmId: activeFarm?.farmId || null,
        cropId,
        pestId: pestItems[0]?.id || undefined,
      });
      if (res.ok && res.advisory) {
        setProtAdvisory(res.advisory);
      } else {
        setProtAdvisory(null);
        setProtNotice(
          res.message ||
            (isTamil
              ? 'ஆஃப்லைன் நிலை: உள்ளூர் பாதுகாப்பு வழிகாட்டி காட்டப்படுகிறது.'
              : 'Offline mode: showing local crop protection reference.')
        );
      }
    } finally {
      setProtLoading(false);
    }
  };

  const handleSaveProtectionAdvisory = async () => {
    if (!session?.user?.id || !protAdvisory) return;
    await saveAdvisoryItem(session.user.id, {
      id: `protection-${cropId}-${focusFilter}`,
      category: 'protection',
      farmId: activeFarm?.farmId,
      cropId,
      knowledgeVersion: protAdvisory.knowledgeVersion,
      title: isTamil ? `பயிர் பாதுகாப்பு: ${cropDisplayName}` : `Crop Protection: ${cropDisplayName}`,
      subtitle: protAdvisory.verificationStatus,
      summary: protAdvisory.reasoning.join(' · '),
      route: '/tools/crop-protection-overview',
    });
    setProtNotice(isTamil ? 'பாதுகாப்பு ஆலோசனை சேமிக்கப்பட்டது.' : 'Protection advisory saved.');
    setTimeout(() => setProtNotice(null), 2500);
  };

  const handleCreateProtectionTask = async () => {
    if (!activeFarm?.farmId) {
      setProtNotice(isTamil ? 'பணி சேர்க்க பண்ணையைத் தேர்ந்தெடுக்கவும்.' : 'Select an active farm first.');
      return;
    }
    const res = await createConfirmedFollowUpTask({
      token: session?.token || null,
      farmId: activeFarm.farmId,
      cropName: cropDisplayName,
      title: `Record pest observations for ${cropId}`,
      confirmed: true,
    });
    setConfirmTaskOpen(false);
    setProtNotice(
      res.ok
        ? isTamil
          ? 'பூச்சி கண்காணிப்புப் பணி சேர்க்கப்பட்டது.'
          : 'Pest monitoring task added.'
        : res.message || (isTamil ? 'பணி சேர்க்க முடியவில்லை.' : 'Unable to add monitoring task.')
    );
  };

  useEffect(() => {
    let mounted = true;
    const loadPests = async () => {
      if (!session?.token) {
        if (mounted) setLoadingPests(false);
        return;
      }
      setLoadingPests(true);
      try {
        const res = await fetchPestLibrary({
          token: session.token,
          cropId,
        });
        if (mounted) setPestItems(res.items);
      } finally {
        if (mounted) setLoadingPests(false);
      }
    };
    void loadPests();
    return () => {
      mounted = false;
    };
  }, [cropId, session?.token]);

  const diseaseItems = useMemo(
    () =>
      DISEASE_ADVISORIES.filter(
        (d) =>
          d.cropId.toLowerCase() === cropId ||
          d.cropNameEn.toLowerCase() === (params.cropName || '').toLowerCase()
      ),
    [cropId, params.cropName]
  );

  const weedRef = useMemo(
    () => CROP_PROTECTION_REFERENCES.find((r) => r.category === 'herbicides') || null,
    []
  );

  const verifiedTips = useMemo(() => {
    const out: string[] = [];
    for (const d of diseaseItems) {
      const list = isTamil ? d.precautionsTa : d.precautionsEn;
      for (const item of list) {
        if (out.length < 4 && !out.includes(item)) out.push(item);
      }
    }
    for (const p of pestItems) {
      const tip = isTamil ? p.inspection.ta : p.inspection.en;
      if (tip && out.length < 4 && !out.includes(tip)) out.push(tip);
    }
    return out;
  }, [diseaseItems, isTamil, pestItems]);

  const preventiveList = useMemo(() => {
    const out: string[] = [];
    for (const d of diseaseItems) {
      const list = isTamil
        ? [...d.preventionTa, ...d.culturalControlsTa]
        : [...d.preventionEn, ...d.culturalControlsEn];
      for (const item of list) {
        if (!out.includes(item)) out.push(item);
      }
    }
    for (const p of pestItems) {
      const list = isTamil ? p.managementGuidance.organic.itemsTa : p.managementGuidance.organic.itemsEn;
      for (const item of list) {
        if (!out.includes(item)) out.push(item);
      }
    }
    return out;
  }, [diseaseItems, isTamil, pestItems]);

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/tools/crop-protection' as never);
    }
  };

  const cropHeroSource = getCropImageSource(cropId);
  const fontBody = isTamil ? 'NotoSansTamil_500Medium' : 'Manrope_500Medium';
  const fontSemi = isTamil ? 'NotoSansTamil_600SemiBold' : 'Manrope_600SemiBold';
  const fontHeading = isTamil ? 'NotoSansTamil_700Bold' : 'Sora_700Bold';
  const fontExtra = isTamil ? 'NotoSansTamil_700Bold' : 'Sora_800ExtraBold';

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <View style={styles.bgLayer} pointerEvents="none">
        <Image source={FARM_BG_IMAGE} style={styles.bgFarmImage} contentFit="cover" />
        <View style={styles.bgFadeOverlay}>
          <Svg width="100%" height="100%" viewBox="0 0 400 800" preserveAspectRatio="none">
            <Defs>
              <LinearGradient id="protOverFade" x1="0%" y1="0%" x2="0%" y2="100%">
                <Stop offset="0%" stopColor="#F7FAF6" stopOpacity="1" />
                <Stop offset="62%" stopColor="#F7FAF6" stopOpacity="0.96" />
                <Stop offset="84%" stopColor="#F7FAF6" stopOpacity="0.68" />
                <Stop offset="100%" stopColor="#F7FAF6" stopOpacity="0.22" />
              </LinearGradient>
            </Defs>
            <Rect x={0} y={0} width={400} height={800} fill="url(#protOverFade)" />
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
            {isTamil
              ? `பயிர் பாதுகாப்பு — ${cropDisplayName}`
              : `Crop Protection — ${cropDisplayName}`}
          </Text>

          <View style={styles.circleBtn}>
            <SproutIcon color={UI_COLORS.primary} />
          </View>
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.centeredContainer}>
          {/* Crop Hero Card */}
          <View style={styles.heroCard}>
            <Image source={cropHeroSource} style={styles.heroImage} contentFit="cover" />
            <View style={styles.heroGradientWrap} pointerEvents="none">
              <Svg width="100%" height="100%" viewBox="0 0 400 175" preserveAspectRatio="none">
                <Defs>
                  <LinearGradient id="cropHeroGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                    <Stop offset="0%" stopColor="#064C2C" stopOpacity="0.92" />
                    <Stop offset="55%" stopColor="#194E32" stopOpacity="0.62" />
                    <Stop offset="100%" stopColor="#194E32" stopOpacity="0.08" />
                  </LinearGradient>
                </Defs>
                <Rect x={0} y={0} width={400} height={175} fill="url(#cropHeroGrad)" />
              </Svg>
            </View>
            <View style={styles.heroOverlay}>
              <Text style={[styles.heroCropTitle, { fontFamily: fontExtra }]} numberOfLines={2}>
                {cropDisplayName}
              </Text>
              <View style={styles.heroPill}>
                <ShieldCheckIcon color={UI_COLORS.primary} />
                <Text style={[styles.heroPillText, { fontFamily: fontSemi }]}>
                  {isTamil ? 'பயிர் பாதுகாப்பு வழிகாட்டி' : 'Crop Protection Guide'}
                </Text>
              </View>
            </View>
          </View>

          {/* Segmented Tabs */}
          <View style={styles.tabRow}>
            {(
              [
                { id: 'overview', label: isTamil ? 'மேலோட்டம்' : 'Overview' },
                { id: 'preventive', label: isTamil ? 'தடுப்பு திட்டம்' : 'Preventive Plan' },
                { id: 'stage_care', label: isTamil ? 'நிலை வாரியான பராமரிப்பு' : 'Stage-wise Care' },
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
                    numberOfLines={1}
                  >
                    {tab.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Protection Focus Filter (from Crop Protection categories) */}
          <View style={styles.focusFilterRow}>
            {(
              [
                { id: 'all', label: isTamil ? 'அனைத்தும்' : 'All Methods' },
                { id: 'cultural', label: isTamil ? 'சாகுபடி முறை' : 'Cultural' },
                { id: 'biological', label: isTamil ? 'உயிரியல்' : 'Biological' },
                { id: 'chemical', label: isTamil ? 'ரசாயன பாதுகாப்பு' : 'Chemical' },
              ] as const
            ).map((f) => {
              const active = focusFilter === f.id;
              return (
                <Pressable
                  key={f.id}
                  onPress={() => setFocusFilter(f.id)}
                  style={[styles.focusChip, active && styles.focusChipActive]}
                >
                  <Text
                    style={[
                      styles.focusChipText,
                      { fontFamily: fontSemi },
                      active && styles.focusChipTextActive,
                    ]}
                  >
                    {f.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {activeTab === 'overview' && focusFilter !== 'all' ? (
            <View style={styles.filteredSectionCard}>
              <Text style={[styles.sectionHeading, { fontFamily: fontHeading }]}>
                {focusFilter === 'cultural'
                  ? isTamil
                    ? 'சாகுபடி முறை கட்டுப்பாடு'
                    : 'Cultural Control Practices'
                  : focusFilter === 'biological'
                    ? isTamil
                      ? 'உயிரியல் கட்டுப்பாடு'
                      : 'Biological Control Options'
                    : isTamil
                      ? 'ரசாயன பாதுகாப்பு & லேபிள் நிலை'
                      : 'Chemical Options & Label Safety'}
              </Text>

              {focusFilter === 'cultural' ? (
                <>
                  {diseaseItems.flatMap((d) =>
                    (isTamil ? d.culturalControlsTa : d.culturalControlsEn).map((line, i) => (
                      <Text key={`${d.id}-cult-${i}`} style={[styles.focusSub, { fontFamily: fontBody }]}>
                        {`• ${line}`}
                      </Text>
                    ))
                  )}
                  {pestItems.flatMap((p) =>
                    (isTamil ? p.managementGuidance.organic.itemsTa : p.managementGuidance.organic.itemsEn).map(
                      (line, i) => (
                        <Text key={`${p.id}-org-${i}`} style={[styles.focusSub, { fontFamily: fontBody }]}>
                          {`• ${line}`}
                        </Text>
                      )
                    )
                  )}
                </>
              ) : focusFilter === 'biological' ? (
                <>
                  {diseaseItems.flatMap((d) =>
                    (isTamil ? d.biologicalOptionsTa : d.biologicalOptionsEn).map((line, i) => (
                      <Text key={`${d.id}-bio-${i}`} style={[styles.focusSub, { fontFamily: fontBody }]}>
                        {`• ${line}`}
                      </Text>
                    ))
                  )}
                  {pestItems.map((p) => {
                    const orgNote = isTamil
                      ? p.managementGuidance.organic.itemsTa[0] ||
                        p.managementGuidance.organic.noteTa ||
                        ''
                      : p.managementGuidance.organic.itemsEn[0] ||
                        p.managementGuidance.organic.noteEn ||
                        '';
                    return (
                      <Text key={`${p.id}-bio`} style={[styles.focusSub, { fontFamily: fontBody }]}>
                        {`• ${isTamil ? p.name.ta : p.name.en}${orgNote ? `: ${orgNote}` : ''}`}
                      </Text>
                    );
                  })}
                </>
              ) : (
                <>
                  <Text style={[styles.focusSub, { fontFamily: fontSemi }]}>
                    {isTamil
                      ? 'அங்கீகரிக்கப்பட்ட லேபிள் சரிபார்ப்பு நிலுவையில் உள்ளதால் குறிப்பிட்ட ரசாயன அளவுகள் நிறுத்தி வைக்கப்பட்டுள்ளன.'
                      : 'Specific chemical pesticide dosages are withheld pending CIB&RC / TNAU product label verification.'}
                  </Text>
                  {CROP_PROTECTION_REFERENCES.filter(
                    (r) =>
                      r.approvedCrops.some(
                        (c) =>
                          c.toLowerCase() === cropId ||
                          c.toLowerCase() === (params.cropName || '').toLowerCase() ||
                          c.toLowerCase() === 'all'
                      )
                  ).map((ref) => (
                    <Text key={ref.id} style={[styles.focusSub, { fontFamily: fontBody }]}>
                      {`• ${isTamil ? ref.titleTa : ref.titleEn} (${ref.officialReference})`}
                    </Text>
                  ))}
                </>
              )}
            </View>
          ) : null}

          <View style={styles.focusCard}>
            <View style={styles.focusTextCol}>
              <Pressable onPress={() => void handleLoadProtectionAdvisory()} disabled={protLoading}>
                <Text style={[styles.focusTitle, { fontFamily: fontHeading }]}>
                  {protLoading
                    ? isTamil
                      ? 'IPM ஆலோசனை ஏற்றுகிறது...'
                      : 'Loading IPM Advisory...'
                    : isTamil
                      ? 'நேரடி IPM பாதுகாப்பு ஆலோசனையைப் பார் →'
                      : 'Check Live IPM Protection Advisory →'}
                </Text>
              </Pressable>
              {protNotice ? (
                <Text style={[styles.focusSub, { fontFamily: fontBody }]}>{protNotice}</Text>
              ) : null}
              {protAdvisory ? (
                <View style={{ gap: 6, marginTop: 4 }}>
                  <Text style={[styles.focusSub, { fontFamily: fontSemi }]}>
                    {`${protAdvisory.verificationStatus} · ${String(
                      protAdvisory.recommendations.chemicalGuidanceStatus || ''
                    )}`}
                  </Text>
                  {protAdvisory.safetyLimitations.map((lim, idx) => (
                    <Text key={idx} style={[styles.focusSub, { fontFamily: fontBody }]}>
                      {`• ${lim}`}
                    </Text>
                  ))}
                  <View style={{ flexDirection: 'row', gap: 14, marginTop: 4 }}>
                    <Pressable onPress={() => void handleSaveProtectionAdvisory()}>
                      <Text style={[styles.focusTitle, { fontSize: 13, fontFamily: fontSemi }]}>
                        {isTamil ? 'ஆலோசனையை சேமி' : 'Save Advisory'}
                      </Text>
                    </Pressable>
                    {confirmTaskOpen ? (
                      <Pressable onPress={() => void handleCreateProtectionTask()}>
                        <Text style={[styles.focusTitle, { fontSize: 13, fontFamily: fontSemi }]}>
                          {isTamil ? 'ஆம், கண்காணிப்புப் பணி சேர்' : 'Confirm Monitoring Task'}
                        </Text>
                      </Pressable>
                    ) : (
                      <Pressable onPress={() => setConfirmTaskOpen(true)}>
                        <Text style={[styles.focusTitle, { fontSize: 13, fontFamily: fontSemi }]}>
                          {isTamil ? 'கண்காணிப்புப் பணி சேர்' : 'Add Monitoring Task'}
                        </Text>
                      </Pressable>
                    )}
                  </View>
                </View>
              ) : null}
            </View>
          </View>

          {activeTab === 'overview' ? (
            <>
              <Text style={[styles.sectionHeading, { fontFamily: fontHeading }]}>
                {isTamil ? 'முக்கிய பாதுகாப்பு கவனம்' : 'Key Protection Focus'}
              </Text>

              {/* Major Diseases Card */}
              {diseaseItems.length > 0 ? (
                diseaseItems.map((d) => (
                  <Pressable
                    key={d.id}
                    onPress={() =>
                      router.push({
                        pathname: '/tools/crop-protection-detail',
                        params: { kind: 'disease', id: d.id, cropId },
                      } as never)
                    }
                    style={styles.focusCard}
                  >
                    <Image
                      source={TOOLS_IMAGES['disease-prediction']}
                      style={styles.focusThumb}
                      contentFit="cover"
                    />
                    <View style={styles.focusTextCol}>
                      <Text style={[styles.focusTitle, { fontFamily: fontHeading }]} numberOfLines={1}>
                        {isTamil ? `நோய்: ${d.diseaseNameTa}` : `Disease: ${d.diseaseNameEn}`}
                      </Text>
                      <Text style={[styles.focusSub, { fontFamily: fontBody }]} numberOfLines={2}>
                        {(isTamil ? d.symptomsTa : d.symptomsEn)[0]}
                      </Text>
                    </View>
                    <ChevronRightIcon color={UI_COLORS.textSecondary} />
                  </Pressable>
                ))
              ) : (
                <View style={styles.emptyFocusCard}>
                  <Text style={[styles.focusSub, { fontFamily: fontBody }]}>
                    {isTamil
                      ? `${cropDisplayName} பயிருக்கான நோய் ஆலோசனை பதிவுகள் தற்போது இல்லை.`
                      : `No local disease advisory cards available for ${cropDisplayName}.`}
                  </Text>
                </View>
              )}

              {/* Key Pests Card(s): Local screening separated from international/reference-only */}
              {loadingPests ? (
                <ActivityIndicator size="small" color={UI_COLORS.primary} />
              ) : (
                <>
                  {pestItems
                    .filter((p) => p.localManagementEligible && !p.referenceOnly)
                    .map((p) => (
                      <Pressable
                        key={p.id}
                        onPress={() =>
                          router.push({
                            pathname: '/tools/crop-protection-detail',
                            params: {
                              kind: 'pest',
                              id: p.id,
                              cropId: p.cropId,
                              payload: JSON.stringify(p),
                            },
                          } as never)
                        }
                        style={styles.focusCard}
                      >
                        <Image
                          source={TOOLS_IMAGES['pest-identification']}
                          style={styles.focusThumb}
                          contentFit="cover"
                        />
                        <View style={styles.focusTextCol}>
                          <Text style={[styles.focusTitle, { fontFamily: fontHeading }]} numberOfLines={1}>
                            {isTamil ? `பூச்சி: ${p.name.ta}` : `Pest: ${p.name.en}`}
                          </Text>
                          <Text style={[styles.focusSub, { fontFamily: fontBody }]} numberOfLines={2}>
                            {isTamil
                              ? p.overview?.ta || p.symptoms[0]?.ta
                              : p.overview?.en || p.symptoms[0]?.en}
                          </Text>
                        </View>
                        <ChevronRightIcon color={UI_COLORS.textSecondary} />
                      </Pressable>
                    ))}

                  {pestItems.some((p) => !p.localManagementEligible || p.referenceOnly) ? (
                    <Text style={[styles.focusSub, { fontFamily: fontSemi, paddingTop: 4 }]}>
                      {isTamil
                        ? 'குறிப்பு பூச்சி பதிவுகள் (உள்ளூர் ஆய்வு தேவை)'
                        : 'Reference-Only Pest Entries (Local Review Needed)'}
                    </Text>
                  ) : null}

                  {pestItems
                    .filter((p) => !p.localManagementEligible || p.referenceOnly)
                    .slice(0, 4)
                    .map((p) => (
                      <Pressable
                        key={p.id}
                        onPress={() =>
                          router.push({
                            pathname: '/tools/crop-protection-detail',
                            params: {
                              kind: 'pest',
                              id: p.id,
                              cropId: p.cropId,
                              payload: JSON.stringify(p),
                            },
                          } as never)
                        }
                        style={styles.focusCard}
                      >
                        <Image
                          source={TOOLS_IMAGES['pest-identification']}
                          style={styles.focusThumb}
                          contentFit="cover"
                        />
                        <View style={styles.focusTextCol}>
                          <Text style={[styles.focusTitle, { fontFamily: fontHeading }]} numberOfLines={1}>
                            {isTamil ? `${p.name.ta} (குறிப்பு)` : `${p.name.en} (Reference)`}
                          </Text>
                          <Text style={[styles.focusSub, { fontFamily: fontBody }]} numberOfLines={2}>
                            {isTamil
                              ? p.regionalNotice?.ta || p.overview?.ta
                              : p.regionalNotice?.en || p.overview?.en}
                          </Text>
                        </View>
                        <ChevronRightIcon color={UI_COLORS.textSecondary} />
                      </Pressable>
                    ))}
                </>
              )}

              {/* Common Weeds Reference */}
              {weedRef ? (
                <Pressable
                  onPress={() =>
                    router.push({
                      pathname: '/tools/crop-protection-detail',
                      params: { kind: 'protection', id: weedRef.id, cropId },
                    } as never)
                  }
                  style={styles.focusCard}
                >
                  <Image
                    source={TOOLS_IMAGES['crop-protection']}
                    style={styles.focusThumb}
                    contentFit="cover"
                  />
                  <View style={styles.focusTextCol}>
                    <Text style={[styles.focusTitle, { fontFamily: fontHeading }]} numberOfLines={1}>
                      {isTamil ? 'களை மேலாண்மை' : 'Weed Management'}
                    </Text>
                    <Text style={[styles.focusSub, { fontFamily: fontBody }]} numberOfLines={2}>
                      {isTamil ? weedRef.summaryTa : weedRef.summaryEn}
                    </Text>
                  </View>
                  <ChevronRightIcon color={UI_COLORS.textSecondary} />
                </Pressable>
              ) : null}

              {/* Integrated Protection (IPM) */}
              <Text style={[styles.sectionHeading, { fontFamily: fontHeading }]}>
                {isTamil ? 'ஒருங்கிணைந்த பாதுகாப்பு (IPM)' : 'Integrated Protection (IPM)'}
              </Text>
              <View style={styles.ipmCard}>
                <View style={styles.ipmGrid}>
                  <View style={styles.ipmItem}>
                    <SearchIcon color={UI_COLORS.primary} />
                    <Text style={[styles.ipmLabel, { fontFamily: fontSemi }]}>
                      {isTamil ? 'கண்காணிப்பு' : 'Monitoring'}
                    </Text>
                  </View>
                  <View style={styles.ipmItem}>
                    <SproutIcon color={UI_COLORS.primary} />
                    <Text style={[styles.ipmLabel, { fontFamily: fontSemi }]}>
                      {isTamil ? 'உழவியல் முறைகள்' : 'Cultural Practices'}
                    </Text>
                  </View>
                  <View style={styles.ipmItem}>
                    <ShieldCheckIcon color={UI_COLORS.primary} />
                    <Text style={[styles.ipmLabel, { fontFamily: fontSemi }]}>
                      {isTamil ? 'உயிரியல் கட்டுப்பாடு' : 'Biological Control'}
                    </Text>
                  </View>
                  <View style={styles.ipmItem}>
                    <FlaskIcon color={UI_COLORS.primary} />
                    <Text style={[styles.ipmLabel, { fontFamily: fontSemi }]}>
                      {isTamil ? 'பொறுப்பான மருந்து பயன்பாடு' : 'Responsible Chemical Use'}
                    </Text>
                  </View>
                </View>
              </View>

              {/* Quick Protection Tips */}
              {verifiedTips.length > 0 ? (
                <View style={styles.tipsCard}>
                  <View style={styles.tipsHeader}>
                    <BulbIcon color={UI_COLORS.amberText} />
                    <Text style={[styles.tipsTitle, { fontFamily: fontHeading }]}>
                      {isTamil
                        ? `${cropDisplayName} பாதுகாப்பு குறிப்புகள்`
                        : `Quick Tips for ${cropDisplayName}`}
                    </Text>
                  </View>
                  {verifiedTips.map((tip, idx) => (
                    <Text key={idx} style={[styles.tipLine, { fontFamily: fontBody }]}>
                      ✓ {tip}
                    </Text>
                  ))}
                </View>
              ) : null}
            </>
          ) : null}

          {activeTab === 'preventive' ? (
            <View style={styles.tabCard}>
              <Text style={[styles.sectionHeading, { fontFamily: fontHeading }]}>
                {isTamil ? 'ஆதார அடிப்படையிலான தடுப்பு முறைகள்' : 'Source-Backed Preventive Steps'}
              </Text>
              {preventiveList.length > 0 ? (
                preventiveList.map((item, idx) => (
                  <Text key={idx} style={[styles.tipLine, { fontFamily: fontBody }]}>
                    • {item}
                  </Text>
                ))
              ) : (
                <Text style={[styles.focusSub, { fontFamily: fontBody }]}>
                  {isTamil
                    ? 'இந்தப் பயிருக்கான தனிப்பட்ட தடுப்பு அட்டவணைகள் CP2-ல் சேர்க்கப்படும்.'
                    : 'Crop-specific preventive schedules await CP2 expansion. Maintain clean seed and field sanitation.'}
                </Text>
              )}
            </View>
          ) : null}

          {activeTab === 'stage_care' ? (
            <View style={styles.tabCard}>
              <Text style={[styles.sectionHeading, { fontFamily: fontHeading }]}>
                {isTamil ? 'பருவ வாரியான பாதுகாப்பு' : 'Stage-wise Crop Care'}
              </Text>
              <Text style={[styles.focusSub, { fontFamily: fontBody }]}>
                {isTamil
                  ? 'சரிபார்க்கப்பட்ட பருவ வாரியான பாதுகாப்பு அட்டவணைகள் CP2 கட்டத்தில் இணைக்கப்படும். தற்போதைய ஆய்வு வழிகாட்டல்களை மேலோட்டத்தில் பார்க்கலாம்.'
                  : 'Verified growth-stage protection schedules are planned for CP2. Use the Overview tab to inspect currently verified disease and pest records.'}
              </Text>
            </View>
          ) : null}

          <ToolDisclaimer
            text={
              isTamil
                ? 'அனைத்து தகவல்களும் வேளாண் விரிவாக்க ஆதாரங்களை அடிப்படையாகக் கொண்டவை.'
                : 'Grounded in agricultural extension references. Always confirm locally before applying chemicals.'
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
  headerTitle: {
    flex: 1,
    textAlign: 'center',
    fontSize: 17,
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

  heroCard: {
    height: 175,
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: UI_COLORS.deepGreen,
    position: 'relative',
  },
  heroImage: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  heroGradientWrap: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  heroOverlay: {
    flex: 1,
    padding: 18,
    justifyContent: 'center',
    maxWidth: '66%',
    gap: 10,
  },
  heroCropTitle: { fontSize: 24, color: '#FFFFFF', lineHeight: 29 },
  heroPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(232, 243, 223, 0.94)',
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
  },
  heroPillText: { fontSize: 11.5, color: UI_COLORS.primary },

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
    paddingHorizontal: 6,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabPillActive: { backgroundColor: UI_COLORS.primary },
  tabPillIdle: { backgroundColor: 'transparent' },
  tabText: { fontSize: 12 },
  tabTextActive: { color: '#FFFFFF' },
  tabTextIdle: { color: UI_COLORS.primary },
  focusFilterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  focusChip: {
    backgroundColor: UI_COLORS.card,
    borderWidth: 1,
    borderColor: UI_COLORS.border,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  focusChipActive: {
    backgroundColor: UI_COLORS.primary,
    borderColor: UI_COLORS.primary,
  },
  focusChipText: {
    fontSize: 12,
    color: UI_COLORS.textPrimary,
  },
  focusChipTextActive: {
    color: '#FFFFFF',
  },
  filteredSectionCard: {
    backgroundColor: UI_COLORS.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: UI_COLORS.border,
    padding: 13,
    gap: 6,
    marginBottom: 12,
  },

  sectionHeading: { fontSize: 15, color: UI_COLORS.textPrimary },

  focusCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: UI_COLORS.card,
    borderRadius: 16,
    padding: 11,
    borderWidth: 1,
    borderColor: UI_COLORS.border,
    gap: 11,
  },
  focusThumb: {
    width: 64,
    height: 54,
    borderRadius: 11,
    backgroundColor: UI_COLORS.softGreen,
  },
  focusTextCol: { flex: 1, gap: 2 },
  focusTitle: { fontSize: 14, color: UI_COLORS.textPrimary },
  focusSub: { fontSize: 12.5, color: UI_COLORS.textSecondary, lineHeight: 17 },
  emptyFocusCard: {
    backgroundColor: UI_COLORS.card,
    borderRadius: 14,
    padding: 13,
    borderWidth: 1,
    borderColor: UI_COLORS.border,
  },

  ipmCard: {
    backgroundColor: UI_COLORS.softGreenAlt,
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: UI_COLORS.border,
  },
  ipmGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  ipmItem: {
    width: '48%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: UI_COLORS.card,
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: UI_COLORS.border,
  },
  ipmLabel: { flex: 1, fontSize: 12, color: UI_COLORS.textPrimary, lineHeight: 16 },

  tipsCard: {
    backgroundColor: UI_COLORS.amberBg,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: UI_COLORS.amberBorder,
    gap: 6,
  },
  tipsHeader: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  tipsTitle: { fontSize: 14, color: UI_COLORS.amberText },
  tipLine: { fontSize: 13, color: UI_COLORS.textPrimary, lineHeight: 19 },

  tabCard: {
    backgroundColor: UI_COLORS.card,
    borderRadius: 18,
    padding: 15,
    borderWidth: 1,
    borderColor: UI_COLORS.border,
    gap: 10,
  },
});
