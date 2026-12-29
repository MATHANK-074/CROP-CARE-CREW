import React, { useEffect, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { KrishiBottomNav } from '../../components/navigation/KrishiBottomNav';
import {
  TOOLS_COLORS,
  ToolAvailabilityNotice,
  ToolDisclaimer,
  ToolEmptyState,
  ToolErrorState,
  ToolLoadingState,
  ToolPrimaryButton,
  ToolScreenHeader,
  ToolSecondaryButton,
  ToolSectionCard,
} from '../../components/tools/ToolsShared';
import { useAuth, useLanguage } from '../../hooks';
import {
  fetchDiseasePredictionById,
  fetchSymptomQuestions,
  submitSymptomAssessment,
  type SymptomQuestionItem,
} from '../../services/toolsDiseaseService';
import type { DiseaseDiagnosisRecord } from '../../types/tools';

export default function DiseaseResultScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    diagnosisId?: string;
    imageUri?: string;
  }>();
  const { session } = useAuth();
  const { language } = useLanguage();
  const isTamil = language === 'ta';

  const [record, setRecord] = useState<DiseaseDiagnosisRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [showTechnicalDetails, setShowTechnicalDetails] = useState(false);
  const [showAdvisoryReferences, setShowAdvisoryReferences] = useState(false);
  const [showQuestionnaire, setShowQuestionnaire] = useState(false);
  const [questions, setQuestions] = useState<SymptomQuestionItem[]>([]);
  const [stepIdx, setStepIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, 'yes' | 'no' | 'not_sure'>>({});
  const [submittingSymptoms, setSubmittingSymptoms] = useState(false);
  const [symptomError, setSymptomError] = useState<string | null>(null);

  const handleStartQuestionnaire = async () => {
    if (!record || !session?.token) return;
    setSymptomError(null);
    const qRes = await fetchSymptomQuestions({ token: session.token, crop: record.cropId });
    if (qRes.eligible && qRes.questions.length > 0) {
      setQuestions(qRes.questions);
      setStepIdx(0);
      setShowQuestionnaire(true);
    } else {
      setSymptomError(
        isTamil
          ? 'இந்தப் பயிருக்கு அறிகுறி கேள்விகள் தற்போது கிடைக்கவில்லை.'
          : 'Symptom questions are currently unavailable for this crop.'
      );
    }
  };

  const handleSubmitSymptoms = async () => {
    if (!record || !session?.token || !session?.user?.id || submittingSymptoms) return;
    setSubmittingSymptoms(true);
    setSymptomError(null);
    try {
      const submissionKey = `sym-${record.diagnosisId}-${Date.now()}`;
      const res = await submitSymptomAssessment({
        token: session.token,
        userId: session.user.id,
        diagnosisId: record.diagnosisId,
        answers,
        language: isTamil ? 'ta' : 'en',
        submissionKey,
      });
      if (res.ok && res.result) {
        setRecord(res.result);
        setShowQuestionnaire(false);
      } else {
        setSymptomError(res.message || 'Unable to save symptom assessment.');
      }
    } finally {
      setSubmittingSymptoms(false);
    }
  };

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      if (!params.diagnosisId || !session?.token || !session.user?.id) {
        if (mounted) setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const res = await fetchDiseasePredictionById({
          token: session.token,
          userId: session.user.id,
          diagnosisId: params.diagnosisId,
        });
        if (mounted) setRecord(res);
      } finally {
        if (mounted) setLoading(false);
      }
    };
    load();
    const handleStartRecoveryPlan = () => {
    if (!record) return;
    const symCand = record.symptomAssessment?.supportedCandidates?.[0];
    const sourceType = symCand
      ? 'symptom_assessment'
      : isConfidentPrediction
        ? 'disease_scan'
        : 'disease_scan';
    const conditionVerificationStatus = symCand
      ? 'symptom_assisted_suspected'
      : isConfidentPrediction
        ? 'ai_screened_suspected'
        : 'unverified_monitoring';
    const conditionId =
      symCand?.diseaseId ||
      record.canonicalDiseaseId ||
      (isConfidentPrediction ? record.predictedDisease || 'suspected_condition' : 'unverified_monitoring');
    const conditionName =
      (symCand ? (isTamil ? symCand.canonicalNameTa : symCand.canonicalNameEn) : displayDiseaseName) ||
      (isTamil ? 'பயிர் ஆரோக்கிய கண்காணிப்பு' : 'Crop Health Monitoring');

    router.push({
      pathname: '/tools/recovery-create',
      params: {
        diagnosisId: record.diagnosisId,
        cropId: record.cropId,
        cropName: record.cropName,
        conditionId,
        conditionName,
        sourceType,
        conditionVerificationStatus,
        imageUrl: params.imageUri || record.imageUrl || '',
      },
    } as never);
  };

  const canStartRecovery = Boolean(
    record &&
      status !== 'invalid_image' &&
      status !== 'unsupported_crop' &&
      record.uncertaintyReason !== 'LOW_IMAGE_QUALITY' &&
      record.decisionReason !== 'LOW_IMAGE_QUALITY'
  );

  return () => {
      mounted = false;
    };
  }, [params.diagnosisId, session?.token, session?.user?.id]);

  const status = record?.predictionStatus;
  const isHealthy = status === 'healthy' || status === 'no_obvious_disease';
  const isDiseaseFound = status === 'success' || status === 'possible_disease';
  const isConfidentPrediction = isHealthy || isDiseaseFound;

  const advisory = record?.advisory || null;
  const bi = record?.bilingualAnalysis || null;
  const isGemini = record?.provider === 'gemini';

  const formatCleanDiseaseLabel = (rawLabel?: string | null) => {
    if (!rawLabel) return '';
    const part = rawLabel.includes('___') ? rawLabel.split('___')[1] : rawLabel;
    return part.replace(/_/g, ' ').replace(/\s+/g, ' ').trim();
  };

  const displayDiseaseName = isHealthy
    ? isTamil
      ? 'AI மூலம் வெளிப்படையான நோய் எதுவும் கண்டறியப்படவில்லை.'
      : 'No obvious disease detected by AI.'
    : (isTamil ? bi?.diseaseName?.ta || advisory?.diseaseInformation?.tamilName : bi?.diseaseName?.en || advisory?.diseaseInformation?.canonicalName) ||
      (record?.crossCropMappingApplied
        ? isTamil
          ? `சந்தேகிக்கப்படும் ${formatCleanDiseaseLabel(record?.candidateDisease || record?.predictedDisease)}`
          : `Suspected ${formatCleanDiseaseLabel(record?.candidateDisease || record?.predictedDisease)}`
        : formatCleanDiseaseLabel(record?.predictedDisease)) ||
      '';

  const visibleSymptomsList = isTamil
    ? bi?.visibleSymptoms?.ta?.length
      ? bi.visibleSymptoms.ta
      : bi?.visibleSymptoms?.en || []
    : bi?.visibleSymptoms?.en || [];

  const nextStepsList = isTamil
    ? bi?.recommendedNextSteps?.ta?.length
      ? bi.recommendedNextSteps.ta
      : bi?.recommendedNextSteps?.en || []
    : bi?.recommendedNextSteps?.en || [];

  const isSymptomEligible = Boolean(
    record &&
      (record.symptomVerificationEligible !== undefined
        ? record.symptomVerificationEligible
        : (record.cropId === 'potato' || record.cropId === 'tomato') &&
          (status === 'uncertain' || status === 'inconclusive' || status === 'crop_mismatch') &&
          record.uncertaintyReason !== 'LOW_IMAGE_QUALITY' &&
          record.decisionReason !== 'LOW_IMAGE_QUALITY')
  );

  const certaintyLabel = (() => {
    const c = record?.assessmentCertainty || bi?.assessmentCertainty;
    if (!c) return null;
    if (c === 'high') return isTamil ? 'உயர் நிலை (பூர்வாங்கம்)' : 'High (Preliminary)';
    if (c === 'medium') return isTamil ? 'நடுத்தர நிலை' : 'Medium';
    return isTamil ? 'குறைந்த நிலை' : 'Low';
  })();

  const handleStartRecoveryPlan = () => {
    if (!record) return;
    const symCand = record.symptomAssessment?.supportedCandidates?.[0];
    const sourceType = symCand
      ? 'symptom_assessment'
      : isConfidentPrediction
        ? 'disease_scan'
        : 'disease_scan';
    const conditionVerificationStatus = symCand
      ? 'symptom_assisted_suspected'
      : isConfidentPrediction
        ? 'ai_screened_suspected'
        : 'unverified_monitoring';
    const conditionId =
      symCand?.diseaseId ||
      record.canonicalDiseaseId ||
      (isConfidentPrediction ? record.predictedDisease || 'suspected_condition' : 'unverified_monitoring');
    const conditionName =
      (symCand ? (isTamil ? symCand.canonicalNameTa : symCand.canonicalNameEn) : displayDiseaseName) ||
      (isTamil ? 'பயிர் ஆரோக்கிய கண்காணிப்பு' : 'Crop Health Monitoring');

    router.push({
      pathname: '/tools/recovery-create',
      params: {
        diagnosisId: record.diagnosisId,
        cropId: record.cropId,
        cropName: record.cropName,
        conditionId,
        conditionName,
        sourceType,
        conditionVerificationStatus,
        imageUrl: params.imageUri || record.imageUrl || '',
      },
    } as never);
  };

  const canStartRecovery = Boolean(
    record &&
      status !== 'invalid_image' &&
      status !== 'unsupported_crop' &&
      record.uncertaintyReason !== 'LOW_IMAGE_QUALITY' &&
      record.decisionReason !== 'LOW_IMAGE_QUALITY'
  );

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <ToolScreenHeader
        title={isTamil ? 'நோய் பரிசோதனை முடிவு' : 'Disease Prediction Result'}
        subtitle={record?.cropName || undefined}
        fallbackRoute="/tools/disease-prediction"
        isTamil={isTamil}
      />

      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        {params.imageUri ? (
          <Image source={{ uri: params.imageUri }} style={styles.img} contentFit="cover" />
        ) : null}

        {loading ? (
          <ToolLoadingState
            message={
              isTamil ? 'முடிவு ஏற்றப்படுகிறது...' : 'Loading diagnosis result...'
            }
          />
        ) : !record ? (
          <ToolEmptyState
            title={isTamil ? 'முடிவு கிடைக்கவில்லை' : 'Diagnosis Result Not Found'}
            body={
              isTamil
                ? 'புதிய பயிர் படத்தை ஸ்கேன் செய்யவும் அல்லது வரலாற்றைப் பார்க்கவும்.'
                : 'Scan an active crop photograph or open an item from Prediction History.'
            }
            isTamil={isTamil}
          />
        ) : !isConfidentPrediction ? (
          <>
            <ToolSectionCard
              title={
                isTamil
                  ? 'நோயை நம்பகமாக அடையாளம் காண முடியவில்லை'
                  : 'Unable to identify the disease reliably'
              }
              isTamil={isTamil}
            >
              <Text style={styles.metaLine}>
                {isTamil ? 'தேர்ந்தெடுக்கப்பட்ட பயிர்: ' : 'Selected Crop: '}
                {record.cropName}
                {record.cropStage ? ` (${record.cropStage})` : ''}
              </Text>
              <Text style={styles.bodyLine}>
                {status === 'unsupported_crop'
                  ? isTamil
                    ? 'இந்தப் பயிருக்கு தற்போது AI நோய் ஸ்கேன் வசதி இல்லை. அறிகுறிகளைப் பதிவு செய்யலாம் அல்லது வேளாண் நிபுணரை அணுகலாம்.'
                    : 'Disease scanning is not currently available for this crop. You can record the symptoms or consult an agricultural expert.'
                  : record.uncertaintyReason === 'LOW_IMAGE_QUALITY' ||
                      record.decisionReason === 'LOW_IMAGE_QUALITY'
                    ? isTamil
                      ? 'படம் மிகவும் இருட்டாகவோ, அதிக வெளிச்சமாகவோ அல்லது மங்கலாகவோ உள்ளது. இயற்கை வெளிச்சத்தில் தெளிவான இலைப் படத்தை மீண்டும் எடுக்கவும்.'
                      : 'The photo is too dark, overexposed, or blurry. Please retake a clear photo of the leaf in natural daylight.'
                    : record.decisionReason === 'INSUFFICIENT_DISEASE_EVIDENCE' ||
                        record.decisionReason === 'AMBIGUOUS_OR_CONFLICTING_EVIDENCE'
                      ? isTamil
                        ? 'படத்தின் அடிப்படையில் மட்டும் நோயை உறுதியாக அடையாளம் காண முடியவில்லை. கீழே உள்ள அறிகுறி கேள்விகளுக்குப் பதிலளிக்கலாம் அல்லது தெளிவான படத்தைப் பதிவேற்றலாம்.'
                        : 'Image evidence alone is not strong enough to identify the disease reliably. Answer a few symptom questions below or upload a clearer photo.'
                      : status === 'crop_mismatch' || record.decisionReason === 'CROP_MISMATCH'
                        ? isTamil
                          ? 'இந்தப் படம் நீங்கள் தேர்ந்தெடுத்த பயிருடன் தெளிவாகப் பொருந்தவில்லை. சரியான பயிரைத் தேர்ந்தெடுத்தீர்களா எனச் சரிபார்த்து தெளிவான இலைப் படத்தை எடுக்கவும்.'
                          : 'This photo does not clearly match your selected crop. Please verify you selected the right crop and upload a clear leaf photo.'
                        : isTamil
                          ? 'நோயை நம்பகமாக அடையாளம் காண முடியவில்லை. தெளிவான படத்தைப் பதிவேற்றவும் அல்லது வேளாண் நிபுணரை அணுகவும்.'
                          : 'Unable to identify the disease reliably. Please upload a clearer image or consult an agricultural expert.'}
              </Text>
            </ToolSectionCard>

            {record.symptomAssessment ? (
              <ToolSectionCard
                title={
                  record.symptomAssessment.assessmentStatus === 'symptom_assisted_possible_condition'
                    ? isTamil
                      ? 'அறிகுறி அடிப்படையிலான மதிப்பீடு'
                      : 'Symptom-Assisted Assessment'
                    : isTamil
                      ? 'அறிகுறி மதிப்பீடு: உறுதியற்றது'
                      : 'Symptom Assessment: Inconclusive'
                }
                isTamil={isTamil}
              >
                <Text style={styles.metaLine}>
                  {isTamil ? 'தேர்ந்தெடுக்கப்பட்ட பயிர்: ' : 'Selected Crop: '}
                  {record.cropName}
                </Text>
                {record.symptomAssessment.supportedCandidates.length > 0 ? (
                  record.symptomAssessment.supportedCandidates.map((cand) => (
                    <Text key={cand.diseaseId} style={styles.diseaseTitle}>
                      {isTamil ? cand.canonicalNameTa : cand.canonicalNameEn}
                    </Text>
                  ))
                ) : (
                  <Text style={styles.bodyLine}>
                    {isTamil
                      ? 'அறிகுறிகள் ஒரு குறிப்பிட்ட நோயை உறுதியாகக் காட்டவில்லை.'
                      : 'Observed symptoms did not isolate a single condition.'}
                  </Text>
                )}

                {record.symptomAssessment.matchingSymptoms.length > 0 ? (
                  <View style={styles.tipsBox}>
                    <Text style={styles.tipsTitle}>
                      {isTamil ? 'பொருந்தும் அறிகுறிகள்:' : 'Matching Symptoms:'}
                    </Text>
                    {record.symptomAssessment.matchingSymptoms.map((m) => (
                      <Text key={m.symptomKey} style={styles.tipsItem}>
                        • {isTamil ? m.labelTa : m.labelEn}
                      </Text>
                    ))}
                  </View>
                ) : null}

                {record.symptomAssessment.conflictingSymptoms.length > 0 ||
                record.symptomAssessment.missingObservations.length > 0 ? (
                  <View style={styles.tipsBox}>
                    <Text style={styles.tipsTitle}>
                      {isTamil ? 'முரண்பட்ட / விடுபட்ட தகவல்கள்:' : 'Conflicting or Missing Evidence:'}
                    </Text>
                    {record.symptomAssessment.conflictingSymptoms.map((c) => (
                      <Text key={c.symptomKey} style={styles.tipsItem}>
                        • {isTamil ? c.labelTa : c.labelEn}
                      </Text>
                    ))}
                    {record.symptomAssessment.missingObservations.map((miss, idx) => (
                      <Text key={idx} style={styles.tipsItem}>
                        • {isTamil ? 'தெரியவில்லை: ' : 'Not sure: '}
                        {miss}
                      </Text>
                    ))}
                  </View>
                ) : null}

                <Text style={styles.bodyLine}>
                  {isTamil
                    ? 'இது AI மற்றும் அறிகுறி அடிப்படையிலான பூர்வாங்க மதிப்பீடு மட்டுமே; ரசாயன சிகிச்சைக்கு முன் வேளாண் அலுவலரிடம் உறுதிப்படுத்தவும்.'
                    : 'This is a preliminary symptom-assisted check only (not a confirmed diagnosis). Confirm with an agricultural officer before chemical treatment.'}
                </Text>
              </ToolSectionCard>
            ) : null}

            {!record.symptomAssessment && isSymptomEligible && !showQuestionnaire ? (
              <ToolSectionCard
                title={
                  isTamil
                    ? 'நோயை அடையாளம் காண உதவி தேவையா?'
                    : 'Need help identifying the disease?'
                }
                isTamil={isTamil}
              >
                <Text style={styles.bodyLine}>
                  {isTamil
                    ? 'பாதிக்கப்பட்ட இலைகள் குறித்த சில எளிய கேள்விகளுக்குப் பதிலளிக்கவும்.'
                    : 'Answer a few questions about the affected leaves.'}
                </Text>
                {symptomError ? <Text style={styles.bodyLine}>{symptomError}</Text> : null}
                <View style={{ gap: 8, marginTop: 8 }}>
                  <ToolPrimaryButton
                    label={isTamil ? 'அறிகுறிகளைச் சரிபார்' : 'Check Symptoms'}
                    onPress={handleStartQuestionnaire}
                    isTamil={isTamil}
                  />
                  <ToolSecondaryButton
                    label={isTamil ? 'மற்றொரு படத்தைப் பதிவேற்று' : 'Upload Another Photo'}
                    onPress={() => router.push('/tools/disease-prediction' as never)}
                    isTamil={isTamil}
                  />
                </View>
              </ToolSectionCard>
            ) : null}

            {showQuestionnaire && questions.length > 0 ? (
              <ToolSectionCard
                title={
                  isTamil
                    ? `கேள்வி ${stepIdx + 1} / ${questions.length}`
                    : `Question ${stepIdx + 1} of ${questions.length}`
                }
                isTamil={isTamil}
              >
                <Text style={styles.bodyLine}>
                  {isTamil ? questions[stepIdx].questionTa : questions[stepIdx].questionEn}
                </Text>
                <View style={{ gap: 8, marginTop: 8 }}>
                  {(['yes', 'no', 'not_sure'] as const).map((opt) => {
                    const selected = answers[questions[stepIdx].questionId] === opt;
                    const optLabel =
                      opt === 'yes'
                        ? isTamil
                          ? 'ஆம்'
                          : 'Yes'
                        : opt === 'no'
                          ? isTamil
                            ? 'இல்லை'
                            : 'No'
                          : isTamil
                            ? 'தெரியவில்லை'
                            : 'Not sure';
                    const handleStartRecoveryPlan = () => {
    if (!record) return;
    const symCand = record.symptomAssessment?.supportedCandidates?.[0];
    const sourceType = symCand
      ? 'symptom_assessment'
      : isConfidentPrediction
        ? 'disease_scan'
        : 'disease_scan';
    const conditionVerificationStatus = symCand
      ? 'symptom_assisted_suspected'
      : isConfidentPrediction
        ? 'ai_screened_suspected'
        : 'unverified_monitoring';
    const conditionId =
      symCand?.diseaseId ||
      record.canonicalDiseaseId ||
      (isConfidentPrediction ? record.predictedDisease || 'suspected_condition' : 'unverified_monitoring');
    const conditionName =
      (symCand ? (isTamil ? symCand.canonicalNameTa : symCand.canonicalNameEn) : displayDiseaseName) ||
      (isTamil ? 'பயிர் ஆரோக்கிய கண்காணிப்பு' : 'Crop Health Monitoring');

    router.push({
      pathname: '/tools/recovery-create',
      params: {
        diagnosisId: record.diagnosisId,
        cropId: record.cropId,
        cropName: record.cropName,
        conditionId,
        conditionName,
        sourceType,
        conditionVerificationStatus,
        imageUrl: params.imageUri || record.imageUrl || '',
      },
    } as never);
  };

  const canStartRecovery = Boolean(
    record &&
      status !== 'invalid_image' &&
      status !== 'unsupported_crop' &&
      record.uncertaintyReason !== 'LOW_IMAGE_QUALITY' &&
      record.decisionReason !== 'LOW_IMAGE_QUALITY'
  );

  return (
                      <Pressable
                        key={opt}
                        onPress={() => {
                          const qid = questions[stepIdx].questionId;
                          setAnswers((prev) => ({ ...prev, [qid]: opt }));
                        }}
                        style={{
                          minHeight: 48,
                          borderRadius: 10,
                          borderWidth: 1.5,
                          borderColor: selected ? TOOLS_COLORS.primary : '#CBE0C1',
                          backgroundColor: selected ? '#EDF6E5' : '#FFFFFF',
                          justifyContent: 'center',
                          paddingHorizontal: 14,
                        }}
                      >
                        <Text
                          style={{
                            fontFamily: 'Manrope_600SemiBold',
                            fontSize: 14,
                            color: '#142A10',
                          }}
                        >
                          {optLabel}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
                {symptomError ? <Text style={styles.bodyLine}>{symptomError}</Text> : null}
                <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
                  <View style={{ flex: 1 }}>
                    <ToolSecondaryButton
                      label={
                        stepIdx === 0
                          ? isTamil
                            ? 'ரத்து செய்'
                            : 'Cancel'
                          : isTamil
                            ? 'முந்தையது'
                            : 'Back'
                      }
                      onPress={() => {
                        if (stepIdx === 0) {
                          setShowQuestionnaire(false);
                        } else {
                          setStepIdx((i) => Math.max(0, i - 1));
                        }
                      }}
                      isTamil={isTamil}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <ToolPrimaryButton
                      label={
                        stepIdx < questions.length - 1
                          ? isTamil
                            ? 'அடுத்தது'
                            : 'Next'
                          : submittingSymptoms
                            ? isTamil
                              ? 'சேமிக்கிறது...'
                              : 'Submitting...'
                            : isTamil
                              ? 'சமர்ப்பி'
                              : 'Submit'
                      }
                      onPress={() => {
                        if (stepIdx < questions.length - 1) {
                          setStepIdx((i) => i + 1);
                        } else {
                          handleSubmitSymptoms();
                        }
                      }}
                      isTamil={isTamil}
                    />
                  </View>
                </View>
              </ToolSectionCard>
            ) : null}

            <ToolSectionCard
              title={isTamil ? 'சிறந்த படத்திற்கான குறிப்புகள்' : 'Photo Tips'}
              isTamil={isTamil}
            >
              <View style={styles.tipsBox}>
                <Text style={styles.tipsItem}>
                  {isTamil
                    ? '• இயற்கை வெளிச்சத்தில் பாதிக்கப்பட்ட இலையைத் தெளிவாக எடுக்கவும்'
                    : '• Capture the affected leaf clearly in natural daylight'}
                </Text>
                <Text style={styles.tipsItem}>
                  {isTamil
                    ? '• இலை குவியமாகவும் அதிக பின்னணி இல்லாமலும் இருக்கட்டும்'
                    : '• Keep the leaf in focus and avoid excessive background'}
                </Text>
              </View>
            </ToolSectionCard>

            <ToolErrorState
              title={
                isTamil
                  ? 'வேளாண் நிபுணர் ஆலோசனை பரிந்துரைக்கப்படுகிறது'
                  : 'Consult Agricultural Expert'
              }
              body={
                isTamil
                  ? 'ரசாயன சிகிச்சை எடுப்பதற்கு முன் அருகிலுள்ள வேளாண் அலுவலரிடம் உறுதிப்படுத்தவும்.'
                  : 'Please consult your local Agricultural Officer before applying any chemical treatment.'
              }
              isTamil={isTamil}
            />

            {canStartRecovery ? (
              <ToolPrimaryButton
                label={isTamil ? 'மீட்புத் திட்டத்தைத் தொடங்கு' : 'Start Recovery Plan'}
                onPress={handleStartRecoveryPlan}
                isTamil={isTamil}
              />
            ) : null}

            <ToolSecondaryButton
              label={isTamil ? 'மீண்டும் படம் எடு' : 'Retake Photo'}
              onPress={() => router.push('/tools/disease-prediction' as never)}
              isTamil={isTamil}
            />
            <ToolSecondaryButton
              label={
                isTamil
                  ? 'பொது பயிர் பராமரிப்பு வழிகாட்டியைப் பார்'
                  : 'View General Crop Care Guidance'
              }
              onPress={() =>
                router.push({
                  pathname: '/tools/disease-recovery',
                  params: {
                    cropId: record.cropId || '',
                    diseaseId: record.canonicalDiseaseId || record.predictedDisease || '',
                    rawModelScore:
                      typeof record.rawModelScore === 'number'
                        ? String(record.rawModelScore)
                        : '',
                    compatibleEvidence:
                      typeof record.compatibleDiseaseEvidence === 'number'
                        ? String(record.compatibleDiseaseEvidence)
                        : '',
                    certainty: record.assessmentCertainty || '',
                  },
                } as never)
              }
              isTamil={isTamil}
            />
          </>
        ) : (
          <>
            <ToolSectionCard
              title={
                isHealthy
                  ? isTamil
                    ? 'ஆரோக்கியமான இலை பரிசோதனை'
                    : 'Healthy Leaf Screening'
                  : isTamil
                    ? 'சாத்தியமான பயிர் நோய்'
                    : 'Possible Crop Condition'
              }
              isTamil={isTamil}
            >
              <Text style={styles.diseaseTitle}>{displayDiseaseName}</Text>

              {bi?.scientificName ? (
                <Text style={styles.scientificSub}>{bi.scientificName}</Text>
              ) : null}

              <Text style={styles.metaLine}>
                {isTamil ? 'பயிர்: ' : 'Selected Crop: '}
                {record.cropName}
                {record.cropStage ? ` (${record.cropStage})` : ''}
              </Text>

              {certaintyLabel ? (
                <Text style={styles.metaLine}>
                  {isTamil ? 'மதிப்பீட்டு உறுதி நிலை: ' : 'Assessment Certainty: '}
                  {certaintyLabel}
                </Text>
              ) : null}
            </ToolSectionCard>

            {isHealthy ? (
              <ToolAvailabilityNotice
                title={isTamil ? 'கண்காணிப்பு குறிப்பு' : 'Screening Note'}
                body={
                  isTamil
                    ? 'ஆரோக்கியமான கணிப்பு பயிரில் நோய் இல்லை என்பதற்கான முழுமையான உத்தரவாதம் அல்ல. தொடர்ந்து வயலைக் கண்காணிக்கவும்.'
                    : 'This screening result does not guarantee the crop is completely disease-free. Continue regular field inspection.'
                }
                isTamil={isTamil}
              />
            ) : null}

            {visibleSymptomsList.length > 0 ? (
              <ToolSectionCard
                title={isTamil ? 'காணப்படும் அறிகுறிகள்' : 'Visible Symptoms'}
                isTamil={isTamil}
              >
                {visibleSymptomsList.map((sym, i) => (
                  <Text key={i} style={styles.bodyLine}>
                    • {sym}
                  </Text>
                ))}
              </ToolSectionCard>
            ) : null}

            {advisory && advisory.knowledgeStatus === 'KNOWLEDGE_AVAILABLE' ? (
              <>
                <ToolSectionCard
                  title={
                    isTamil
                      ? 'சரிபார்க்கப்பட்ட மீட்பு & தடுப்பு வழிகாட்டுதல்'
                      : 'Verified Recovery & Prevention Guidance'
                  }
                  isTamil={isTamil}
                >
                  {advisory.diseaseInformation?.causalOrganism ? (
                    <Text style={styles.bodyLine}>
                      {isTamil ? 'காரணி: ' : 'Causal Organism: '}
                      {advisory.diseaseInformation.causalOrganism} (
                      {advisory.diseaseInformation.diseaseType})
                    </Text>
                  ) : null}
                  {advisory.symptoms ? (
                    <Text style={styles.bodyLine}>
                      {isTamil ? 'அறிகுறிகள்: ' : 'Symptoms: '}
                      {advisory.symptoms}
                    </Text>
                  ) : null}
                  {advisory.prevention ? (
                    <Text style={styles.bodyLine}>
                      {isTamil ? '• தடுப்பு: ' : '• Prevention: '}
                      {advisory.prevention}
                    </Text>
                  ) : null}
                  {advisory.culturalManagement ? (
                    <Text style={styles.bodyLine}>
                      {isTamil ? '• சாகுபடி முறை: ' : '• Cultural Care: '}
                      {advisory.culturalManagement}
                    </Text>
                  ) : null}
                  {advisory.organicManagement ? (
                    <Text style={styles.bodyLine}>
                      {isTamil ? '• உயிரியல் / இயற்கை: ' : '• Biological / Organic: '}
                      {advisory.organicManagement}
                    </Text>
                  ) : null}
                  {advisory.chemicalManagement ? (
                    <Text style={styles.bodyLine}>
                      {isTamil ? '• ரசாயன வழிகாட்டல்: ' : '• Official Guidance: '}
                      {advisory.chemicalManagement}
                    </Text>
                  ) : null}
                </ToolSectionCard>
              </>
            ) : nextStepsList.length > 0 ? (
              <ToolSectionCard
                title={isTamil ? 'பரிந்துரைக்கப்பட்ட அடுத்த படிகள்' : 'Recommended Next Steps'}
                isTamil={isTamil}
              >
                {nextStepsList.map((step, i) => (
                  <Text key={i} style={styles.bodyLine}>
                    • {step}
                  </Text>
                ))}
              </ToolSectionCard>
            ) : null}

            {record.expertReferralRequired ? (
            <ToolErrorState
                title={
                  isTamil
                    ? 'வேளாண் நிபுணர் ஆலோசனை பரிந்துரைக்கப்படுகிறது'
                    : 'Agricultural Expert Confirmation Recommended'
                }
                body={
                  isTamil
                    ? 'ரசாயன சிகிச்சை எடுப்பதற்கு முன் அருகிலுள்ள வேளாண் அலுவலரிடம் உறுதிப்படுத்தவும்.'
                    : 'Confirm the condition with your local Agricultural Officer before applying any chemical treatment.'
                }
                isTamil={isTamil}
              />
            ) : null}

            {canStartRecovery ? (
              <ToolPrimaryButton
                label={isTamil ? 'மீட்புத் திட்டத்தைத் தொடங்கு' : 'Start Recovery Plan'}
                onPress={handleStartRecoveryPlan}
                isTamil={isTamil}
              />
            ) : null}

            <ToolSecondaryButton
              label={isTamil ? 'மற்றொரு படத்தை ஸ்கேன் செய்' : 'Scan Another Photo'}
              onPress={() => router.push('/tools/disease-prediction' as never)}
              isTamil={isTamil}
            />
          </>
        )}

        {record ? (
          <View style={styles.accordionCard}>
            <Pressable
              onPress={() => setShowTechnicalDetails((prev) => !prev)}
              style={styles.accordionHeader}
              accessibilityRole="button"
            >
              <Text style={styles.accordionTitle}>
                {isTamil ? 'AI பகுப்பாய்வு விவரங்கள்' : 'AI Analysis Details'}
              </Text>
              <Text style={styles.accordionChevron}>
                {showTechnicalDetails ? '▲' : '▼'}
              </Text>
            </Pressable>

            {showTechnicalDetails ? (
              <View style={styles.accordionBody}>
                <Text style={styles.techLine}>
                  Provider: {record.provider || 'local_fastapi'}
                </Text>
                <Text style={styles.techLine}>
                  Model: {record.modelName || record.primaryModelId || record.modelId || '—'}
                </Text>
                <Text style={styles.techLine}>
                  Cached Result: {record.cachedResponse ? 'Yes' : 'No'}
                </Text>
                <Text style={styles.techLine}>
                  Local Fallback Used: {record.fallbackUsed ? 'Yes' : 'No'}
                </Text>
                {!isGemini && typeof record.rawModelScore === 'number' ? (
                  <Text style={styles.techLine}>
                    Original Local Model Score: {(record.rawModelScore * 100).toFixed(2)}%
                  </Text>
                ) : null}
                <Text style={styles.techLine}>
                  Validation Status: {record.validationStatus}
                </Text>
                {record.recognitionMethod ? (
                  <Text style={styles.techLine}>
                    Recognition Method: {record.recognitionMethod}
                  </Text>
                ) : null}
                {record.crossCropMappingApplied ? (
                  <>
                    <Text style={styles.techLine}>
                      Raw Model Prediction: {record.rawPredictedDisease || '—'}
                    </Text>
                    <Text style={styles.techLine}>
                      Compatibility Rule: {record.compatibilityRuleId || '—'}
                    </Text>
                  </>
                ) : null}
                {!isGemini && record.topPredictions.length > 0 ? (
                  <View style={styles.topList}>
                    <Text style={styles.techSub}>Original Top Predictions:</Text>
                    {record.topPredictions.map((p, i) => (
                      <Text key={i} style={styles.techLine}>
                        {i + 1}. {p.disease} ({(p.rawScore * 100).toFixed(2)}%)
                      </Text>
                    ))}
                  </View>
                ) : null}
              </View>
            ) : null}
          </View>
        ) : null}

        <ToolSecondaryButton
          label={isTamil ? 'பரிசோதனை வரலாறு' : 'View Prediction History'}
          onPress={() => router.push('/tools/prediction-history' as never)}
          isTamil={isTamil}
        />

        {(advisory?.sources && advisory.sources.length > 0) ||
        (record?.symptomAssessment?.sourceReferences &&
          record.symptomAssessment.sourceReferences.length > 0) ? (
          <View style={styles.accordionCard}>
            <Pressable
              onPress={() => setShowAdvisoryReferences((prev) => !prev)}
              style={styles.accordionHeader}
              accessibilityRole="button"
            >
              <Text style={styles.accordionTitle}>
                {isTamil ? 'ஆலோசனை ஆதாரங்கள்' : 'Advisory References'}
              </Text>
              <Text style={styles.accordionChevron}>
                {showAdvisoryReferences ? '▲' : '▼'}
              </Text>
            </Pressable>
            {showAdvisoryReferences ? (
              <View style={styles.accordionBody}>
                {(advisory?.sources || []).map((src, idx) => (
                  <Pressable
                    key={`adv-src-${idx}`}
                    onPress={() => Linking.openURL(src.url).catch(() => {})}
                  >
                    <Text style={styles.techLine}>
                      • {src.authority}: {src.name}
                    </Text>
                  </Pressable>
                ))}
                {(record?.symptomAssessment?.sourceReferences || []).map((url, idx) => (
                  <Pressable
                    key={`sym-src-${idx}`}
                    onPress={() => Linking.openURL(url).catch(() => {})}
                  >
                    <Text style={styles.techLine}>• {url}</Text>
                  </Pressable>
                ))}
              </View>
            ) : null}
          </View>
        ) : null}

        <ToolDisclaimer
          text={
            isTamil
              ? 'இந்த AI முடிவுகள் பூர்வாங்க வழிகாட்டுதலுக்கு மட்டுமே. ரசாயன மருந்துகளுக்கு CIB&RC பதிவு மற்றும் வேளாண் அலுவலரின் ஆலோசனையைப் பின்பற்றவும்.'
              : 'AI screening results are preliminary visual guidance only. Always follow official TNAU / CIB&RC guidance.'
          }
          isTamil={isTamil}
        />
      </ScrollView>
      <KrishiBottomNav activeTab="tools" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: TOOLS_COLORS.bg },
  scroll: { flex: 1 },
  content: { padding: 16, paddingBottom: 120, gap: 14 },
  img: { width: '100%', height: 190, borderRadius: 16 },
  diseaseTitle: {
    fontFamily: 'Sora_700Bold',
    fontSize: 18,
    color: TOOLS_COLORS.textPrimary,
  },
  scientificSub: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 13,
    fontStyle: 'italic',
    color: TOOLS_COLORS.primary,
  },
  metaLine: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 13,
    color: TOOLS_COLORS.textSecondary,
  },
  bodyLine: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 13.5,
    lineHeight: 20,
    color: TOOLS_COLORS.textPrimary,
  },
  tipsBox: {
    backgroundColor: TOOLS_COLORS.lightGreen,
    borderRadius: 12,
    padding: 12,
    gap: 4,
    marginTop: 4,
  },
  tipsTitle: {
    fontFamily: 'Sora_700Bold',
    fontSize: 13,
    color: TOOLS_COLORS.primary,
  },
  tipsItem: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 12.5,
    color: TOOLS_COLORS.textPrimary,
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
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#EEF2EC',
    gap: 5,
  },
  techSub: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 12,
    color: TOOLS_COLORS.textPrimary,
    marginTop: 4,
  },
  techLine: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 12,
    color: TOOLS_COLORS.textSecondary,
    lineHeight: 17,
  },
  topList: { gap: 2, marginTop: 4 },
});
