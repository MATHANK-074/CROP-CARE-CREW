import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  Easing,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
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
  ToolErrorState,
  ToolInputField,
  ToolOfflineNotice,
  ToolSectionCard,
  ToolSelectField,
} from '../../components/tools/ToolsShared';
import { getCropImageSource } from '../../data/cropCatalogue';
import { useActiveFarmCrops } from '../../hooks/useActiveFarmCrops';
import { useAuth, useLanguage } from '../../hooks';
import { useFarmWeather } from '../../hooks/useFarmWeather';
import {
  deletePestHistoryRecord,
  fetchPestHistory,
  getFriendlyPestErrorMessage,
  savePestDraft,
  submitPestIdentification,
} from '../../services/toolsPestService';
import type { PestIdentificationRecord } from '../../types/tools';

const PEST_HERO_IMAGE = require('../../assets/images/pest/pest-hero.webp');
const FARM_THUMB_IMAGE = require('../../assets/images/welcome-farm-background.webp');

const UI_COLORS = {
  primary: '#194E32',
  deepGreen: '#064C2C',
  bg: '#F7FAF6',
  card: '#FFFFFF',
  softGreen: '#E8F3DF',
  border: '#DCE7D8',
  textPrimary: '#14251B',
  textSecondary: '#536052',
  amberBg: '#FFF4E0',
  amberBorder: '#F5DFB5',
  amberText: '#7C4A03',
  errorBg: '#FEE2E2',
  errorText: '#991B1B',
};

const STANDALONE_CROPS = [
  { id: 'tomato', en: 'Tomato', ta: 'தக்காளி' },
  { id: 'potato', en: 'Potato', ta: 'உருளைக்கிழங்கு' },
  { id: 'onion', en: 'Onion', ta: 'வெங்காயம்' },
  { id: 'garlic', en: 'Garlic', ta: 'பூண்டு' },
  { id: 'carrot', en: 'Carrot', ta: 'கேரட்' },
  { id: 'turmeric', en: 'Turmeric', ta: 'மஞ்சள்' },
];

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

function ScanQuickIcon({ color }: { color: string }) {
  return (
    <Svg width={21} height={21} viewBox="0 0 24 24" fill="none">
      <Path
        d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
      />
      <Circle cx={12} cy={12} r={3} stroke={color} strokeWidth={1.8} />
    </Svg>
  );
}

