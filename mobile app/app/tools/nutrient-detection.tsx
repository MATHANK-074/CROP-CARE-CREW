import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { KrishiBottomNav } from '../../components/navigation/KrishiBottomNav';
import { ActiveFarmCropSelector } from '../../components/tools/ActiveFarmCropSelector';
import {
  TOOLS_COLORS,
  ToolAvailabilityNotice,
  ToolImagePicker,
  ToolInputField,
  ToolPrimaryButton,
  ToolScreenHeader,
  ToolSecondaryButton,
  ToolSectionCard,
  ToolSelectField,
} from '../../components/tools/ToolsShared';
import { TOOLS_IMAGES } from '../../data/toolsCatalog';
import { useActiveFarmCrops } from '../../hooks/useActiveFarmCrops';
import { useAuth, useLanguage } from '../../hooks';
import {
  FALLBACK_NUTRIENT_QUESTIONS,
  type NutrientQuestion,
  SUPPORTED_NUTRIENT_CROPS,
  fetchNutrientQuestions,
  submitNutrientAssessment,
} from '../../services/nutrientAssessmentService';
import {
  CONFOUNDER_LABELS,
  ONSET_AGE_LABELS,
  PATTERN_LABELS,
  SUPPORT_LABELS,
  getLocalizedCropName,
  pickLabel,
} from '../../services/nutrientDisplayLabels';

const FOREST_GREEN = '#194E32';

