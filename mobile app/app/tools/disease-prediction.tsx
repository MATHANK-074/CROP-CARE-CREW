import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { KrishiBottomNav } from '../../components/navigation/KrishiBottomNav';
import { ActiveFarmCropSelector } from '../../components/tools/ActiveFarmCropSelector';
import {
  TOOLS_COLORS,
  ToolAvailabilityNotice,
  ToolErrorState,
  ToolImagePicker,
  ToolInputField,
  ToolLoadingState,
  ToolOfflineNotice,
  ToolPrimaryButton,
  ToolScreenHeader,
  ToolSecondaryButton,
  ToolSectionCard,
  ToolSelectField,
} from '../../components/tools/ToolsShared';
import { TOOLS_IMAGES } from '../../data/toolsCatalog';
import { useActiveFarmCrops } from '../../hooks/useActiveFarmCrops';
import { useFarmWeather } from '../../hooks/useFarmWeather';
import { useAuth, useLanguage } from '../../hooks';
import {
  MESABO_DEFAULT_CROPS,
  type MesaboSupportedCropMeta,
  fetchSupportedDiseaseCrops,
  getFriendlyDiseaseErrorMessage,
  isCropAiScanSupported,
  isCropInDiseaseV3Scope,
  submitCropDiseasePrediction,
} from '../../services/toolsDiseaseService';
import { saveAdvisoryItem } from '../../services/toolsStorageService';

const PLANT_PARTS = [
  { id: 'leaf', en: 'Leaf', ta: 'இலை' },
  { id: 'stem', en: 'Stem / Collar', ta: 'தண்டு' },
  { id: 'fruit', en: 'Fruit / Pod', ta: 'காய்' },
  { id: 'root', en: 'Root / Rhizome', ta: 'வேர் / கிழங்கு' },
] as const;