function LibraryQuickIcon({ color }: { color: string }) {
  return (
    <Svg width={21} height={21} viewBox="0 0 24 24" fill="none">
      <Path
        d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2zM22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"
        stroke={color}
        strokeWidth={1.9}
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function ManagementQuickIcon({ color }: { color: string }) {
  return (
    <Svg width={21} height={21} viewBox="0 0 24 24" fill="none">
      <Path
        d="M7 20h10M10 20c5.5-3 7.5-8 7.5-14-4.5 0-8.5 2-10 6.5C6.5 9.5 4.5 8 2 8c0 5 2 9 8 12z"
        stroke={color}
        strokeWidth={1.9}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function HistoryQuickIcon({ color }: { color: string }) {
  return (
    <Svg width={21} height={21} viewBox="0 0 24 24" fill="none">
      <Circle cx={12} cy={12} r={8.5} stroke={color} strokeWidth={1.9} />
      <Path
        d="M12 7.5V12l3 1.8"
        stroke={color}
        strokeWidth={1.9}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function ImagePlaceholderIcon({ color }: { color: string }) {
  return (
    <Svg width={28} height={28} viewBox="0 0 24 24" fill="none">
      <Rect x={3} y={4} width={18} height={16} rx={3} stroke={color} strokeWidth={1.8} />
      <Circle cx={8.5} cy={9.5} r={1.5} stroke={color} strokeWidth={1.6} />
      <Path
        d="M21 16l-5-5-6 6-2-2-5 5"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function CameraIcon({ color }: { color: string }) {
  return (
    <Svg width={17} height={17} viewBox="0 0 24 24" fill="none">
      <Path
        d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"
        stroke={color}
        strokeWidth={1.9}
        strokeLinejoin="round"
      />
      <Circle cx={12} cy={13} r={4} stroke={color} strokeWidth={1.9} />
    </Svg>
  );
}

function BulbIcon({ color }: { color: string }) {
  return (
    <Svg width={19} height={19} viewBox="0 0 24 24" fill="none">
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

function ClipboardIcon({ color }: { color: string }) {
  return (
    <Svg width={17} height={17} viewBox="0 0 24 24" fill="none">
      <Rect x={5} y={4} width={14} height={17} rx={2} stroke={color} strokeWidth={1.9} />
      <Path
        d="M9 4V2h6v2M9 10h6M9 14h6M9 18h4"
        stroke={color}
        strokeWidth={1.9}
        strokeLinecap="round"
      />
    </Svg>
  );
}

function ChevronDownIcon({ color }: { color: string }) {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
      <Path
        d="M6 9l6 6 6-6"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function computeCropAgeDays(plantingDate?: string): number | null {
  if (!plantingDate) return null;
  const planted = new Date(plantingDate);
  if (Number.isNaN(planted.getTime())) return null;
  const diffDays = Math.floor((Date.now() - planted.getTime()) / 86400000);
  return diffDays >= 0 ? diffDays : null;
}

export default function PestIdentificationScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ openHistory?: string }>();
  const { session } = useAuth();
  const { language } = useLanguage();
  const isTamil = language === 'ta';
  const { isOnline } = useFarmWeather();

  const {
    farms,
    activeFarm,
    activeFarmId,
    selectFarm,
    activeCrops,
    selectedCycleId,
    setSelectedCycleId,
    selectedCrop,
    isLoading: cropsLoading,
    refresh: refreshCrops,
  } = useActiveFarmCrops();

  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [uploadCardY, setUploadCardY] = useState(0);
  const [historySectionY, setHistorySectionY] = useState(0);

  const [showInfoTip, setShowInfoTip] = useState(false);
  const [showSelectorModal, setShowSelectorModal] = useState(false);
  const [showOptionalFields, setShowOptionalFields] = useState(false);
  const [useStandaloneCrop, setUseStandaloneCrop] = useState(false);
  const [standaloneCropId, setStandaloneCropId] = useState('tomato');
  const [draftMsg, setDraftMsg] = useState<string | null>(null);
  const [plantPart, setPlantPart] = useState<string>('leaf');
  const [damageType, setDamageType] = useState<string>('chewing');
  const [notes, setNotes] = useState('');
  const [imageUri, setImageUri] = useState<string | null>(null);
  const idempotencyKeyRef = useRef<string | null>(null);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [history, setHistory] = useState<PestIdentificationRecord[]>([]);
  const [showHistory, setShowHistory] = useState(params.openHistory === '1');

  const scanPulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!isAnalyzing) {
      scanPulse.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(scanPulse, {
          toValue: 1,
          duration: 1100,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(scanPulse, {
          toValue: 0,
          duration: 1100,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => {
      loop.stop();
    };
  }, [isAnalyzing, scanPulse]);

  useEffect(() => {
    if (params.openHistory === '1') {
      setShowHistory(true);
    }
  }, [params.openHistory]);

  const loadHistory = useCallback(async () => {
    if (!session?.token || !session?.user?.id) return;
    const res = await fetchPestHistory({
      token: session.token,
      userId: session.user.id,
      farmId: activeFarmId || undefined,
    });
    setHistory(res.items);
  }, [session?.token, session?.user?.id, activeFarmId]);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  const pickImage = async (fromCamera: boolean) => {
    try {
      if (fromCamera) {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) {
          Alert.alert(
            isTamil ? 'அனுமதி தேவை' : 'Permission Required',
            isTamil
              ? 'பூச்சி படம் எடுக்க கேமரா அனுமதி வழங்கவும்.'
              : 'Please allow camera access to photograph the crop pest.'
          );
          return;
        }
      } else {
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) {
          Alert.alert(
            isTamil ? 'அனுமதி தேவை' : 'Permission Required',
            isTamil
              ? 'படம் தேர்வு செய்ய கேலரி அனுமதி வழங்கவும்.'
              : 'Please allow gallery access to upload a pest photo.'
          );
          return;
        }
      }

      const pickerResult = fromCamera
        ? await ImagePicker.launchCameraAsync({
            mediaTypes: ['images'],
            quality: 0.78,
            allowsEditing: false,
          })
        : await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'],
            quality: 0.78,
            allowsEditing: false,
          });

      if (!pickerResult.canceled && pickerResult.assets[0]?.uri) {
        setImageUri(pickerResult.assets[0].uri);
        setErrorMsg(null);
        setDraftMsg(null);
        idempotencyKeyRef.current = `pest-${Date.now()}-${Math.random()
          .toString(36)
          .slice(2, 8)}`;
      }
    } catch {
      Alert.alert(
        isTamil ? 'பிழை' : 'Error',
        isTamil ? 'படம் தேர்வு செய்ய முடியவில்லை.' : 'Could not select image.'
      );
    }
  };

  const handleIdentify = async () => {
    const isStandalone = useStandaloneCrop || !activeFarmId || !selectedCrop;
    const standaloneObj = STANDALONE_CROPS.find((c) => c.id === standaloneCropId);

    if (!session?.token || !session?.user?.id) {
      setErrorMsg(
        isTamil ? 'தயவுசெய்து மீண்டும் உள்நுழையவும்.' : 'Please sign in to identify crop pests.'
      );
      return;
    }
    if (!imageUri) {
      setErrorMsg(
        isTamil ? 'பூச்சி படத்தை இணைக்கவும்.' : 'Please capture or upload a pest photo.'
      );
      return;
    }

    setIsAnalyzing(true);
    setErrorMsg(null);
    setDraftMsg(null);
    const idemp = idempotencyKeyRef.current || `pest-${Date.now()}`;
    idempotencyKeyRef.current = idemp;

    try {
      const resp = await submitPestIdentification({
        token: session.token,
        userId: session.user.id,
        farmId: isStandalone ? null : activeFarmId,
        cultivationId: isStandalone ? null : selectedCrop?.cycleId || null,
        cropId: isStandalone ? standaloneCropId : selectedCrop?.cropId || null,
        cropName: isStandalone
          ? standaloneObj?.en || standaloneCropId
          : selectedCrop?.cropName || null,
        imageUri,
        affectedPlantPart: plantPart,
        damageType,
        symptomNotes: notes,
        idempotencyKey: idemp,
      });

      if (resp.ok && resp.result) {
        idempotencyKeyRef.current = null;
        void loadHistory();
        router.push({
          pathname: '/tools/pest-result',
          params: {
            pestRecordId: resp.result.pestRecordId,
            imageUri: imageUri || '',
            payload: JSON.stringify(resp.result),
          },
        } as never);
      } else {
        setErrorMsg(getFriendlyPestErrorMessage(resp.errorCode, isTamil, resp.message));
      }
    } catch {
      setErrorMsg(
        isTamil
          ? 'பூச்சி ஆய்வு சேவையைத் தொடர்பு கொள்ள முடியவில்லை. மீண்டும் முயற்சிக்கவும்.'
          : 'Unable to reach the pest identification service. Please try again.'
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleDeleteHistory = async (pestRecordId: string) => {
    if (!session?.token || !session?.user?.id) return;
    const ok = await deletePestHistoryRecord({
      token: session.token,
      userId: session.user.id,
      pestRecordId,
    });
    if (ok) {
      setHistory((prev) => prev.filter((item) => item.pestRecordId !== pestRecordId));
    }
  };

  const handleOpenHistoryRecord = (item: PestIdentificationRecord) => {
    router.push({
      pathname: '/tools/pest-result',
      params: {
        pestRecordId: item.pestRecordId,
        imageUri: item.imageUrl || '',
        payload: JSON.stringify(item),
      },
    } as never);
  };

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/tools' as never);
    }
  };

  const isStandaloneActive = useStandaloneCrop || !activeFarmId || !selectedCrop;
  const standaloneObj = useMemo(
    () => STANDALONE_CROPS.find((c) => c.id === standaloneCropId) || STANDALONE_CROPS[0],
    [standaloneCropId]
  );

  const selectedCropDisplay = isStandaloneActive
    ? isTamil
      ? standaloneObj.ta
      : standaloneObj.en
    : isTamil
      ? selectedCrop?.cropNameTa || selectedCrop?.cropName
      : selectedCrop?.cropName;

  const selectedFarmDisplay = isStandaloneActive
    ? isTamil
      ? 'பண்ணை இணைப்பில்லாத ஆய்வு'
      : 'Standalone Crop Check'
    : activeFarm?.name || (isTamil ? 'என் பண்ணை' : 'Selected Farm');

  const ageDays = !isStandaloneActive ? computeCropAgeDays(selectedCrop?.plantingDate) : null;
  const stageMetaText = !isStandaloneActive
    ? [
        selectedCrop?.stageLabel || null,
        ageDays !== null
          ? isTamil
            ? `${ageDays} நாட்கள்`
            : `${ageDays} Days`
          : null,
      ]
        .filter(Boolean)
        .join(' · ')
    : isTamil
      ? 'பயிர் மட்டும் தேர்வு செய்யப்பட்டது'
      : 'Quick crop selection';

  const cropThumbSource = !isStandaloneActive && selectedCrop?.imageSource
    ? selectedCrop.imageSource
    : getCropImageSource(standaloneObj.id);

  const fontBody = isTamil ? 'NotoSansTamil_500Medium' : 'Manrope_500Medium';
  const fontSemi = isTamil ? 'NotoSansTamil_600SemiBold' : 'Manrope_600SemiBold';
  const fontHeading = isTamil ? 'NotoSansTamil_700Bold' : 'Sora_700Bold';
  const fontExtra = isTamil ? 'NotoSansTamil_700Bold' : 'Sora_800ExtraBold';

  const scanTranslateX = scanPulse.interpolate({
    inputRange: [0, 1],
    outputRange: [-70, 150],
  });

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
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
            {isTamil ? 'பூச்சி கண்டறிதல்' : 'Pest Identification'}
          </Text>

          <Pressable
            onPress={() => setShowInfoTip((prev) => !prev)}
            style={[styles.circleBtn, showInfoTip && styles.circleBtnActive]}
            accessibilityLabel={isTamil ? 'தகவல்' : 'Information'}
          >
            <InfoCircleIcon color={showInfoTip ? '#FFFFFF' : UI_COLORS.primary} />
          </Pressable>
        </View>
      </View>

      <ScrollView
        ref={scrollRef}
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.centeredContainer}>
          {showInfoTip ? (
            <View style={styles.infoBanner}>
              <Text style={[styles.infoBannerText, { fontFamily: fontBody }]}>
                {isTamil
                  ? 'இது AI உதவியுடன் கூடிய ஆரம்ப பூச்சி ஆய்வு ஆகும். பூச்சிக்கொல்லி தெளிப்பதற்கு முன் உங்கள் உள்ளூர் வேளாண் அலுவலரிடம் உறுதிப்படுத்தவும்.'
                  : 'AI-assisted visual pest screening. Always confirm with your local Agricultural Officer before applying any pesticide.'}
              </Text>
            </View>
          ) : null}

          {!isOnline ? (
            <ToolOfflineNotice
              title={isTamil ? 'இணைய இணைப்பு இல்லை' : 'Offline Mode'}
              body={
                isTamil
                  ? 'முந்தைய பூச்சி பதிவுகளைப் பார்க்கலாம். புதிய பட ஆய்வு செய்ய இணையம் தேவை.'
                  : 'Cached pest history is available offline. Connect to the internet to analyse a new photo.'
              }
              isTamil={isTamil}
            />
          ) : null}

          {/* Hero Card */}
          <View style={styles.heroCard}>
            <Image source={PEST_HERO_IMAGE} style={styles.heroImage} contentFit="cover" />
            <View style={styles.heroGradientWrap} pointerEvents="none">
              <Svg width="100%" height="100%" viewBox="0 0 400 185" preserveAspectRatio="none">
                <Defs>
                  <LinearGradient id="pestHeroRefGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                    <Stop offset="0%" stopColor="#064C2C" stopOpacity="0.92" />
                    <Stop offset="52%" stopColor="#194E32" stopOpacity="0.62" />
                    <Stop offset="100%" stopColor="#194E32" stopOpacity="0.05" />
                  </LinearGradient>
                </Defs>
                <Rect x={0} y={0} width={400} height={185} fill="url(#pestHeroRefGrad)" />
              </Svg>
            </View>

            <View style={styles.heroOverlay}>
              <Text style={[styles.heroTitle, { fontFamily: fontExtra }]} numberOfLines={3}>
                {isTamil
                  ? 'பூச்சிகளை விரைவில் கண்டறிந்து\nபயிர்களைப் பாதுகாக்கவும்.'
                  : 'Identify Pests Early.\nProtect Your Harvest.'}
              </Text>
              <Text style={[styles.heroCaption, { fontFamily: fontBody }]} numberOfLines={2}>
                {isTamil
                  ? 'பயிர் பூச்சிகளைக் கண்டறிந்து சரியான மேலாண்மை வழிகாட்டலைப் பெறுங்கள்.'
                  : 'Detect crop pests and find suitable management guidance.'}
              </Text>
            </View>
          </View>

          {/* 4 Equal-Width Compact Quick Actions */}
          <View style={styles.quickGrid}>
            <Pressable
              style={[styles.quickCard, styles.quickCardHighlighted]}
              onPress={() => scrollRef.current?.scrollTo({ y: uploadCardY, animated: true })}
            >
              <ScanQuickIcon color={UI_COLORS.primary} />
              <Text style={[styles.quickLabel, { fontFamily: fontSemi }]} numberOfLines={2}>
                {isTamil ? 'பூச்சி ஸ்கேன்' : 'Scan Pest'}
              </Text>
            </Pressable>

            <Pressable
              style={styles.quickCard}
              onPress={() => router.push('/tools/pest-library' as never)}
            >
              <LibraryQuickIcon color={UI_COLORS.primary} />
              <Text style={[styles.quickLabel, { fontFamily: fontSemi }]} numberOfLines={2}>
                {isTamil ? 'பூச்சி வழிகாட்டி' : 'Pest Library'}
              </Text>
            </Pressable>

            <Pressable
              style={styles.quickCard}
              onPress={() => router.push('/tools/pest-library?tab=management' as never)}
            >
              <ManagementQuickIcon color={UI_COLORS.primary} />
              <Text style={[styles.quickLabel, { fontFamily: fontSemi }]} numberOfLines={2}>
                {isTamil ? 'மேலாண்மை' : 'Management'}
              </Text>
            </Pressable>

            <Pressable
              style={styles.quickCard}
              onPress={() => {
                setShowHistory(true);
                setTimeout(() => {
                  if (historySectionY > 0) {
                    scrollRef.current?.scrollTo({ y: historySectionY, animated: true });
                  }
                }, 80);
              }}
            >
              <HistoryQuickIcon color={UI_COLORS.primary} />
              <Text style={[styles.quickLabel, { fontFamily: fontSemi }]} numberOfLines={2}>
                {isTamil ? 'வரலாறு' : 'History'}
              </Text>
            </Pressable>
          </View>

          {/* Select Farm & Crop */}
          <View style={styles.sectionBlock}>
            <Text style={[styles.sectionHeading, { fontFamily: fontHeading }]}>
              {isTamil ? 'பண்ணை & பயிர் தேர்வு' : 'Select Farm & Crop'}
            </Text>

            <Pressable
              onPress={() => setShowSelectorModal(true)}
              style={styles.farmCropCard}
            >
              <Image source={FARM_THUMB_IMAGE} style={styles.farmThumb} contentFit="cover" />

              <View style={styles.farmCropTextCol}>
                <Text style={[styles.farmTitle, { fontFamily: fontHeading }]} numberOfLines={1}>
                  {selectedFarmDisplay}
                </Text>
                <Text style={[styles.cropNameLine, { fontFamily: fontSemi }]} numberOfLines={1}>
                  {selectedCropDisplay || (isTamil ? 'பயிர் தேர்வு செய்யவும்' : 'Choose crop')}
                </Text>
                {stageMetaText ? (
                  <Text style={[styles.stageMetaLine, { fontFamily: fontBody }]} numberOfLines={1}>
                    {stageMetaText}
                  </Text>
                ) : null}
              </View>

              <Image source={cropThumbSource} style={styles.cropThumb} contentFit="cover" />
              <ChevronDownIcon color={UI_COLORS.textSecondary} />
            </Pressable>
          </View>

          {/* Upload Crop Photo */}
          <View
            style={styles.sectionBlock}
            onLayout={(e) => setUploadCardY(e.nativeEvent.layout.y)}
          >
            <Text style={[styles.sectionHeading, { fontFamily: fontHeading }]}>
              {isTamil ? 'பயிர் படத்தை பதிவேற்றவும்' : 'Upload Crop Photo'}
            </Text>

            <View style={styles.uploadCard}>
              {imageUri ? (
                <View style={styles.previewWrap}>
                  <Image source={{ uri: imageUri }} style={styles.previewImage} contentFit="cover" />
                  <View style={styles.previewActionRow}>
                    <Pressable onPress={() => pickImage(false)} style={styles.previewPill}>
                      <Text style={[styles.previewPillText, { fontFamily: fontSemi }]}>
                        {isTamil ? 'படம் மாற்று' : 'Replace'}
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => {
                        setImageUri(null);
                        setErrorMsg(null);
                      }}
                      style={[styles.previewPill, styles.previewRemovePill]}
                    >
                      <Text style={[styles.previewRemoveText, { fontFamily: fontSemi }]}>
                        {isTamil ? 'நீக்கு' : 'Remove'}
                      </Text>
                    </Pressable>
                  </View>
                </View>
              ) : (
                <Pressable onPress={() => pickImage(false)} style={styles.dashedDropzone}>
                  <ImagePlaceholderIcon color={UI_COLORS.textSecondary} />
                  <Text style={[styles.dropzoneText, { fontFamily: fontBody }]}>
                    {isTamil
                      ? 'படம் எடுக்க அல்லது பதிவேற்ற தட்டவும்\n(இலை, பூச்சி அல்லது சேதமடைந்த பகுதி)'
                      : 'Tap to take or upload a photo\n(Leaf, pest or damaged part)'}
                  </Text>
                </Pressable>
              )}

              <View style={styles.photoBtnRow}>
                <Pressable onPress={() => pickImage(true)} style={styles.takePhotoBtn}>
                  <CameraIcon color={UI_COLORS.primary} />
                  <Text style={[styles.takePhotoText, { fontFamily: fontSemi }]}>
                    {isTamil ? 'படம் எடு' : 'Take Photo'}
                  </Text>
                </Pressable>

                <Pressable onPress={() => pickImage(false)} style={styles.uploadPhotoBtn}>
                  <ImagePlaceholderIcon color={UI_COLORS.textPrimary} />
                  <Text style={[styles.uploadPhotoText, { fontFamily: fontSemi }]}>
                    {isTamil ? 'பதிவேற்று' : 'Upload Photo'}
                  </Text>
                </Pressable>
              </View>

              <Pressable
                onPress={() => setShowOptionalFields((prev) => !prev)}
                style={styles.optionalToggle}
              >
                <Text style={[styles.optionalToggleText, { fontFamily: fontSemi }]}>
                  {showOptionalFields
                    ? isTamil
                      ? '− கூடுதல் வயல் விவரங்களை மறை'
                      : '− Hide Optional Field Details'
                    : isTamil
                      ? '+ கூடுதல் வயல் விவரங்களைச் சேர்க்கவும் (விருப்பம்)'
                      : '+ Add Optional Field Details'}
                </Text>
              </Pressable>

              {showOptionalFields ? (
                <View style={styles.optionalFieldsBox}>
                  <ToolSelectField
                    label={isTamil ? 'பாதிக்கப்பட்ட பகுதி' : 'Affected Plant Part'}
                    options={[
                      { id: 'leaf', label: isTamil ? 'இலை' : 'Leaf' },
                      { id: 'stem', label: isTamil ? 'தண்டு' : 'Stem' },
                      { id: 'fruit', label: isTamil ? 'காய்' : 'Fruit / Pod' },
                      { id: 'root', label: isTamil ? 'வேர்' : 'Root' },
                    ]}
                    selected={plantPart}
                    onSelect={setPlantPart}
                    isTamil={isTamil}
                  />
                  <ToolSelectField
                    label={isTamil ? 'சேத வகை' : 'Observed Damage'}
                    options={[
                      { id: 'chewing', label: isTamil ? 'கடித்துத் தின்னுதல்' : 'Chewing / Holes' },
                      { id: 'sucking', label: isTamil ? 'சாறு உறிஞ்சுதல்' : 'Curling / Sucking' },
                      { id: 'boring', label: isTamil ? 'துளைத்தல்' : 'Boring' },
                      { id: 'mining', label: isTamil ? 'இலைச் சுரங்கம்' : 'Leaf Mining' },
                    ]}
                    selected={damageType}
                    onSelect={setDamageType}
                    isTamil={isTamil}
                  />
                  <ToolInputField
                    label={isTamil ? 'கூடுதல் குறிப்பு (விருப்பம்)' : 'Symptom Notes (optional)'}
                    value={notes}
                    onChangeText={setNotes}
                    placeholder={
                      isTamil ? 'பூச்சியின் நிறம், அளவு...' : 'Colour, size, or stage observed...'
                    }
                    multiline
                    isTamil={isTamil}
                  />
                </View>
              ) : null}
            </View>
          </View>

          {/* Photo Tips */}
          <View style={styles.tipsCard}>
            <BulbIcon color="#B45309" />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[styles.tipsTitle, { fontFamily: fontHeading }]}>
                {isTamil ? 'புகைப்பட குறிப்புகள்' : 'Photo Tips'}
              </Text>
              <Text style={[styles.tipsBody, { fontFamily: fontBody }]}>
                {isTamil
                  ? 'நல்ல இயற்கை வெளிச்சத்தில் பூச்சி அல்லது பாதிக்கப்பட்ட பகுதியை அருகிலிருந்து தெளிவாக படம் எடுக்கவும்.'
                  : 'Take a clear, close-up photo of the pest or affected plant part in good natural light.'}
              </Text>
            </View>
          </View>

          {errorMsg ? <ToolErrorState title={errorMsg} body="" isTamil={isTamil} /> : null}
          {draftMsg ? (
            <View style={styles.infoBanner}>
              <Text style={[styles.infoBannerText, { fontFamily: fontBody }]}>{draftMsg}</Text>
            </View>
          ) : null}

          {/* Main Actions */}
          <View style={styles.mainActions}>
            <Pressable
              onPress={handleIdentify}
              disabled={!imageUri || isAnalyzing}
              style={[
                styles.primaryCta,
                (!imageUri || isAnalyzing) && styles.primaryCtaDisabled,
              ]}
            >
              <ScanQuickIcon color="#FFFFFF" />
              <Text style={[styles.primaryCtaText, { fontFamily: fontHeading }]}>
                {isAnalyzing
                  ? isTamil
                    ? 'ஆய்வு செய்கிறது...'
                    : 'Identifying...'
                  : errorMsg
                    ? isTamil
                      ? 'மீண்டும் முயற்சிக்கவும்'
                      : 'Retry Identification'
                    : isTamil
                      ? 'பூச்சியை அடையாளம் காண்க'
                      : 'Identify Pest'}
              </Text>
            </Pressable>

            <Pressable
              onPress={() =>
                router.push({
                  pathname: '/tools/pest-symptoms',
                  params: {
                    cropId: isStandaloneActive
                      ? standaloneCropId
                      : selectedCrop?.cropId || selectedCrop?.cropName?.toLowerCase() || 'tomato',
                    cropName: isStandaloneActive
                      ? standaloneObj.en
                      : selectedCrop?.cropName || '',
                    farmId: isStandaloneActive ? '' : activeFarmId || '',
                    cultivationId: isStandaloneActive ? '' : selectedCrop?.cycleId || '',
                  },
                } as never)
              }
              style={styles.secondaryCta}
            >
              <ClipboardIcon color={UI_COLORS.primary} />
              <Text style={[styles.secondaryCtaText, { fontFamily: fontHeading }]}>
                {isTamil ? 'அறிகுறிகள் மூலம் கண்டறி' : 'Identify from Symptoms'}
              </Text>
            </Pressable>

            {errorMsg && session?.user?.id ? (
              <Pressable
                onPress={async () => {
                  await savePestDraft(session.user.id, {
                    farmId: isStandaloneActive ? null : activeFarmId,
                    cultivationId: isStandaloneActive ? null : selectedCrop?.cycleId || null,
                    cropId: isStandaloneActive
                      ? standaloneCropId
                      : selectedCrop?.cropId || 'tomato',
                    cropName: isStandaloneActive
                      ? standaloneObj.en
                      : selectedCrop?.cropName || standaloneObj.en,
                    imageUri,
                    affectedPlantPart: plantPart,
                    damageType,
                    symptomNotes: notes,
                  });
                  setDraftMsg(
                    isTamil
                      ? 'பூச்சி ஆய்வு வரைவு ஆஃப்லைனில் சேமிக்கப்பட்டது.'
                      : 'Pest assessment saved as an offline draft.'
                  );
                }}
                style={styles.secondaryCta}
              >
                <Text style={[styles.secondaryCtaText, { fontFamily: fontSemi }]}>
                  {isTamil ? 'வரைவாக சேமி' : 'Save Assessment Draft'}
                </Text>
              </Pressable>
            ) : null}
          </View>

          {/* Collapsible History */}
          <View onLayout={(e) => setHistorySectionY(e.nativeEvent.layout.y)}>
            {showHistory ? (
              <ToolSectionCard
                title={isTamil ? 'முந்தைய பூச்சி பதிவுகள்' : 'Pest Identification History'}
                isTamil={isTamil}
              >
                {history.length === 0 ? (
                  <Text style={[styles.emptyHistText, { fontFamily: fontBody }]}>
                    {isTamil
                      ? 'இதுவரை பூச்சி பதிவுகள் எதுவும் இல்லை.'
                      : 'No pest identification records yet.'}
                  </Text>
                ) : (
                  history.map((item) => (
                    <View key={item.pestRecordId} style={styles.histCard}>
                      <Pressable
                        style={{ flex: 1 }}
                        onPress={() => handleOpenHistoryRecord(item)}
                      >
                        <Text style={[styles.histTitle, { fontFamily: fontHeading }]}>
                          {(isTamil ? item.pestName?.ta : item.pestName?.en) ||
                            item.pestName?.en ||
                            (isTamil ? 'பூச்சி ஆய்வு' : 'Pest Assessment')}
                        </Text>
                        <Text style={[styles.histMeta, { fontFamily: fontBody }]}>
                          {[
                            item.cropName || (isTamil ? 'பயிர்' : 'Farm'),
                            item.assessmentMethod === 'symptom_based'
                              ? isTamil
                                ? 'அறிகுறி ஆய்வு'
                                : 'Symptom check'
                              : isTamil
                                ? 'பட ஆய்வு'
                                : 'Photo scan',
                            new Date(item.createdAt).toLocaleDateString(),
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </Text>
                      </Pressable>
                      <Pressable
                        onPress={() => handleDeleteHistory(item.pestRecordId)}
                        style={styles.delBtn}
                      >
                        <Text style={styles.delText}>✕</Text>
                      </Pressable>
                    </View>
                  ))
                )}
              </ToolSectionCard>
            ) : null}
          </View>
        </View>
      </ScrollView>

      {/* Farm & Crop Picker Modal */}
      <Modal
        visible={showSelectorModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowSelectorModal(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { fontFamily: fontHeading }]}>
                {isTamil ? 'பண்ணை & பயிர் தேர்வு' : 'Select Farm & Crop'}
              </Text>
              <Pressable onPress={() => setShowSelectorModal(false)}>
                <Text style={[styles.modalClose, { fontFamily: fontSemi }]}>
                  {isTamil ? 'மூடு' : 'Done'}
                </Text>
              </Pressable>
            </View>

            <ScrollView style={{ maxHeight: 420 }} contentContainerStyle={{ gap: 12 }}>
              <View style={styles.modeToggleRow}>
                <Pressable
                  onPress={() => setUseStandaloneCrop(false)}
                  style={[styles.modePill, !useStandaloneCrop && styles.modePillActive]}
                >
                  <Text
                    style={[
                      styles.modePillText,
                      { fontFamily: fontSemi },
                      !useStandaloneCrop && styles.modePillTextActive,
                    ]}
                  >
                    {isTamil ? 'என் பண்ணை பயிர்கள்' : 'My Farm Crops'}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => setUseStandaloneCrop(true)}
                  style={[styles.modePill, useStandaloneCrop && styles.modePillActive]}
                >
                  <Text
                    style={[
                      styles.modePillText,
                      { fontFamily: fontSemi },
                      useStandaloneCrop && styles.modePillTextActive,
                    ]}
                  >
                    {isTamil ? 'தனிப் பயிர் தேர்வு' : 'Quick Crop'}
                  </Text>
                </Pressable>
              </View>

              {!useStandaloneCrop ? (
                <>
                  {farms.length > 0 ? (
                    <View style={styles.modalSection}>
                      <Text style={[styles.modalLabel, { fontFamily: fontSemi }]}>
                        {isTamil ? 'பண்ணை' : 'Farm'}
                      </Text>
                      <View style={styles.chipWrap}>
                        {farms.map((f) => {
                          const active = f.farmId === activeFarmId;
                          return (
                            <Pressable
                              key={f.farmId}
                              onPress={() => selectFarm(f.farmId)}
                              style={[styles.modalChip, active && styles.modalChipActive]}
                            >
                              <Text
                                style={[
                                  styles.modalChipText,
                                  { fontFamily: fontSemi },
                                  active && styles.modalChipTextActive,
                                ]}
                              >
                                {f.name}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    </View>
                  ) : null}

                  <View style={styles.modalSection}>
                    <View style={styles.modalLabelRow}>
                      <Text style={[styles.modalLabel, { fontFamily: fontSemi }]}>
                        {isTamil ? 'நடப்பு பயிர்கள்' : 'Active Crops'}
                      </Text>
                      <Pressable onPress={() => void refreshCrops()}>
                        <Text style={[styles.refreshLink, { fontFamily: fontSemi }]}>
                          {isTamil ? 'புதுப்பி' : 'Refresh'}
                        </Text>
                      </Pressable>
                    </View>

                    {cropsLoading ? (
                      <ActivityIndicator size="small" color={UI_COLORS.primary} />
                    ) : activeCrops.length === 0 ? (
                      <Text style={[styles.emptyHistText, { fontFamily: fontBody }]}>
                        {isTamil
                          ? 'இந்தப் பண்ணையில் செயலில் உள்ள பயிர் இல்லை. தனிப் பயிர் தேர்வைப் பயன்படுத்தலாம்.'
                          : 'No active crops on this farm. You can switch to Quick Crop.'}
                      </Text>
                    ) : (
                      <View style={{ gap: 8 }}>
                        {activeCrops.map((c) => {
                          const active = c.cycleId === selectedCycleId;
                          const cAge = computeCropAgeDays(c.plantingDate);
                          return (
                            <Pressable
                              key={c.cycleId}
                              onPress={() => {
                                setSelectedCycleId(c.cycleId);
                                setUseStandaloneCrop(false);
                                setShowSelectorModal(false);
                              }}
                              style={[styles.cropRowBtn, active && styles.cropRowBtnActive]}
                            >
                              <Image source={c.imageSource} style={styles.modalCropThumb} contentFit="cover" />
                              <View style={{ flex: 1 }}>
                                <Text style={[styles.cropRowTitle, { fontFamily: fontHeading }]}>
                                  {isTamil ? c.cropNameTa || c.cropName : c.cropName}
                                </Text>
                                <Text style={[styles.cropRowSub, { fontFamily: fontBody }]}>
                                  {[
                                    c.stageLabel,
                                    cAge !== null
                                      ? isTamil
                                        ? `${cAge} நாட்கள்`
                                        : `${cAge} Days`
                                      : null,
                                  ]
                                    .filter(Boolean)
                                    .join(' · ')}
                                </Text>
                              </View>
                            </Pressable>
                          );
                        })}
                      </View>
                    )}
                  </View>
                </>
              ) : (
                <View style={styles.chipWrap}>
                  {STANDALONE_CROPS.map((c) => {
                    const active = standaloneCropId === c.id;
                    return (
                      <Pressable
                        key={c.id}
                        onPress={() => {
                          setStandaloneCropId(c.id);
                          setShowSelectorModal(false);
                        }}
                        style={[styles.modalChip, active && styles.modalChipActive]}
                      >
                        <Text
                          style={[
                            styles.modalChipText,
                            { fontFamily: fontSemi },
                            active && styles.modalChipTextActive,
                          ]}
                        >
                          {isTamil ? c.ta : c.en}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Screen 2: Clean Analysis Loading Modal */}
      <Modal visible={isAnalyzing} transparent animationType="fade" statusBarTranslucent>
        <View style={styles.loadingBackdrop}>
          <View style={styles.loadingCard}>
            <View style={styles.scanFrame}>
              {imageUri ? (
                <Image source={{ uri: imageUri }} style={styles.scanImage} contentFit="cover" />
              ) : null}
              <View style={styles.cornerTL} />
              <View style={styles.cornerTR} />
              <View style={styles.cornerBL} />
              <View style={styles.cornerBR} />
            </View>

            <View style={styles.indeterminateTrack}>
              <Animated.View
                style={[
                  styles.indeterminateBar,
                  { transform: [{ translateX: scanTranslateX }] },
                ]}
              />
            </View>

            <View style={styles.loadingSpinnerRow}>
              <ActivityIndicator size="small" color={UI_COLORS.primary} />
              <Text style={[styles.loadingTitle, { fontFamily: fontHeading }]}>
                {isTamil ? 'பயிர் பூச்சி ஆய்வு செய்யப்படுகிறது' : 'Identifying Crop Pest'}
              </Text>
            </View>

            <Text style={[styles.loadingSubtitle, { fontFamily: fontBody }]}>
              {isTamil
                ? 'உங்கள் படம் மற்றும் பயிர் விவரங்கள் ஆய்வு செய்யப்படுகின்றன.'
                : 'Analysing your photo and crop information.'}
            </Text>
          </View>
        </View>
      </Modal>

      <KrishiBottomNav activeTab="tools" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: UI_COLORS.bg },
  headerOuter: {
    alignItems: 'center',
    backgroundColor: UI_COLORS.bg,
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
  circleBtnActive: {
    backgroundColor: UI_COLORS.primary,
    borderColor: UI_COLORS.primary,
  },
  headerTitle: {
    flex: 1,
    textAlign: 'center',
    fontSize: 18,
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
    gap: 14,
  },

  infoBanner: {
    backgroundColor: UI_COLORS.softGreen,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: UI_COLORS.border,
  },
  infoBannerText: {
    fontSize: 12.5,
    color: UI_COLORS.primary,
    lineHeight: 18,
  },

  heroCard: {
    height: 178,
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: UI_COLORS.deepGreen,
    position: 'relative',
  },
  heroImage: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  heroGradientWrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  heroOverlay: {
    flex: 1,
    paddingHorizontal: 18,
    paddingVertical: 16,
    justifyContent: 'center',
    maxWidth: '68%',
    gap: 8,
  },
  heroTitle: {
    fontSize: 21,
    color: '#FFFFFF',
    lineHeight: 26,
  },
  heroCaption: {
    fontSize: 12.5,
    color: 'rgba(255, 255, 255, 0.92)',
    lineHeight: 17,
  },

  quickGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  quickCard: {
    flex: 1,
    backgroundColor: UI_COLORS.card,
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: UI_COLORS.border,
  },
  quickCardHighlighted: {
    backgroundColor: UI_COLORS.softGreen,
    borderColor: '#C5DFB6',
  },
  quickLabel: {
    fontSize: 11.5,
    color: UI_COLORS.textPrimary,
    textAlign: 'center',
    lineHeight: 14,
  },

  sectionBlock: {
    gap: 8,
  },
  sectionHeading: {
    fontSize: 15,
    color: UI_COLORS.textPrimary,
  },

  farmCropCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: UI_COLORS.card,
    borderRadius: 16,
    padding: 11,
    borderWidth: 1,
    borderColor: UI_COLORS.border,
    gap: 11,
  },
  farmThumb: {
    width: 48,
    height: 48,
    borderRadius: 11,
    backgroundColor: UI_COLORS.softGreen,
  },
  farmCropTextCol: {
    flex: 1,
    gap: 1,
  },
  farmTitle: {
    fontSize: 14.5,
    color: UI_COLORS.textPrimary,
  },
  cropNameLine: {
    fontSize: 13,
    color: UI_COLORS.primary,
  },
  stageMetaLine: {
    fontSize: 11.5,
    color: UI_COLORS.textSecondary,
  },
  cropThumb: {
    width: 46,
    height: 46,
    borderRadius: 11,
    backgroundColor: UI_COLORS.softGreen,
  },

  uploadCard: {
    backgroundColor: UI_COLORS.card,
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: UI_COLORS.border,
    gap: 12,
  },
  dashedDropzone: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#B8CEB0',
    borderRadius: 14,
    paddingVertical: 20,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#FBFDF9',
  },
  dropzoneText: {
    fontSize: 12.5,
    color: UI_COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
  },
  previewWrap: {
    gap: 8,
  },
  previewImage: {
    width: '100%',
    height: 190,
    borderRadius: 14,
    backgroundColor: UI_COLORS.softGreen,
  },
  previewActionRow: {
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'flex-end',
  },
  previewPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: UI_COLORS.softGreen,
  },
  previewPillText: {
    fontSize: 12,
    color: UI_COLORS.primary,
  },
  previewRemovePill: {
    backgroundColor: UI_COLORS.errorBg,
  },
  previewRemoveText: {
    fontSize: 12,
    color: UI_COLORS.errorText,
  },
  photoBtnRow: {
    flexDirection: 'row',
    gap: 10,
  },
  takePhotoBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: UI_COLORS.softGreen,
    borderRadius: 12,
    paddingVertical: 11,
    borderWidth: 1,
    borderColor: '#C5DFB6',
  },
  takePhotoText: {
    fontSize: 13.5,
    color: UI_COLORS.primary,
  },
  uploadPhotoBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: UI_COLORS.card,
    borderRadius: 12,
    paddingVertical: 11,
    borderWidth: 1,
    borderColor: UI_COLORS.border,
  },
  uploadPhotoText: {
    fontSize: 13.5,
    color: UI_COLORS.textPrimary,
  },

  optionalToggle: {
    paddingTop: 2,
    alignSelf: 'flex-start',
  },
  optionalToggleText: {
    fontSize: 12.5,
    color: UI_COLORS.primary,
  },
  optionalFieldsBox: {
    gap: 10,
    paddingTop: 4,
  },

  tipsCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: UI_COLORS.amberBg,
    borderRadius: 15,
    padding: 13,
    borderWidth: 1,
    borderColor: UI_COLORS.amberBorder,
  },
  tipsTitle: {
    fontSize: 13.5,
    color: UI_COLORS.amberText,
  },
  tipsBody: {
    fontSize: 12.5,
    color: '#6B4411',
    lineHeight: 18,
  },

  mainActions: {
    gap: 10,
  },
  primaryCta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    backgroundColor: UI_COLORS.primary,
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  primaryCtaDisabled: {
    opacity: 0.55,
  },
  primaryCtaText: {
    fontSize: 15,
    color: '#FFFFFF',
  },
  secondaryCta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: UI_COLORS.card,
    borderRadius: 14,
    paddingVertical: 13,
    paddingHorizontal: 16,
    borderWidth: 1.2,
    borderColor: UI_COLORS.primary,
  },
  secondaryCtaText: {
    fontSize: 14.5,
    color: UI_COLORS.primary,
  },

  emptyHistText: {
    fontSize: 13,
    color: UI_COLORS.textSecondary,
  },
  histCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF2EC',
  },
  histTitle: {
    fontSize: 13.5,
    color: UI_COLORS.textPrimary,
  },
  histMeta: {
    fontSize: 11.5,
    color: UI_COLORS.textSecondary,
    marginTop: 2,
  },
  delBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: UI_COLORS.errorBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  delText: {
    color: UI_COLORS.errorText,
    fontWeight: '700',
    fontSize: 12,
  },

  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(18, 38, 25, 0.48)',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  modalSheet: {
    width: '100%',
    maxWidth: 680,
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    padding: 18,
    gap: 14,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalTitle: {
    fontSize: 16.5,
    color: UI_COLORS.textPrimary,
  },
  modalClose: {
    fontSize: 14,
    color: UI_COLORS.primary,
  },
  modeToggleRow: {
    flexDirection: 'row',
    gap: 8,
  },
  modePill: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 11,
    backgroundColor: UI_COLORS.softGreen,
    alignItems: 'center',
  },
  modePillActive: {
    backgroundColor: UI_COLORS.primary,
  },
  modePillText: {
    fontSize: 12.5,
    color: UI_COLORS.primary,
  },
  modePillTextActive: {
    color: '#FFFFFF',
  },
  modalSection: {
    gap: 8,
  },
  modalLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modalLabel: {
    fontSize: 13,
    color: UI_COLORS.textSecondary,
  },
  refreshLink: {
    fontSize: 12.5,
    color: UI_COLORS.primary,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  modalChip: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: UI_COLORS.bg,
    borderWidth: 1,
    borderColor: UI_COLORS.border,
  },
  modalChipActive: {
    backgroundColor: UI_COLORS.primary,
    borderColor: UI_COLORS.primary,
  },
  modalChipText: {
    fontSize: 13,
    color: UI_COLORS.textPrimary,
  },
  modalChipTextActive: {
    color: '#FFFFFF',
  },
  cropRowBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: UI_COLORS.border,
    backgroundColor: UI_COLORS.bg,
  },
  cropRowBtnActive: {
    borderColor: UI_COLORS.primary,
    backgroundColor: UI_COLORS.softGreen,
  },
  modalCropThumb: {
    width: 38,
    height: 38,
    borderRadius: 9,
  },
  cropRowTitle: {
    fontSize: 14,
    color: UI_COLORS.textPrimary,
  },
  cropRowSub: {
    fontSize: 12,
    color: UI_COLORS.textSecondary,
  },

  loadingBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(18, 38, 25, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  loadingCard: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 20,
    alignItems: 'center',
    gap: 14,
    borderWidth: 1,
    borderColor: UI_COLORS.border,
  },
  scanFrame: {
    width: 196,
    height: 196,
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: UI_COLORS.softGreen,
    position: 'relative',
  },
  scanImage: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  cornerTL: {
    position: 'absolute',
    top: 10,
    left: 10,
    width: 24,
    height: 24,
    borderTopWidth: 3,
    borderLeftWidth: 3,
    borderColor: '#4ADE80',
    borderTopLeftRadius: 6,
  },
  cornerTR: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 24,
    height: 24,
    borderTopWidth: 3,
    borderRightWidth: 3,
    borderColor: '#4ADE80',
    borderTopRightRadius: 6,
  },
  cornerBL: {
    position: 'absolute',
    bottom: 10,
    left: 10,
    width: 24,
    height: 24,
    borderBottomWidth: 3,
    borderLeftWidth: 3,
    borderColor: '#4ADE80',
    borderBottomLeftRadius: 6,
  },
  cornerBR: {
    position: 'absolute',
    bottom: 10,
    right: 10,
    width: 24,
    height: 24,
    borderBottomWidth: 3,
    borderRightWidth: 3,
    borderColor: '#4ADE80',
    borderBottomRightRadius: 6,
  },
  indeterminateTrack: {
    width: 160,
    height: 5,
    borderRadius: 999,
    backgroundColor: UI_COLORS.softGreen,
    overflow: 'hidden',
  },
  indeterminateBar: {
    width: 68,
    height: 5,
    borderRadius: 999,
    backgroundColor: UI_COLORS.primary,
  },
  loadingSpinnerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  loadingTitle: {
    fontSize: 16,
    color: UI_COLORS.textPrimary,
    textAlign: 'center',
  },
  loadingSubtitle: {
    fontSize: 13,
    color: UI_COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 19,
  },
});
