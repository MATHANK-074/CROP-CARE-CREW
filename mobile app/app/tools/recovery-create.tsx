import React, { useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { KrishiBottomNav } from '../../components/navigation/KrishiBottomNav';
import { ActiveFarmCropSelector } from '../../components/tools/ActiveFarmCropSelector';
import {
  TOOLS_COLORS,
  ToolAvailabilityNotice,
  ToolErrorState,
  ToolInputField,
  ToolPrimaryButton,
  ToolScreenHeader,
  ToolSecondaryButton,
  ToolSectionCard,
  ToolSelectField,
} from '../../components/tools/ToolsShared';
import { useActiveFarmCrops } from '../../hooks/useActiveFarmCrops';
import { useAuth, useLanguage } from '../../hooks';
import {
  type ConditionVerificationStatus,
  type ManagementApproach,
  type ProblemCategory,
  type RecoverySourceType,
  type RemoteRecoveryPlan,
  createRecoveryPlan,
} from '../../services/cropRecoveryService';

export default function RecoveryCreateScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    diagnosisId?: string;
    cropId?: string;
    cropName?: string;
    conditionId?: string;
    conditionName?: string;
    sourceType?: RecoverySourceType;
    conditionVerificationStatus?: ConditionVerificationStatus;
    problemCategory?: ProblemCategory;
    symptoms?: string;
    firstObservedAt?: string;
    notes?: string;
    imageUrl?: string;
  }>();

  const { session } = useAuth();
  const { language } = useLanguage();
  const isTamil = language === 'ta';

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

  const today = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const defaultFollowUp = useMemo(() => {
    const d = new Date(Date.now() + 3 * 86400000);
    return d.toISOString().slice(0, 10);
  }, []);

  const isFromScan = Boolean(params.diagnosisId);
  const [conditionName, setConditionName] = useState(params.conditionName || '');
  const [problemCategory, setProblemCategory] = useState<ProblemCategory>(
    params.problemCategory || 'disease'
  );
  const [observedSeverity, setObservedSeverity] = useState<'low' | 'moderate' | 'high' | 'unknown'>('moderate');
  const [firstObservedAt, setFirstObservedAt] = useState(params.firstObservedAt || today);
  const [affectedAreaVal, setAffectedAreaVal] = useState('');
  const [affectedAreaUnit, setAffectedAreaUnit] = useState<'acres' | 'cents' | 'plants'>('cents');
  const [symptomsText, setSymptomsText] = useState(params.symptoms || '');
  const [notes, setNotes] = useState(params.notes || '');
  const [managementApproach, setManagementApproach] = useState<ManagementApproach>(
    params.conditionVerificationStatus === 'symptom_assisted_suspected' ||
      params.conditionVerificationStatus === 'unverified_monitoring'
      ? 'observation_only'
      : 'integrated'
  );
  const [nextFollowUpDate, setNextFollowUpDate] = useState(defaultFollowUp);
  const [saving, setSaving] = useState(false);
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const [duplicatePlan, setDuplicatePlan] = useState<RemoteRecoveryPlan | null>(null);
  const idempRef = useRef<string>(`rec-create-${Date.now()}`);

  const handleSave = async (allowDuplicate = false) => {
    if (!session?.user?.id || !selectedCrop || saving) return;
    const finalCondition = (conditionName || params.conditionName || '').trim() || 'Observed Crop Health Issue';
    setSaving(true);
    setErrMsg(null);
    try {
      const res = await createRecoveryPlan({
        token: session.token,
        userId: session.user.id,
        payload: {
          farmId: selectedCrop.farmId,
          farmName: farms.find((f) => f.farmId === selectedCrop.farmId)?.name || '',
          cultivationCycleId: selectedCrop.cycleId,
          cropId: params.cropId || selectedCrop.cropName.toLowerCase(),
          cropName: selectedCrop.cropName,
          sourceType: params.sourceType || (isFromScan ? 'disease_scan' : 'manual'),
          diagnosisId: params.diagnosisId || null,
          conditionId: params.conditionId || finalCondition.toLowerCase().replace(/\s+/g, '_'),
          conditionName: finalCondition,
          conditionVerificationStatus: params.conditionVerificationStatus || 'farmer_reported',
          problemCategory,
          observedSeverity,
          firstObservedAt,
          affectedArea: affectedAreaVal ? { value: Number(affectedAreaVal) || 0, unit: affectedAreaUnit } : undefined,
          symptoms: symptomsText
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          notes: notes.trim(),
          initialPhotoReferences: params.imageUrl ? [params.imageUrl] : [],
          managementApproach,
          nextFollowUpDate: nextFollowUpDate.trim() || null,
          language: isTamil ? 'ta' : 'en',
          idempotencyKey: idempRef.current,
          allowDuplicate,
        },
      });
      if (res.ok && res.plan) {
        router.replace({
          pathname: '/tools/recovery-details',
          params: { id: res.plan.recoveryPlanId },
        } as never);
        return;
      }
      if (res.duplicatePlan) {
        setDuplicatePlan(res.duplicatePlan);
        return;
      }
      setErrMsg(res.message || 'Unable to create recovery plan.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <ToolScreenHeader
        title={isTamil ? 'மீட்புத் திட்டம் உருவாக்கு' : 'Create Recovery Plan'}
        subtitle={
          isFromScan
            ? isTamil
              ? 'நோய் பரிசோதனையிலிருந்து பெறப்பட்ட விவரங்கள்'
              : 'Imported from disease screening'
            : isTamil
              ? 'பயிர் பராமரிப்பு மற்றும் பின்தொடர்தல்'
              : 'Set up monitoring and follow-up'
        }
        fallbackRoute="/tools/recovery-monitoring"
        isTamil={isTamil}
      />

      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        {isFromScan ? (
          <ToolAvailabilityNotice
            title={isTamil ? 'நோய் பரிசோதனை இணைக்கப்பட்டது' : 'Linked Screening Result'}
            body={`${params.cropName || ''} — ${params.conditionName || 'Observation Monitoring'}`}
            isTamil={isTamil}
          />
        ) : null}

        <ToolSectionCard
          title={isTamil ? '1. பண்ணை & பயிர் உறுதிப்படுத்துக' : '1. Confirm Farm & Active Cultivation'}
          isTamil={isTamil}
        >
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
        </ToolSectionCard>

        <ToolSectionCard
          title={isTamil ? '2. பயிர் பிரச்சனை விவரங்கள்' : '2. Crop Health Problem'}
          isTamil={isTamil}
        >
          <ToolInputField
            label={isTamil ? 'நோய் / பிரச்சனை பெயர்' : 'Condition / Issue Name'}
            value={conditionName}
            onChangeText={setConditionName}
            placeholder={isTamil ? 'எ.கா. முன் பருவ கருகல்' : 'e.g. Suspected Early Blight'}
            isTamil={isTamil}
          />
          <ToolSelectField
            label={isTamil ? 'பிரச்சனை வகை' : 'Problem Category'}
            options={[
              { id: 'disease', label: isTamil ? 'நோய்' : 'Disease' },
              { id: 'pest_attack', label: isTamil ? 'பூச்சித் தாக்குதல்' : 'Pest Attack' },
              { id: 'nutrient_deficiency', label: isTamil ? 'ஊட்டச்சத்து குறைபாடு' : 'Nutrient Deficiency' },
              { id: 'environmental_stress', label: isTamil ? 'வானிலை அழுத்தம்' : 'Environmental Stress' },
              { id: 'unknown_condition', label: isTamil ? 'தெரியாத நிலை' : 'Unknown Condition' },
              { id: 'other', label: isTamil ? 'மற்றவை' : 'Other' },
            ]}
            selected={problemCategory}
            onSelect={(v) => setProblemCategory(v as ProblemCategory)}
            isTamil={isTamil}
          />
          <ToolSelectField
            label={isTamil ? 'தீவிரம்' : 'Observed Severity'}
            options={[
              { id: 'low', label: isTamil ? 'குறைவு' : 'Low' },
              { id: 'moderate', label: isTamil ? 'மிதமானது' : 'Moderate' },
              { id: 'high', label: isTamil ? 'அதிகம்' : 'High' },
              { id: 'unknown', label: isTamil ? 'தெரியவில்லை' : 'Unknown' },
            ]}
            selected={observedSeverity}
            onSelect={(v) => setObservedSeverity(v as 'low' | 'moderate' | 'high' | 'unknown')}
            isTamil={isTamil}
          />
          <ToolInputField
            label={isTamil ? 'முதல் கண்டறிந்த தேதி (YYYY-MM-DD)' : 'First Observed Date (YYYY-MM-DD)'}
            value={firstObservedAt}
            onChangeText={setFirstObservedAt}
            isTamil={isTamil}
          />
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <ToolInputField
                label={isTamil ? 'பாதிக்கப்பட்ட அளவு (விருப்பம்)' : 'Affected Area (Optional)'}
                value={affectedAreaVal}
                onChangeText={setAffectedAreaVal}
                placeholder="e.g. 10"
                isTamil={isTamil}
              />
            </View>
            <View style={{ flex: 1 }}>
              <ToolSelectField
                label={isTamil ? 'அலகு' : 'Unit'}
                options={[
                  { id: 'cents', label: 'Cents' },
                  { id: 'acres', label: 'Acres' },
                  { id: 'plants', label: 'Plants' },
                ]}
                selected={affectedAreaUnit}
                onSelect={(v) => setAffectedAreaUnit(v as 'acres' | 'cents' | 'plants')}
                isTamil={isTamil}
              />
            </View>
          </View>
          <ToolInputField
            label={isTamil ? 'அறிகுறிகள் / குறிப்புகள்' : 'Symptoms & Notes (Optional)'}
            value={symptomsText}
            onChangeText={setSymptomsText}
            placeholder={isTamil ? 'பழுப்புப் புள்ளிகள், மஞ்சள் இலைகள்' : 'Brown spots, yellowing leaves'}
            isTamil={isTamil}
          />
          <ToolInputField
            label={isTamil ? 'கூடுதல் குறிப்பு' : 'Additional Notes'}
            value={notes}
            onChangeText={setNotes}
            isTamil={isTamil}
          />
        </ToolSectionCard>

        <ToolSectionCard
          title={isTamil ? '3. பராமரிப்பு முறை & பின்தொடர்தல்' : '3. Management Approach & Follow-up'}
          isTamil={isTamil}
        >
          <ToolSelectField
            label={isTamil ? 'பராமரிப்பு முறை' : 'Management Approach'}
            options={[
              { id: 'observation_only', label: isTamil ? 'கண்காணிப்பு மட்டும்' : 'Observation Only' },
              { id: 'organic', label: isTamil ? 'இயற்கை முறை' : 'Organic' },
              { id: 'integrated', label: isTamil ? 'ஒருங்கிணைந்த முறை' : 'Integrated' },
              { id: 'chemical', label: isTamil ? 'ரசாயன முறை' : 'Chemical' },
            ]}
            selected={managementApproach}
            onSelect={(v) => setManagementApproach(v as ManagementApproach)}
            isTamil={isTamil}
          />
          <ToolInputField
            label={isTamil ? 'அடுத்த பின்தொடர்தல் தேதி (YYYY-MM-DD)' : 'Next Follow-up Date (YYYY-MM-DD)'}
            value={nextFollowUpDate}
            onChangeText={setNextFollowUpDate}
            isTamil={isTamil}
          />
        </ToolSectionCard>

        {duplicatePlan ? (
          <ToolErrorState
            title={isTamil ? 'ஏற்கனவே செயலில் உள்ள திட்டம் உள்ளது' : 'Active Plan Already Exists'}
            body={
              isTamil
                ? 'இதே பயிர் மற்றும் நிலைக்கு ஏற்கனவே ஒரு மீட்புத் திட்டம் உள்ளது.'
                : 'An active recovery plan already exists for this cultivation and condition.'
            }
            isTamil={isTamil}
          />
        ) : null}

        {duplicatePlan ? (
          <View style={{ gap: 8 }}>
            <ToolPrimaryButton
              label={isTamil ? 'உள்ள திட்டத்தைத் திற' : 'Open Existing Plan'}
              onPress={() =>
                router.replace({
                  pathname: '/tools/recovery-details',
                  params: { id: duplicatePlan.recoveryPlanId },
                } as never)
              }
              isTamil={isTamil}
            />
            <ToolSecondaryButton
              label={isTamil ? 'புதியதாக உருவாக்கு' : 'Create Separate Plan Anyway'}
              onPress={() => handleSave(true)}
              isTamil={isTamil}
            />
          </View>
        ) : (
          <>
            {errMsg ? <Text style={styles.errText}>{errMsg}</Text> : null}
            <ToolPrimaryButton
              label={
                saving
                  ? isTamil
                    ? 'சேமிக்கிறது...'
                    : 'Creating Plan...'
                  : isTamil
                    ? 'மீட்புத் திட்டத்தை உருவாக்கு'
                    : 'Confirm & Create Recovery Plan'
              }
              onPress={() => handleSave(false)}
              disabled={!selectedCrop || saving}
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
  root: { flex: 1, backgroundColor: '#F7F9F5' },
  scroll: { flex: 1 },
  content: { padding: 16, paddingBottom: 118, gap: 14 },
  errText: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 13,
    color: TOOLS_COLORS.errorText,
  },
});