export default function NutrientDetectionScreen() {
  const router = useRouter();
  const { session } = useAuth();
  const { language, t } = useLanguage();
  const isTamil = language === 'ta';
  const tt = t.tools;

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
    refresh,
  } = useActiveFarmCrops();

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [useStandalone, setUseStandalone] = useState(false);
  const [standaloneCrop, setStandaloneCrop] = useState<string>('tomato');
  const [questions, setQuestions] = useState<NutrientQuestion[]>(FALLBACK_NUTRIENT_QUESTIONS);
  const [cropSupported, setCropSupported] = useState(true);

  const [onsetAge, setOnsetAge] = useState<string>('');
  const [patterns, setPatterns] = useState<string[]>([]);
  const [support, setSupport] = useState<string[]>([]);
  const [confounders, setConfounders] = useState<string[]>([]);
  const [notes, setNotes] = useState('');
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const idempRef = useRef<string | null>(null);

  const activeCropName = useStandalone
    ? SUPPORTED_NUTRIENT_CROPS.find((c) => c.id === standaloneCrop)?.en || standaloneCrop
    : selectedCrop?.cropName || '';

  const localizedCropName = getLocalizedCropName(
    useStandalone ? standaloneCrop : activeCropName,
    isTamil
  );

  const selectedFarmName = useMemo(() => {
    if (useStandalone) return isTamil ? 'தனிப் பயிர் ஆய்வு' : 'Standalone Check';
    const f = farms.find((item) => item.farmId === (selectedCrop?.farmId || activeFarmId));
    return f?.name || (isTamil ? 'பண்ணை பயிர்' : 'Selected Farm');
  }, [activeFarmId, farms, isTamil, selectedCrop?.farmId, useStandalone]);

  useEffect(() => {
    if (!activeCropName) return;
    fetchNutrientQuestions(session?.token, activeCropName).then((res) => {
      setCropSupported(res.supported);
      setQuestions(res.questions);
    });
  }, [activeCropName, session?.token]);

  const toggleMulti = (list: string[], setList: (v: string[]) => void, id: string) => {
    if (id === 'none' || id === 'unknown' || id === 'none_observed') {
      setList(list.includes(id) ? [] : [id]);
      return;
    }
    const cleaned = list.filter((x) => x !== 'none' && x !== 'unknown' && x !== 'none_observed');
    setList(cleaned.includes(id) ? cleaned.filter((x) => x !== id) : [...cleaned, id]);
  };

  const pickImage = async (fromCamera: boolean) => {
    const perm = fromCamera
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return;
    const res = fromCamera
      ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.75 })
      : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.75 });
    if (!res.canceled && res.assets[0]) {
      setImageUri(res.assets[0].uri);
    }
  };

  const handleAssess = async () => {
    if (submitting || !session?.user?.id || !activeCropName) return;
    setSubmitting(true);
    setErrMsg(null);
    if (!idempRef.current) {
      idempRef.current = `nut-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    }
    try {
      const res = await submitNutrientAssessment({
        token: session.token,
        userId: session.user.id,
        payload: {
          farmId: !useStandalone && selectedCrop ? selectedCrop.farmId : null,
          cultivationCycleId: !useStandalone && selectedCrop ? selectedCrop.cycleId : null,
          cropId: useStandalone ? standaloneCrop : activeCropName.toLowerCase(),
          cropName: activeCropName,
          growthStage: !useStandalone && selectedCrop ? selectedCrop.stageLabel : '',
          onsetAge: onsetAge || 'unknown',
          patterns,
          support,
          confounders,
          notes: notes.trim(),
          photoReference: imageUri,
          idempotencyKey: idempRef.current,
        },
      });
      if (res.ok && res.assessment) {
        idempRef.current = null;
        router.push({
          pathname: '/tools/nutrient-result',
          params: { assessmentId: res.assessment.assessmentId, imageUri: imageUri || '' },
        } as never);
        return;
      }
      setErrMsg(
        res.queuedOffline
          ? isTamil
            ? 'உங்கள் பதிவுகள் சாதனத்தில் சேமிக்கப்பட்டன. இணையம் கிடைத்தவுடன் ஆய்வு செய்யவும்.'
            : 'Observations saved locally. Connect to the internet to run assessment.'
          : res.message ||
              (isTamil
                ? 'மதிப்பீட்டை முடிக்க முடியவில்லை. மீண்டும் முயற்சிக்கவும்.'
                : 'Unable to complete nutrient assessment.')
      );
    } finally {
      setSubmitting(false);
    }
  };

  const qOnset = questions.find((q) => q.id === 'onsetAge') || FALLBACK_NUTRIENT_QUESTIONS[0];
  const qPatterns = questions.find((q) => q.id === 'patterns') || FALLBACK_NUTRIENT_QUESTIONS[1];
  const qSupport = questions.find((q) => q.id === 'support') || FALLBACK_NUTRIENT_QUESTIONS[2];
  const qConfounders = questions.find((q) => q.id === 'confounders') || FALLBACK_NUTRIENT_QUESTIONS[3];

  const stepTitles = isTamil
    ? ['1. பயிர்', '2. இலை', '3. விவரம்', '4. ஆய்வு']
    : ['1. Crop', '2. Leaves', '3. Details', '4. Review'];

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <ToolScreenHeader
        title={isTamil ? 'சத்துக் குறைபாடு ஆய்வு' : 'Nutrient Assessment'}
        subtitle={
          isTamil
            ? 'இலை அறிகுறி அடிப்படையிலான ஆய்வு'
            : 'Leaf symptom & soil check'
        }
        fallbackRoute="/tools"
        isTamil={isTamil}
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.compactSafety, isTamil && styles.tamilText]}>
          {isTamil
            ? 'இலை அறிகுறிகள் மட்டுமே சத்துக் குறைபாட்டை உறுதிசெய்யாது. உரமிடும் முன் மண் அல்லது திசுப் பரிசோதனை செய்யவும்.'
            : 'Visual clues alone do not confirm a deficiency. Confirm with soil or tissue testing before changing fertilizer.'}
        </Text>

        {/* Segmented Step Indicator */}
        <View style={styles.stepRow}>
          {stepTitles.map((lbl, idx) => {
            const sNum = (idx + 1) as 1 | 2 | 3 | 4;
            const active = step === sNum;
            return (
              <Pressable
                key={lbl}
                onPress={() => setStep(sNum)}
                style={[styles.stepPill, active && styles.stepPillActive]}
              >
                <Text
                  style={[
                    styles.stepPillText,
                    active && styles.stepPillTextActive,
                    isTamil && styles.tamilText,
                  ]}
                  numberOfLines={1}
                >
                  {lbl}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {step === 1 ? (
          <ToolSectionCard
            title={isTamil ? 'படி 1: பயிரைத் தேர்ந்தெடுக்கவும்' : 'Step 1: Select Crop'}
            isTamil={isTamil}
          >
            <View style={styles.modeRow}>
              <Pressable
                onPress={() => setUseStandalone(false)}
                style={[styles.modeBtn, !useStandalone && styles.modeBtnActive]}
              >
                <Text
                  style={[
                    styles.modeBtnText,
                    !useStandalone && styles.modeBtnTextActive,
                    isTamil && styles.tamilText,
                  ]}
                >
                  {isTamil ? 'பண்ணை பயிர்' : 'Farm Crop'}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setUseStandalone(true)}
                style={[styles.modeBtn, useStandalone && styles.modeBtnActive]}
              >
                <Text
                  style={[
                    styles.modeBtnText,
                    useStandalone && styles.modeBtnTextActive,
                    isTamil && styles.tamilText,
                  ]}
                >
                  {isTamil ? 'தனிப் பயிர்' : 'Standalone Crop'}
                </Text>
              </Pressable>
            </View>

            {!useStandalone ? (
              <ActiveFarmCropSelector
                farms={farms}
                activeFarmId={activeFarmId}
                onSelectFarm={selectFarm}
                activeCrops={activeCrops}
                selectedCycleId={selectedCycleId}
                onSelectCrop={setSelectedCycleId}
                isLoading={isLoading}
                error={error}
                onRetry={refresh}
                isTamil={isTamil}
              />
            ) : (
              <>
                <ToolSelectField
                  label={isTamil ? 'ஆதரிக்கப்படும் பயிர்' : 'Supported Crop'}
                  options={SUPPORTED_NUTRIENT_CROPS.map((c) => ({
                    id: c.id,
                    label: isTamil ? c.ta : c.en,
                  }))}
                  selected={standaloneCrop}
                  onSelect={setStandaloneCrop}
                  isTamil={isTamil}
                />
                <Text style={[styles.noteText, isTamil && styles.tamilText]}>
                  {isTamil
                    ? 'குறிப்பு: பண்ணையுடன் இணைக்கப்பட்ட ஆய்வுகள் மட்டுமே மீட்புத் திட்டங்களை உருவாக்கும்.'
                    : 'Note: Only farm-linked assessments can create farm-specific recovery plans.'}
                </Text>
              </>
            )}

            {activeCropName && !cropSupported ? (
              <ToolAvailabilityNotice
                title={isTamil ? 'ஆதரிக்கப்படாத பயிர்' : 'Crop Not Supported Yet'}
                body={
                  isTamil
                    ? 'தற்போது தக்காளி, உருளைக்கிழங்கு, வெங்காயம், பூண்டு, கேரட் மற்றும் மஞ்சள் ஆகியவை ஆதரிக்கப்படுகின்றன.'
                    : 'Currently supported crops: Tomato, Potato, Onion, Garlic, Carrot, and Turmeric.'
                }
                isTamil={isTamil}
              />
            ) : null}

            <ToolPrimaryButton
              label={isTamil ? 'அடுத்தது: இலை நிலை →' : 'Next: Leaf Condition →'}
              onPress={() => setStep(2)}
              disabled={!activeCropName}
              isTamil={isTamil}
            />
          </ToolSectionCard>
        ) : null}

        {step === 2 ? (
          <ToolSectionCard
            title={isTamil ? 'படி 2: இலை நிலை & அறிகுறிகள்' : 'Step 2: Leaf Condition'}
            isTamil={isTamil}
          >
            <Text style={[styles.qPrompt, isTamil && styles.tamilText]}>
              {isTamil ? qOnset.prompt.ta : qOnset.prompt.en}
            </Text>
            <View style={styles.optionList}>
              {qOnset.options.map((opt) => {
                const sel = onsetAge === opt.id;
                return (
                  <Pressable
                    key={opt.id}
                    onPress={() => setOnsetAge(opt.id)}
                    style={[styles.optCard, sel && styles.optCardActive]}
                  >
                    <Text
                      style={[
                        styles.optText,
                        sel && styles.optTextActive,
                        isTamil && styles.tamilText,
                      ]}
                    >
                      {isTamil ? opt.label.ta : opt.label.en}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={[styles.qPrompt, { marginTop: 10 }, isTamil && styles.tamilText]}>
              {isTamil ? qPatterns.prompt.ta : qPatterns.prompt.en}
            </Text>
            <View style={styles.optionList}>
              {qPatterns.options.map((opt) => {
                const sel = patterns.includes(opt.id);
                return (
                  <Pressable
                    key={opt.id}
                    onPress={() => toggleMulti(patterns, setPatterns, opt.id)}
                    style={[styles.optCard, sel && styles.optCardActive]}
                  >
                    <Text
                      style={[
                        styles.optText,
                        sel && styles.optTextActive,
                        isTamil && styles.tamilText,
                      ]}
                    >
                      {sel ? '☑ ' : '☐ '}
                      {isTamil ? opt.label.ta : opt.label.en}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.navRow}>
              <View style={{ flex: 1 }}>
                <ToolSecondaryButton
                  label={isTamil ? '← முந்தையது' : '← Back'}
                  onPress={() => setStep(1)}
                  isTamil={isTamil}
                />
              </View>
              <View style={{ flex: 1 }}>
                <ToolPrimaryButton
                  label={isTamil ? 'அடுத்தது →' : 'Next →'}
                  onPress={() => setStep(3)}
                  isTamil={isTamil}
                />
              </View>
            </View>
          </ToolSectionCard>
        ) : null}

        {step === 3 ? (
          <ToolSectionCard
            title={isTamil ? 'படி 3: கூடுதல் தகவல்கள்' : 'Step 3: Additional Observations'}
            isTamil={isTamil}
          >
            <Text style={[styles.qPrompt, isTamil && styles.tamilText]}>
              {isTamil ? qSupport.prompt.ta : qSupport.prompt.en}
            </Text>
            <View style={styles.optionList}>
              {qSupport.options.map((opt) => {
                const sel = support.includes(opt.id);
                return (
                  <Pressable
                    key={opt.id}
                    onPress={() => toggleMulti(support, setSupport, opt.id)}
                    style={[styles.optCard, sel && styles.optCardActive]}
                  >
                    <Text
                      style={[
                        styles.optText,
                        sel && styles.optTextActive,
                        isTamil && styles.tamilText,
                      ]}
                    >
                      {sel ? '☑ ' : '☐ '}
                      {isTamil ? opt.label.ta : opt.label.en}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={[styles.qPrompt, { marginTop: 10 }, isTamil && styles.tamilText]}>
              {isTamil ? qConfounders.prompt.ta : qConfounders.prompt.en}
            </Text>
            <View style={styles.optionList}>
              {qConfounders.options.map((opt) => {
                const sel = confounders.includes(opt.id);
                return (
                  <Pressable
                    key={opt.id}
                    onPress={() => toggleMulti(confounders, setConfounders, opt.id)}
                    style={[styles.optCard, sel && styles.optCardActive]}
                  >
                    <Text
                      style={[
                        styles.optText,
                        sel && styles.optTextActive,
                        isTamil && styles.tamilText,
                      ]}
                    >
                      {sel ? '☑ ' : '☐ '}
                      {isTamil ? opt.label.ta : opt.label.en}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <ToolInputField
              label={isTamil ? 'குறிப்புகள் (விருப்பம்)' : 'Additional Notes (Optional)'}
              value={notes}
              onChangeText={setNotes}
              isTamil={isTamil}
            />

            <Text style={[styles.noteText, isTamil && styles.tamilText]}>
              {isTamil
                ? 'விருப்ப இலைப் படம் (பதிவுக்காக மட்டுமே; AI ஊட்டச்சத்து ஆய்வு அல்ல):'
                : 'Optional leaf photo (saved as observation record only; not analyzed by AI):'}
            </Text>
            <ToolImagePicker
              imageUri={imageUri}
              onPickCamera={() => pickImage(true)}
              onPickGallery={() => pickImage(false)}
              onRemove={() => setImageUri(null)}
              cameraLabel={tt.cameraBtn}
              galleryLabel={tt.galleryBtn}
              replaceLabel={tt.replaceBtn}
              removeLabel={tt.removeBtn}
              isTamil={isTamil}
            />

            <View style={styles.navRow}>
              <View style={{ flex: 1 }}>
                <ToolSecondaryButton
                  label={isTamil ? '← முந்தையது' : '← Back'}
                  onPress={() => setStep(2)}
                  isTamil={isTamil}
                />
              </View>
              <View style={{ flex: 1 }}>
                <ToolPrimaryButton
                  label={isTamil ? 'அடுத்தது →' : 'Next →'}
                  onPress={() => setStep(4)}
                  isTamil={isTamil}
                />
              </View>
            </View>
          </ToolSectionCard>
        ) : null}

        {step === 4 ? (
          <ToolSectionCard
            title={isTamil ? 'படி 4: சரிபார்த்து ஆய்வு செய்க' : 'Step 4: Review & Assess'}
            isTamil={isTamil}
          >
            {/* Clean Crop & Farm Header Card */}
            <View style={styles.reviewHeader}>
              <Image
                source={imageUri ? { uri: imageUri } : TOOLS_IMAGES['nutrient-deficiency']}
                style={styles.reviewThumb}
                contentFit="cover"
              />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[styles.reviewCrop, isTamil && styles.tamilText]}>
                  {localizedCropName}
                </Text>
                <Text style={[styles.noteText, isTamil && styles.tamilText]}>
                  {selectedFarmName}
                </Text>
              </View>
            </View>

            <View style={styles.reviewBlock}>
              <Text style={[styles.reviewLabel, isTamil && styles.tamilText]}>
                {isTamil ? 'பாதிக்கப்பட்ட இலைகள்:' : 'Affected Leaves:'}
              </Text>
              <View style={styles.chipWrap}>
                <View style={styles.chip}>
                  <Text style={[styles.chipText, isTamil && styles.tamilText]}>
                    {pickLabel(ONSET_AGE_LABELS, onsetAge || 'unknown', isTamil)}
                  </Text>
                </View>
              </View>
            </View>

            <View style={styles.reviewBlock}>
              <Text style={[styles.reviewLabel, isTamil && styles.tamilText]}>
                {isTamil ? 'கண்டறியப்பட்ட அறிகுறிகள்:' : 'Reported Symptoms:'}
              </Text>
              <View style={styles.chipWrap}>
                {patterns.length > 0 ? (
                  patterns.map((pid) => (
                    <View key={pid} style={styles.chip}>
                      <Text style={[styles.chipText, isTamil && styles.tamilText]}>
                        {pickLabel(PATTERN_LABELS, pid, isTamil)}
                      </Text>
                    </View>
                  ))
                ) : (
                  <Text style={[styles.noteText, isTamil && styles.tamilText]}>
                    {isTamil ? 'தேர்ந்தெடுக்கப்படவில்லை' : 'None selected'}
                  </Text>
                )}
              </View>
            </View>

            <View style={styles.reviewBlock}>
              <Text style={[styles.reviewLabel, isTamil && styles.tamilText]}>
                {isTamil ? 'கூடுதல் மாற்றங்கள்:' : 'Additional Observations:'}
              </Text>
              <View style={styles.chipWrap}>
                {support.length > 0 ? (
                  support.map((sid) => (
                    <View key={sid} style={styles.chip}>
                      <Text style={[styles.chipText, isTamil && styles.tamilText]}>
                        {pickLabel(SUPPORT_LABELS, sid, isTamil)}
                      </Text>
                    </View>
                  ))
                ) : (
                  <Text style={[styles.noteText, isTamil && styles.tamilText]}>
                    {isTamil ? 'தேர்ந்தெடுக்கப்படவில்லை' : 'None selected'}
                  </Text>
                )}
              </View>
            </View>

            <View style={styles.reviewBlock}>
              <Text style={[styles.reviewLabel, isTamil && styles.tamilText]}>
                {isTamil ? 'களச் சூழல் காரணிகள்:' : 'Field Conditions:'}
              </Text>
              <View style={styles.chipWrap}>
                {confounders.length > 0 ? (
                  confounders.map((cid) => (
                    <View key={cid} style={styles.chip}>
                      <Text style={[styles.chipText, isTamil && styles.tamilText]}>
                        {pickLabel(CONFOUNDER_LABELS, cid, isTamil)}
                      </Text>
                    </View>
                  ))
                ) : (
                  <Text style={[styles.noteText, isTamil && styles.tamilText]}>
                    {isTamil ? 'குறிப்பிடவில்லை' : 'Not specified'}
                  </Text>
                )}
              </View>
            </View>

            {errMsg ? <Text style={[styles.errText, isTamil && styles.tamilText]}>{errMsg}</Text> : null}

            <View style={{ gap: 8, marginTop: 6 }}>
              <ToolPrimaryButton
                label={
                  submitting
                    ? isTamil
                      ? 'ஆய்வு செய்கிறது...'
                      : 'Checking...'
                    : isTamil
                      ? 'சத்து நிலையைச் சரிபார்'
                      : 'Check Nutrient Health'
                }
                onPress={handleAssess}
                disabled={submitting || !activeCropName}
                isTamil={isTamil}
              />
              <ToolSecondaryButton
                label={isTamil ? '← பதில்களைத் திருத்து' : '← Edit'}
                onPress={() => setStep(2)}
                isTamil={isTamil}
              />
            </View>
          </ToolSectionCard>
        ) : null}
      </ScrollView>

      <KrishiBottomNav activeTab="tools" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: TOOLS_COLORS.bg },
  scroll: { flex: 1 },
  content: { padding: 16, paddingBottom: 120, gap: 12 },
  tamilText: { fontFamily: 'NotoSansTamil_400Regular' },
  compactSafety: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 12.5,
    lineHeight: 18,
    color: TOOLS_COLORS.textSecondary,
    backgroundColor: '#EDF6E5',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  stepRow: { flexDirection: 'row', gap: 6 },
  stepPill: {
    flex: 1,
    minHeight: 38,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: TOOLS_COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  stepPillActive: {
    backgroundColor: FOREST_GREEN,
    borderColor: FOREST_GREEN,
  },
  stepPillText: { fontFamily: 'Manrope_600SemiBold', fontSize: 11.5, color: TOOLS_COLORS.textPrimary },
  stepPillTextActive: { color: '#FFFFFF' },
  modeRow: { flexDirection: 'row', gap: 8 },
  modeBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: TOOLS_COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  modeBtnActive: { backgroundColor: '#EDF6E5', borderColor: FOREST_GREEN },
  modeBtnText: { fontFamily: 'Manrope_600SemiBold', fontSize: 13, color: TOOLS_COLORS.textSecondary },
  modeBtnTextActive: { color: FOREST_GREEN },
  qPrompt: { fontFamily: 'Sora_700Bold', fontSize: 14, color: TOOLS_COLORS.textPrimary },
  optionList: { gap: 7 },
  optCard: {
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: TOOLS_COLORS.border,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 10,
    justifyContent: 'center',
  },
  optCardActive: { backgroundColor: '#EDF6E5', borderColor: FOREST_GREEN },
  optText: { fontFamily: 'Manrope_500Medium', fontSize: 13, color: TOOLS_COLORS.textPrimary, lineHeight: 18 },
  optTextActive: { fontFamily: 'Manrope_700Bold', color: FOREST_GREEN },
  navRow: { flexDirection: 'row', gap: 10, marginTop: 8 },
  noteText: { fontFamily: 'Manrope_500Medium', fontSize: 12, color: TOOLS_COLORS.textSecondary },
  reviewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#F7F9F5',
    borderRadius: 14,
    padding: 10,
    borderWidth: 1,
    borderColor: TOOLS_COLORS.border,
  },
  reviewThumb: { width: 52, height: 52, borderRadius: 12, backgroundColor: '#EDF6E5' },
  reviewCrop: { fontFamily: 'Sora_700Bold', fontSize: 16, color: TOOLS_COLORS.textPrimary },
  reviewBlock: { gap: 5 },
  reviewLabel: { fontFamily: 'Manrope_700Bold', fontSize: 12.5, color: TOOLS_COLORS.textSecondary },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    backgroundColor: '#EDF6E5',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#CBE0C1',
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  chipText: { fontFamily: 'Manrope_600SemiBold', fontSize: 12, color: '#142A10' },
  errText: { fontFamily: 'Manrope_600SemiBold', fontSize: 13, color: TOOLS_COLORS.errorText },
});