export default function DiseasePredictionScreen() {
  const router = useRouter();
  const { session } = useAuth();
  const { language, t } = useLanguage();
  const isTamil = language === 'ta';
  const tt = t.tools;

  const { isOnline } = useFarmWeather();
  const {
    farms,
    activeFarmId,
    selectFarm,
    activeCrops,
    selectedCycleId,
    setSelectedCycleId,
    selectedCrop,
    isLoading,
    error,
    isFromCache,
    refresh,
  } = useActiveFarmCrops();

  const [supportedCrops, setSupportedCrops] = useState<MesaboSupportedCropMeta[]>(MESABO_DEFAULT_CROPS);
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [showAdditionalDetails, setShowAdditionalDetails] = useState(false);
  const [affectedPlantPart, setAffectedPlantPart] = useState<string>('');
  const [symptomDescription, setSymptomDescription] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [offlineDraftSaved, setOfflineDraftSaved] = useState(false);
  const idempotencyKeyRef = useRef<string | null>(null);

  useEffect(() => {
    let mounted = true;
    fetchSupportedDiseaseCrops(session?.token).then((res) => {
      if (!mounted) return;
      setSupportedCrops(res.crops);
    });
    return () => {
      mounted = false;
    };
  }, [session?.token]);

  const supportedCropIds = useMemo(
    () => new Set(supportedCrops.map((c) => c.cropId)),
    [supportedCrops]
  );

  const v3ActiveCrops = useMemo(
    () => activeCrops.filter((c) => isCropInDiseaseV3Scope(c.cropName, supportedCropIds)),
    [activeCrops, supportedCropIds]
  );

  const selectedCropSupported = useMemo(
    () => (selectedCrop ? isCropAiScanSupported(selectedCrop.cropName, supportedCropIds) : false),
    [selectedCrop, supportedCropIds]
  );

  const resetSubmissionState = () => {
    idempotencyKeyRef.current = null;
    setOfflineDraftSaved(false);
    setErrorMsg(null);
  };

  const pickFromCamera = async () => {
    setErrorMsg(null);
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      setErrorMsg(
        isTamil ? 'கேமரா அனுமதி மறுக்கப்பட்டது.' : 'Camera permission was not granted.'
      );
      return;
    }
    const res = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      quality: 0.75,
    });
    if (!res.canceled && res.assets[0]) {
      const asset = res.assets[0];
      if (asset.fileSize && asset.fileSize > 10 * 1024 * 1024) {
        setErrorMsg(
          isTamil
            ? 'படம் 10 MB-க்கு குறைவாக இருக்க வேண்டும்.'
            : 'Image must be smaller than 10 MB.'
        );
        return;
      }
      setImageUri(asset.uri);
      resetSubmissionState();
    }
  };

  const pickFromGallery = async () => {
    setErrorMsg(null);
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      setErrorMsg(
        isTamil
          ? 'படத்தொகுப்பு அனுமதி மறுக்கப்பட்டது.'
          : 'Photo library permission was not granted.'
      );
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.75,
    });
    if (!res.canceled && res.assets[0]) {
      const asset = res.assets[0];
      if (asset.fileSize && asset.fileSize > 10 * 1024 * 1024) {
        setErrorMsg(
          isTamil
            ? 'படம் 10 MB-க்கு குறைவாக இருக்க வேண்டும்.'
            : 'Image must be smaller than 10 MB.'
        );
        return;
      }
      setImageUri(asset.uri);
      resetSubmissionState();
    }
  };

  const canAnalyze = useMemo(
    () => Boolean(selectedCrop && selectedCropSupported && imageUri && !isAnalyzing),
    [imageUri, isAnalyzing, selectedCrop, selectedCropSupported]
  );

  const handleAnalyze = async () => {
    if (isAnalyzing) return;
    if (!selectedCrop) {
      setErrorMsg(
        isTamil
          ? 'முதலில் உங்கள் பண்ணையின் செயலில் உள்ள பயிரைத் தேர்ந்தெடுக்கவும்.'
          : 'Please select an active crop from your farm first.'
      );
      return;
    }
    if (!imageUri) {
      setErrorMsg(
        isTamil
          ? 'பரிசோதிக்க முதலில் பயிர் படத்தை எடுக்கவும் அல்லது பதிவேற்றவும்.'
          : 'Please take or upload a crop photo first.'
      );
      return;
    }

    if (!isOnline) {
      if (session?.user?.id) {
        await saveAdvisoryItem(session.user.id, {
          id: `offline-scan-${selectedCrop.cycleId}-${Date.now()}`,
          category: 'disease',
          title: isTamil
            ? `ஆஃப்லைன் பயிர் வரைவு — ${selectedCrop.cropNameTa}`
            : `Offline Crop Scan Draft — ${selectedCrop.cropName}`,
          subtitle: selectedCrop.stageLabel || '',
          summary:
            symptomDescription.trim() ||
            (isTamil
              ? 'இணைய இணைப்பு கிடைத்தவுடன் AI பரிசோதனை செய்யவும்.'
              : 'Prepared offline. Run AI analysis once connected.'),
          route: '/tools/disease-prediction',
        });
      }
      setOfflineDraftSaved(true);
      return;
    }

    if (!session?.token || !session.user?.id) {
      setErrorMsg(
        isTamil
          ? 'நோய் பரிசோதனைக்கு மீண்டும் உள்நுழையவும்.'
          : 'Please sign in again to analyze crop diseases.'
      );
      return;
    }

    setErrorMsg(null);
    setOfflineDraftSaved(false);
    setIsAnalyzing(true);

    if (!idempotencyKeyRef.current) {
      idempotencyKeyRef.current = `scan-${selectedCrop.cycleId}-${Date.now()}-${Math.random()
        .toString(36)
        .slice(2, 8)}`;
    }

    try {
      const response = await submitCropDiseasePrediction({
        token: session.token,
        userId: session.user.id,
        farmId: selectedCrop.farmId,
        cultivationId: selectedCrop.cycleId,
        imageUri,
        language: isTamil ? 'ta' : 'en',
        affectedPlantPart: affectedPlantPart || undefined,
        symptomDescription: symptomDescription.trim() || undefined,
        idempotencyKey: idempotencyKeyRef.current,
      });

      if (response.result?.diagnosisId) {
        idempotencyKeyRef.current = null;
        router.push({
          pathname: '/tools/disease-result',
          params: {
            diagnosisId: response.result.diagnosisId,
            imageUri,
          },
        } as never);
        return;
      }

      setErrorMsg(
        getFriendlyDiseaseErrorMessage(
          response.errorCode,
          isTamil,
          response.message
        )
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ToolScreenHeader
        title={isTamil ? 'பயிர் நோய் கணிப்பு' : 'Crop Disease Prediction'}
        subtitle={
          isTamil
            ? 'பண்ணை பயிர் படப் பரிசோதனை'
            : 'Farm-connected crop photo screening'
        }
        isTamil={isTamil}
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.bannerWrap}>
          <Image
            source={TOOLS_IMAGES['disease-prediction']}
            style={styles.bannerBg}
            contentFit="cover"
          />
          <LinearGradient
            colors={['rgba(16,61,35,0.88)', 'rgba(16,61,35,0.52)', 'rgba(16,61,35,0.20)']}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={styles.bannerBg}
          />
          <View style={styles.bannerContent}>
            <Text style={[styles.bannerTitle, isTamil && styles.tamilText]}>
              {isTamil
                ? 'உங்கள் பயிரை விரைவாகப் பரிசோதிக்கவும்'
                : 'Scan Your Active Farm Crop'}
            </Text>
            <Text style={[styles.bannerSub, isTamil && styles.tamilText]}>
              {isTamil
                ? 'செயலில் உள்ள பயிரைத் தேர்ந்தெடுத்து பாதிக்கப்பட்ட பகுதியின் தெளிவான படத்தைப் பதிவேற்றவும்.'
                : 'Select your active crop and upload a clear photo of visible crop damage.'}
            </Text>
          </View>
        </View>

        {!isOnline || isFromCache ? (
          <ToolOfflineNotice
            title={isTamil ? 'ஆஃப்லைன் / சேமிக்கப்பட்ட தரவு' : 'Offline Cached Crop Data'}
            body={
              isTamil
                ? 'இணையம் இல்லாதபோதும் பண்ணை பயிரைத் தேர்ந்தெடுத்து படத்தைத் தயார் செய்யலாம். நேரடி AI கணிப்புக்கு இணைய இணைப்பு தேவை.'
                : 'You can select your cached crop and prepare a photo offline. AI analysis requires an internet connection.'
            }
            isTamil={isTamil}
          />
        ) : null}

        <ToolSectionCard
          title={isTamil ? 'உங்கள் பயிரைத் தேர்ந்தெடுக்கவும்' : 'Select Your Crop'}
          isTamil={isTamil}
        >
          <ActiveFarmCropSelector
            farms={farms}
            activeFarmId={activeFarmId}
            onSelectFarm={(id) => {
              selectFarm(id);
              resetSubmissionState();
            }}
            activeCrops={v3ActiveCrops}
            selectedCycleId={selectedCycleId}
            onSelectCrop={(cycleId) => {
              setSelectedCycleId(cycleId);
              resetSubmissionState();
            }}
            isLoading={isLoading}
            error={error}
            onRetry={refresh}
            isTamil={isTamil}
          />
          {activeCrops.length > 0 && v3ActiveCrops.length === 0 ? (
            <ToolAvailabilityNotice
              title={isTamil ? 'பொருத்தமான நோய் பரிசோதனைப் பயிர் இல்லை' : 'No Mesabo-Supported Crops on This Farm'}
              body={
                isTamil
                  ? 'தற்போதைய உள்ளூர் Mesabo மாதிரி 14 பயிர்களை மட்டுமே ஆதரிக்கிறது (தக்காளி, உருளைக்கிழங்கு, மக்காச்சோளம், திராட்சை, ஆப்பிள் போன்றவை).'
                  : 'The local Mesabo ResNet-50 screening model currently covers 14 crops (including Tomato, Potato, Corn, Grape, Apple, Peach, Bell Pepper, and Squash).'
              }
              isTamil={isTamil}
            />
          ) : null}
        </ToolSectionCard>

        {!isOnline && selectedCrop && !selectedCropSupported ? (
          <ToolAvailabilityNotice
            title={
              isTamil
                ? 'ஆஃப்லைன் நிலை — இணையம் தேவை'
                : 'Offline — Internet Needed for This Crop'
            }
            body={
              isTamil
                ? 'இந்தப் பயிருக்கு உள்ளூர் ஆஃப்லைன் மாதிரி இல்லை. Gemini AI பகுப்பாய்வுக்கு இணைய இணைப்பு தேவை.'
                : 'Local offline fallback is not available for this crop. Connect to the internet to run Gemini AI screening.'
            }
            isTamil={isTamil}
          />
        ) : null}

        {activeCrops.length > 0 ? (
          <>
            <ToolSectionCard
              title={isTamil ? 'பயிர் படத்தைப் பதிவேற்றவும்' : 'Upload Crop Photo'}
              isTamil={isTamil}
            >
              <Text style={[styles.photoGuidance, isTamil && styles.tamilText]}>
                {isTamil
                  ? 'பாதிக்கப்பட்ட இலை, தண்டு, காய் அல்லது பிற பயிர் சேதத்தின் தெளிவான படத்தை எடுக்கவும்.'
                  : 'Take a clear photo of the affected leaf, stem, fruit or other visible crop damage.'}
              </Text>
              <ToolImagePicker
                imageUri={imageUri}
                onPickCamera={pickFromCamera}
                onPickGallery={pickFromGallery}
                onRemove={() => {
                  setImageUri(null);
                  resetSubmissionState();
                }}
                cameraLabel={tt.cameraBtn}
                galleryLabel={tt.galleryBtn}
                replaceLabel={tt.replaceBtn}
                removeLabel={tt.removeBtn}
                isTamil={isTamil}
              />
            </ToolSectionCard>

            <View style={styles.accordionCard}>
              <Pressable
                onPress={() => setShowAdditionalDetails((prev) => !prev)}
                style={styles.accordionHeader}
                accessibilityRole="button"
              >
                <Text style={[styles.accordionTitle, isTamil && styles.tamilText]}>
                  {isTamil
                    ? 'கூடுதல் விவரங்கள் (விருப்பம்)'
                    : 'Additional Details (Optional)'}
                </Text>
                <Text style={styles.accordionChevron}>
                  {showAdditionalDetails ? '▲' : '▼'}
                </Text>
              </Pressable>

              {showAdditionalDetails ? (
                <View style={styles.accordionBody}>
                  <ToolSelectField
                    label={isTamil ? 'பாதிக்கப்பட்ட பகுதி' : 'Affected Plant Part'}
                    options={PLANT_PARTS.map((p) => ({
                      id: p.id,
                      label: isTamil ? p.ta : p.en,
                    }))}
                    selected={affectedPlantPart}
                    onSelect={setAffectedPlantPart}
                    isTamil={isTamil}
                  />
                  <ToolInputField
                    label={isTamil ? 'அறிகுறிகள்' : 'Symptom Description'}
                    value={symptomDescription}
                    onChangeText={setSymptomDescription}
                    placeholder={
                      isTamil
                        ? 'புள்ளிகள், மஞ்சள் நிறம் அல்லது வாடல்...'
                        : 'Spots, yellowing, or wilting...'
                    }
                    multiline
                    isTamil={isTamil}
                  />
                </View>
              ) : null}
            </View>
          </>
        ) : null}

        {isAnalyzing ? (
          <ToolLoadingState
            message={
              isTamil
                ? 'பயிர் படம் ஆய்வு செய்யப்படுகிறது...'
                : 'Analyzing crop photograph with local AI model...'
            }
          />
        ) : null}

        {errorMsg ? (
          <ToolErrorState title={errorMsg} body="" isTamil={isTamil} />
        ) : null}

        {offlineDraftSaved ? (
          <ToolAvailabilityNotice
            title={isTamil ? 'ஆஃப்லைன் வரைவு சேமிக்கப்பட்டது' : 'Offline Draft Saved'}
            body={
              isTamil
                ? 'AI நோய் பகுப்பாய்வுக்கு இணைய இணைப்பு தேவை. இணையம் கிடைத்தவுடன் மீண்டும் முயற்சிக்கவும்.'
                : 'AI analysis requires a connection. Your scan note was saved locally; retry when online.'
            }
            isTamil={isTamil}
          />
        ) : null}

        {activeCrops.length > 0 ? (
          <ToolPrimaryButton
            label={
              isAnalyzing
                ? isTamil
                  ? 'ஆய்வு செய்கிறது...'
                  : 'Analyzing...'
                : errorMsg
                  ? isTamil
                    ? 'மீண்டும் முயற்சிக்கவும்'
                    : 'Retry Analysis'
                  : isTamil
                    ? 'பயிர் நோயை ஆய்வு செய்'
                    : 'Analyze Crop Disease'
            }
            onPress={handleAnalyze}
            disabled={!canAnalyze}
            isTamil={isTamil}
          />
        ) : null}

        <ToolSecondaryButton
          label={tt.predictionHistoryBtn}
          onPress={() => router.push('/tools/prediction-history' as never)}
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
  content: { padding: 16, paddingBottom: 100, gap: 14 },
  bannerWrap: {
    borderRadius: 16,
    overflow: 'hidden',
    minHeight: 112,
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#CFE6BF',
  },
  bannerBg: { ...StyleSheet.absoluteFill },
  bannerContent: { padding: 16, gap: 4, maxWidth: '88%' },
  bannerTitle: {
    fontFamily: 'Sora_700Bold',
    fontSize: 16,
    color: TOOLS_COLORS.white,
  },
  bannerSub: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 12.5,
    lineHeight: 18,
    color: 'rgba(255,255,255,0.92)',
  },
  photoGuidance: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 12.5,
    color: TOOLS_COLORS.textSecondary,
    lineHeight: 18,
  },
  accordionCard: {
    backgroundColor: TOOLS_COLORS.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: TOOLS_COLORS.border,
    overflow: 'hidden',
  },
  accordionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 14,
    minHeight: 48,
  },
  accordionTitle: {
    fontFamily: 'Sora_700Bold',
    fontSize: 14,
    color: TOOLS_COLORS.textPrimary,
  },
  accordionChevron: {
    fontSize: 12,
    color: TOOLS_COLORS.primary,
    fontWeight: '700',
  },
  accordionBody: {
    paddingHorizontal: 14,
    paddingBottom: 14,
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: '#EEF2EC',
    paddingTop: 12,
  },
  errorWrap: { gap: 10 },
  tamilText: { fontFamily: 'NotoSansTamil_500Medium' },
});
