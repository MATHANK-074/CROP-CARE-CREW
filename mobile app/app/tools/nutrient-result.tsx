import React, { useEffect, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { KrishiBottomNav } from '../../components/navigation/KrishiBottomNav';
import {
  TOOLS_COLORS,
  ToolDisclaimer,
  ToolEmptyState,
  ToolLoadingState,
  ToolPrimaryButton,
  ToolScreenHeader,
  ToolSecondaryButton,
  ToolSectionCard,
} from '../../components/tools/ToolsShared';
import { TOOLS_IMAGES } from '../../data/toolsCatalog';
import { useAuth, useLanguage } from '../../hooks';
import {
  type NutrientAssessmentRecord,
  fetchNutrientAssessmentById,
} from '../../services/nutrientAssessmentService';
import {
  CONFOUNDER_LABELS,
  ONSET_AGE_LABELS,
  PATTERN_LABELS,
  SUPPORT_LABELS,
  getLocalizedCropName,
  getLocalizedMissingEvidence,
  getLocalizedNonNutrientExplanation,
  getLocalizedStatusHeading,
  pickLabel,
} from '../../services/nutrientDisplayLabels';

const DISEASE_SUPPORTED_CROPS = new Set(['tomato', 'potato']);

export default function NutrientResultScreen() {
  const router = useRouter();
  const { assessmentId, imageUri } = useLocalSearchParams<{
    assessmentId?: string;
    imageUri?: string;
  }>();
  const { session } = useAuth();
  const { language } = useLanguage();
  const isTamil = language === 'ta';

  const [record, setRecord] = useState<NutrientAssessmentRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [showRefs, setShowRefs] = useState(false);

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      if (!assessmentId || !session?.user?.id) {
        if (mounted) setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const res = await fetchNutrientAssessmentById({
          token: session.token,
          userId: session.user.id,
          assessmentId,
        });
        if (mounted) setRecord(res);
      } finally {
        if (mounted) setLoading(false);
      }
    };
    load();
    return () => {
      mounted = false;
    };
  }, [assessmentId, session?.token, session?.user?.id]);

  const primaryCand = record?.possibleConditions?.[0] || null;
  const localizedCrop = getLocalizedCropName(record?.cropId || record?.cropNameSnapshot, isTamil);
  const statusHeading = record
    ? getLocalizedStatusHeading(record.assessmentStatus, primaryCand?.nutrientId, isTamil)
    : '';
  const missingLines = record ? getLocalizedMissingEvidence(record, isTamil) : [];
  const hasFarmLink = Boolean(record?.farmId && record?.cultivationCycleId);
  const isDiseaseCheckSupported = Boolean(
    record && DISEASE_SUPPORTED_CROPS.has((record.cropId || '').toLowerCase())
  );

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <ToolScreenHeader
        title={isTamil ? 'ஆய்வு முடிவு' : 'Assessment Result'}
        subtitle={localizedCrop || undefined}
        fallbackRoute="/tools/nutrient-detection"
        isTamil={isTamil}
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {loading ? (
          <ToolLoadingState
            message={isTamil ? 'முடிவு ஏற்றப்படுகிறது...' : 'Loading assessment...'}
          />
        ) : !record ? (
          <ToolEmptyState
            title={isTamil ? 'ஆய்வு முடிவு கிடைக்கவில்லை' : 'Assessment Not Found'}
            body={
              isTamil
                ? 'புதிய சத்துக் குறைபாடு ஆய்வைத் தொடங்கவும்.'
                : 'Start a new nutrient deficiency assessment.'
            }
            isTamil={isTamil}
          />
        ) : (
          <>
            {/* Crop Header Card */}
            <View style={styles.cropHeaderCard}>
              <Image
                source={
                  imageUri
                    ? { uri: imageUri }
                    : record.photoReference
                      ? { uri: record.photoReference }
                      : TOOLS_IMAGES['nutrient-deficiency']
                }
                style={styles.cropThumb}
                contentFit="cover"
              />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[styles.cropTitle, isTamil && styles.tamilText]}>
                  {localizedCrop}
                </Text>
                {record.farmName ? (
                  <Text style={[styles.cropMeta, isTamil && styles.tamilText]}>
                    {record.farmName}
                  </Text>
                ) : null}
              </View>
            </View>

            {/* Assessment Status Card (Soft Amber for uncertain / possible / non-nutrient — never green) */}
            <View style={styles.amberStatusCard}>
              <Text style={[styles.amberStatusTitle, isTamil && styles.tamilText]}>
                {statusHeading}
              </Text>
              {record.assessmentStatus === 'POSSIBLE_NON_NUTRIENT_STRESS' ? (
                <Text style={[styles.bodyLine, isTamil && styles.tamilText]}>
                  {getLocalizedNonNutrientExplanation(record.confounders || [], isTamil)}
                </Text>
              ) : record.assessmentStatus === 'UNSUPPORTED_CROP' ? (
                <Text style={[styles.bodyLine, isTamil && styles.tamilText]}>
                  {isTamil
                    ? 'தற்போது தக்காளி, உருளைக்கிழங்கு, வெங்காயம், பூண்டு, கேரட் மற்றும் மஞ்சள் ஆகிய பயிர்களுக்கு மட்டுமே ஆய்வு உள்ளது.'
                    : 'Nutrient assessment is currently available for Tomato, Potato, Onion, Garlic, Carrot, and Turmeric.'}
                </Text>
              ) : null}

              {record.possibleConditions.length > 0 ? (
                <View style={styles.causeList}>
                  {record.possibleConditions.map((c) => (
                    <Text key={c.ruleId} style={[styles.causeItem, isTamil && styles.tamilText]}>
                      • {isTamil ? c.nameTa : c.nameEn}
                    </Text>
                  ))}
                </View>
              ) : null}
            </View>

            {/* Reported Symptoms (Localized from identifiers) */}
            <ToolSectionCard
              title={isTamil ? 'பதிவு செய்த அறிகுறிகள்' : 'Reported Symptoms'}
              isTamil={isTamil}
            >
              <Text style={[styles.bodyLine, isTamil && styles.tamilText]}>
                • {isTamil ? 'இலை வயது: ' : 'Leaf Age: '}
                {pickLabel(ONSET_AGE_LABELS, record.onsetAge, isTamil)}
              </Text>
              {record.patterns?.length > 0 ? (
                <Text style={[styles.bodyLine, isTamil && styles.tamilText]}>
                  • {isTamil ? 'அறிகுறி: ' : 'Patterns: '}
                  {record.patterns.map((p) => pickLabel(PATTERN_LABELS, p, isTamil)).join(', ')}
                </Text>
              ) : null}
              {record.support?.length > 0 ? (
                <Text style={[styles.bodyLine, isTamil && styles.tamilText]}>
                  • {isTamil ? 'கூடுதல் மாற்றம்: ' : 'Additional: '}
                  {record.support.map((s) => pickLabel(SUPPORT_LABELS, s, isTamil)).join(', ')}
                </Text>
              ) : null}
              {record.confounders?.length > 0 ? (
                <Text style={[styles.bodyLine, isTamil && styles.tamilText]}>
                  • {isTamil ? 'களச் சூழல்: ' : 'Field Conditions: '}
                  {record.confounders.map((c) => pickLabel(CONFOUNDER_LABELS, c, isTamil)).join(', ')}
                </Text>
              ) : null}
            </ToolSectionCard>

            {/* Missing Information (Neutral card) */}
            {missingLines.length > 0 ? (
              <View style={styles.neutralBox}>
                <Text style={[styles.neutralTitle, isTamil && styles.tamilText]}>
                  {isTamil ? 'மேலும் தேவைப்படும் தகவல்கள்' : 'Missing Information'}
                </Text>
                {missingLines.map((m, idx) => (
                  <Text key={idx} style={[styles.bodyLine, isTamil && styles.tamilText]}>
                    • {m}
                  </Text>
                ))}
              </View>
            ) : null}

            {/* Optional Soil Evidence (Separate) */}
            {record.soilEvidence?.valid ? (
              <ToolSectionCard
                title={isTamil ? 'மண் பரிசோதனை விவரம்' : 'Soil Test Evidence'}
                isTamil={isTamil}
              >
                <Text style={[styles.bodyLine, isTamil && styles.tamilText]}>
                  {isTamil ? 'மாதிரி தேதி: ' : 'Sample Date: '}
                  {record.soilEvidence.sampleDate || '—'} ({record.soilEvidence.unitSystem})
                </Text>
                {record.soilEvidence.labInterpretation ? (
                  <Text style={[styles.bodyLine, isTamil && styles.tamilText]}>
                    {record.soilEvidence.labInterpretation}
                  </Text>
                ) : null}
              </ToolSectionCard>
            ) : null}

            {/* Recommended Next Steps (Green general guidance) */}
            <View style={styles.greenGuidanceCard}>
              <Text style={[styles.greenGuidanceTitle, isTamil && styles.tamilText]}>
                {isTamil ? 'பரிந்துரைக்கப்பட்ட அடுத்த படிகள்' : 'Recommended Next Steps'}
              </Text>
              <Text style={[styles.bodyLine, isTamil && styles.tamilText]}>
                {record.assessmentStatus === 'POSSIBLE_NON_NUTRIENT_STRESS'
                  ? isTamil
                    ? 'முதலில் செடியின் வேர், நீர்ப்பாசனம் மற்றும் பூச்சி/நோய் அறிகுறிகளை வயலில் நேரில் ஆய்வு செய்யவும். சத்துக் குறைபாடு உறுதிசெய்யப்படும் வரை உரமிட வேண்டாம்.'
                    : 'Inspect roots, field moisture, and pest/disease signs first before considering any fertilizer change.'
                  : isTamil
                    ? record.guidanceSnapshot?.ta ||
                      'சத்து நிலையை உறுதிப்படுத்த மண் அல்லது இலைத் திசுப் பரிசோதனை செய்து வேளாண் அலுவலரின் ஆலோசனை பெறவும்.'
                    : record.guidanceSnapshot?.en ||
                      'Confirm nutrient status through appropriate soil or tissue testing before corrective fertilization.'}
              </Text>
            </View>

            {/* Conditional Action Buttons by Assessment Outcome */}
            <View style={{ gap: 8 }}>
              {(record.assessmentStatus === 'POSSIBLE_DEFICIENCY' ||
                record.assessmentStatus === 'MULTIPLE_POSSIBLE_CONDITIONS') ? (
                <>
                  <ToolPrimaryButton
                    label={isTamil ? 'உர வழிகாட்டியைப் பார்' : 'View Fertilizer Guidance'}
                    onPress={() =>
                      router.push({
                        pathname: '/tools/fertilizer-recommendation',
                        params: {
                          cropName: record.cropNameSnapshot,
                          growthStage: record.growthStage || '',
                          nutrientHint: primaryCand?.nutrientId || '',
                        },
                      } as never)
                    }
                    isTamil={isTamil}
                  />
                  <ToolSecondaryButton
                    label={isTamil ? 'மண் ஆரோக்கியத்தைச் சரிபார்' : 'Check Soil Health'}
                    onPress={() => router.push('/tools/soil-health' as never)}
                    isTamil={isTamil}
                  />
                  {hasFarmLink ? (
                    <ToolSecondaryButton
                      label={isTamil ? 'மீட்புக் கண்காணிப்பைத் தொடங்கு' : 'Start Recovery Monitoring'}
                      onPress={() =>
                        router.push({
                          pathname: '/tools/recovery-create',
                          params: {
                            cropId: record.cropId,
                            cropName: record.cropNameSnapshot,
                            conditionId: primaryCand?.ruleId || 'nutrient_observation',
                            conditionName: statusHeading,
                            sourceType: 'manual',
                            conditionVerificationStatus: 'unverified_monitoring',
                            imageUrl: imageUri || record.photoReference || '',
                          },
                        } as never)
                      }
                      isTamil={isTamil}
                    />
                  ) : null}
                </>
              ) : null}

              {record.assessmentStatus === 'POSSIBLE_NON_NUTRIENT_STRESS' ? (
                <>
                  {hasFarmLink ? (
                    <ToolPrimaryButton
                      label={isTamil ? 'மீட்புக் கண்காணிப்பைத் தொடங்கு' : 'Start Recovery Monitoring'}
                      onPress={() =>
                        router.push({
                          pathname: '/tools/recovery-create',
                          params: {
                            cropId: record.cropId,
                            cropName: record.cropNameSnapshot,
                            conditionId: 'non_nutrient_stress',
                            conditionName: statusHeading,
                            sourceType: 'manual',
                            conditionVerificationStatus: 'unverified_monitoring',
                            imageUrl: imageUri || record.photoReference || '',
                          },
                        } as never)
                      }
                      isTamil={isTamil}
                    />
                  ) : null}
                  {record.suggestDiseaseCheck && isDiseaseCheckSupported ? (
                    <ToolSecondaryButton
                      label={isTamil ? 'பயிர் நோயைச் சரிபார்' : 'Check for Crop Disease'}
                      onPress={() => router.push('/tools/disease-prediction' as never)}
                      isTamil={isTamil}
                    />
                  ) : null}
                  <ToolSecondaryButton
                    label={isTamil ? 'அறிகுறிகளை மீண்டும் ஆய்வு செய்' : 'Reassess Symptoms'}
                    onPress={() => router.push('/tools/nutrient-detection' as never)}
                    isTamil={isTamil}
                  />
                </>
              ) : null}

              {(record.assessmentStatus === 'INSUFFICIENT_EVIDENCE' ||
                record.assessmentStatus === 'CONFLICTING_SYMPTOMS') ? (
                <>
                  <ToolPrimaryButton
                    label={isTamil ? 'அறிகுறிகளை மீண்டும் சரிபார்' : 'Review Symptoms'}
                    onPress={() => router.push('/tools/nutrient-detection' as never)}
                    isTamil={isTamil}
                  />
                  <ToolSecondaryButton
                    label={isTamil ? 'மண் ஆரோக்கியத்தைச் சரிபார்' : 'Check Soil Health'}
                    onPress={() => router.push('/tools/soil-health' as never)}
                    isTamil={isTamil}
                  />
                  <ToolSecondaryButton
                    label={isTamil ? 'பயிரை மீண்டும் ஆய்வு செய்' : 'Reassess Crop'}
                    onPress={() => router.push('/tools/nutrient-detection' as never)}
                    isTamil={isTamil}
                  />
                </>
              ) : null}

              {record.assessmentStatus === 'UNSUPPORTED_CROP' ? (
                <ToolPrimaryButton
                  label={isTamil ? 'வேறொரு பயிரைத் தேர்ந்தெடு' : 'Select Another Crop'}
                  onPress={() => router.push('/tools/nutrient-detection' as never)}
                  isTamil={isTamil}
                />
              ) : null}
            </View>

            {/* Small Collapsed Advisory References */}
            {record.sourceReferences && record.sourceReferences.length > 0 ? (
              <View style={styles.accordionCard}>
                <Pressable
                  onPress={() => setShowRefs((p) => !p)}
                  style={styles.accordionHeader}
                >
                  <Text style={[styles.accordionTitle, isTamil && styles.tamilText]}>
                    {isTamil ? 'ஆலோசனை ஆதாரங்கள்' : 'Advisory References'}
                  </Text>
                  <Text style={styles.note}>{showRefs ? '▲' : '▼'}</Text>
                </Pressable>
                {showRefs ? (
                  <View style={styles.accordionBody}>
                    {record.sourceReferences.map((s, idx) => (
                      <Pressable
                        key={idx}
                        onPress={() => s.url && Linking.openURL(s.url).catch(() => {})}
                      >
                        <Text style={[styles.note, isTamil && styles.tamilText]}>
                          • {s.publisher || 'Reference'}: {s.title || s.url}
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
                  ? 'காட்சி அறிகுறிகள் மட்டுமே சத்துக் குறைபாட்டை உறுதிசெய்யாது. மண் பரிசோதனைக்குப் பிறகே உரம் இடவும்.'
                  : 'Visual symptom assessment does not replace soil or tissue testing. Confirm before applying corrective fertilizer.'
              }
              isTamil={isTamil}
            />
          </>
        )}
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
  cropHeaderCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: TOOLS_COLORS.border,
    padding: 12,
  },
  cropThumb: { width: 56, height: 56, borderRadius: 12, backgroundColor: '#EDF6E5' },
  cropTitle: { fontFamily: 'Sora_700Bold', fontSize: 17, color: TOOLS_COLORS.textPrimary },
  cropMeta: { fontFamily: 'Manrope_600SemiBold', fontSize: 12.5, color: TOOLS_COLORS.textSecondary },
  amberStatusCard: {
    backgroundColor: '#FFFBEB',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#FDE68A',
    padding: 14,
    gap: 8,
  },
  amberStatusTitle: { fontFamily: 'Sora_700Bold', fontSize: 15.5, color: '#92400E', lineHeight: 22 },
  causeList: { gap: 4 },
  causeItem: { fontFamily: 'Manrope_700Bold', fontSize: 13.5, color: '#78350F' },
  neutralBox: {
    backgroundColor: '#F1F5F9',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 13,
    gap: 4,
  },
  neutralTitle: { fontFamily: 'Sora_700Bold', fontSize: 13.5, color: '#334155' },
  greenGuidanceCard: {
    backgroundColor: '#EDF6E5',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#CBE0C1',
    padding: 14,
    gap: 6,
  },
  greenGuidanceTitle: { fontFamily: 'Sora_700Bold', fontSize: 14.5, color: '#194E32' },
  bodyLine: { fontFamily: 'Manrope_500Medium', fontSize: 13, lineHeight: 19, color: TOOLS_COLORS.textPrimary },
  note: { fontFamily: 'Manrope_500Medium', fontSize: 12, color: TOOLS_COLORS.textSecondary },
  accordionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: TOOLS_COLORS.border,
    overflow: 'hidden',
  },
  accordionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 13,
  },
  accordionTitle: { fontFamily: 'Sora_700Bold', fontSize: 13.5, color: TOOLS_COLORS.textPrimary },
  accordionBody: { paddingHorizontal: 13, paddingBottom: 12, gap: 5 },
});
