import React, { useCallback, useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { KrishiBottomNav } from '../../components/navigation/KrishiBottomNav';
import {
  TOOLS_COLORS,
  ToolEmptyState,
  ToolImagePicker,
  ToolInputField,
  ToolLoadingState,
  ToolPrimaryButton,
  ToolScreenHeader,
  ToolSecondaryButton,
  ToolSectionCard,
  ToolSelectField,
} from '../../components/tools/ToolsShared';
import { TOOLS_IMAGES } from '../../data/toolsCatalog';
import { useAuth, useLanguage } from '../../hooks';
import {
  type RemoteObservationRecord,
  type RemoteRecoveryPlan,
  type RemoteTreatmentRecord,
  archiveRecoveryPlan,
  completeRecoveryPlan,
  fetchRecoveryPlanDetail,
  recordRecoveryObservation,
  recordRecoveryTreatment,
  updateRecoveryPlanStatus,
} from '../../services/cropRecoveryService';
import type { RecoveryStatus } from '../../types/tools';

export default function RecoveryDetailsScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { session } = useAuth();
  const { language, t } = useLanguage();
  const isTamil = language === 'ta';
  const tt = t.tools;

  const userId = session?.user?.id || '';
  const [loading, setLoading] = useState(true);
  const [plan, setPlan] = useState<RemoteRecoveryPlan | null>(null);
  const [treatments, setTreatments] = useState<RemoteTreatmentRecord[]>([]);
  const [observations, setObservations] = useState<RemoteObservationRecord[]>([]);

  // Active action panels
  const [activePanel, setActivePanel] = useState<'none' | 'treatment' | 'observation' | 'status'>('none');

  // Treatment form state
  const [tType, setTType] = useState<'organic' | 'chemical' | 'cultural' | 'mechanical' | 'other'>('organic');
  const [productName, setProductName] = useState('');
  const [quantity, setQuantity] = useState('');
  const [unit, setUnit] = useState('');
  const [expenseInr, setExpenseInr] = useState('');
  const [recordExpense, setRecordExpense] = useState(false);
  const [tNotes, setTNotes] = useState('');

  // Observation form state
  const [condChange, setCondChange] = useState<'improving' | 'no_improvement' | 'worsening' | 'recovered' | 'not_sure'>('improving');
  const [obsNotes, setObsNotes] = useState('');
  const [obsPhotoUri, setObsPhotoUri] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const loadDetail = useCallback(async () => {
    if (!userId || !id) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await fetchRecoveryPlanDetail({
        token: session?.token,
        userId,
        planId: id,
      });
      setPlan(res.plan);
      setTreatments(res.treatments);
      setObservations(res.observations);
    } finally {
      setLoading(false);
    }
  }, [id, session?.token, userId]);

  useFocusEffect(
    useCallback(() => {
      loadDetail();
    }, [loadDetail])
  );

  const latestPhoto = useMemo(() => {
    for (const o of observations) {
      if (o.photoReferences && o.photoReferences.length > 0) {
        return { uri: o.photoReferences[0], date: o.observationDate, change: o.conditionChange };
      }
    }
    return null;
  }, [observations]);

  const handleRecordTreatment = async () => {
    if (!plan || !productName.trim() || saving) return;
    setSaving(true);
    try {
      const res = await recordRecoveryTreatment({
        token: session?.token,
        userId,
        planId: plan.recoveryPlanId,
        payload: {
          treatmentDate: new Date().toISOString().slice(0, 10),
          treatmentType: tType,
          productName: productName.trim(),
          quantity: quantity ? Number(quantity) : null,
          unit: unit.trim(),
          notes: tNotes.trim(),
          expenseAmountInr: expenseInr ? Number(expenseInr) : null,
          recordExpense: Boolean(recordExpense && expenseInr && Number(expenseInr) > 0),
          idempotencyKey: `trt-${plan.recoveryPlanId}-${Date.now()}`,
        },
      });
      if (res.ok) {
        setProductName('');
        setQuantity('');
        setUnit('');
        setExpenseInr('');
        setTNotes('');
        setActivePanel('none');
        await loadDetail();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleRecordObservation = async () => {
    if (!plan || saving) return;
    setSaving(true);
    try {
      const res = await recordRecoveryObservation({
        token: session?.token,
        userId,
        planId: plan.recoveryPlanId,
        payload: {
          observationDate: new Date().toISOString().slice(0, 10),
          conditionChange: condChange,
          notes: obsNotes.trim(),
          photoReferences: obsPhotoUri ? [obsPhotoUri] : [],
          expertAssistanceNeeded: condChange === 'worsening',
          idempotencyKey: `obs-${plan.recoveryPlanId}-${Date.now()}`,
        },
      });
      if (res.ok) {
        setObsNotes('');
        setObsPhotoUri(null);
        setActivePanel('none');
        await loadDetail();
      }
    } finally {
      setSaving(false);
    }
  };

  const pickObsPhoto = async (fromCamera: boolean) => {
    const res = fromCamera
      ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.75 })
      : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.75 });
    if (!res.canceled && res.assets[0]) {
      setObsPhotoUri(res.assets[0].uri);
    }
  };

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <ToolScreenHeader
        title={isTamil ? 'மீட்பு விவரங்கள்' : 'Recovery Details'}
        subtitle={plan?.cropNameSnapshot || undefined}
        fallbackRoute="/tools/recovery-monitoring"
        isTamil={isTamil}
      />

      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        {loading ? (
          <ToolLoadingState message={isTamil ? 'ஏற்றப்படுகிறது...' : 'Loading recovery plan...'} />
        ) : !plan ? (
          <ToolEmptyState
            title={isTamil ? 'மீட்புத் திட்டம் கிடைக்கவில்லை' : 'Recovery Plan Not Found'}
            body={isTamil ? 'மீட்புப் பட்டியலிலிருந்து ஒன்றைத் தேர்ந்தெடுக்கவும்.' : 'Select a recovery plan from Crop Recovery.'}
            isTamil={isTamil}
          />
        ) : (
          <>
            {/* Overview Card */}
            <ToolSectionCard
              title={`${plan.cropNameSnapshot} — ${plan.conditionName}`}
              isTamil={isTamil}
            >
              <Text style={styles.meta}>
                {isTamil ? 'பண்ணை: ' : 'Farm: '}
                {plan.farmName || plan.farmId}
              </Text>
              <Text style={styles.meta}>
                {isTamil ? 'நிலை: ' : 'Status: '}
                {plan.status.replace(/_/g, ' ')}
              </Text>
              <Text style={styles.meta}>
                {isTamil ? 'பராமரிப்பு முறை: ' : 'Approach: '}
                {plan.managementApproach.replace(/_/g, ' ')}
              </Text>
              {plan.nextFollowUpDate ? (
                <Text style={styles.meta}>
                  {isTamil ? 'அடுத்த பின்தொடர்தல்: ' : 'Next Follow-up: '}
                  {plan.nextFollowUpDate}
                </Text>
              ) : null}
              {plan.diagnosisId ? (
                <Text style={styles.note}>
                  {isTamil ? 'நோய் பரிசோதனையுடன் இணைக்கப்பட்டது' : 'Linked to disease screening record'}
                </Text>
              ) : null}
            </ToolSectionCard>

            {/* Guidance Card */}
            {plan.guidance ? (
              <ToolSectionCard
                title={isTamil ? 'பராமரிப்பு வழிகாட்டுதல்' : 'Care & Recovery Guidance'}
                isTamil={isTamil}
              >
                {plan.guidance.immediateCare?.map((g, i) => (
                  <Text key={`ic-${i}`} style={styles.bodyLine}>
                    • {g}
                  </Text>
                ))}
                {plan.guidance.treatmentGuidance?.map((g, i) => (
                  <Text key={`tg-${i}`} style={styles.bodyLine}>
                    • {g}
                  </Text>
                ))}
                {plan.guidance.monitoring?.map((g, i) => (
                  <Text key={`mon-${i}`} style={styles.bodyLine}>
                    • {g}
                  </Text>
                ))}
                {plan.guidance.limitationNote ? (
                  <Text style={styles.note}>{plan.guidance.limitationNote}</Text>
                ) : null}
              </ToolSectionCard>
            ) : null}

            {/* Before & After Photo Comparison */}
            <ToolSectionCard
              title={isTamil ? 'புகைப்பட ஒப்பீடு' : 'Before & After Comparison'}
              isTamil={isTamil}
            >
              <View style={styles.compareRow}>
                <View style={styles.compareCol}>
                  <Image
                    source={
                      plan.initialPhotoReferences?.[0]
                        ? { uri: plan.initialPhotoReferences[0] }
                        : TOOLS_IMAGES['disease-recovery']
                    }
                    style={styles.compareImg}
                    contentFit="cover"
                  />
                  <Text style={styles.compareCaption}>
                    {isTamil ? 'தொடக்கம்: ' : 'Initial: '}
                    {plan.firstObservedAt}
                  </Text>
                </View>
                <View style={styles.compareCol}>
                  <Image
                    source={
                      latestPhoto
                        ? { uri: latestPhoto.uri }
                        : TOOLS_IMAGES['disease-recovery']
                    }
                    style={styles.compareImg}
                    contentFit="cover"
                  />
                  <Text style={styles.compareCaption}>
                    {latestPhoto
                      ? `${isTamil ? 'சமீபத்தியது: ' : 'Latest: '}${latestPhoto.date}`
                      : isTamil
                        ? 'புதிய படம் இல்லை'
                        : 'No progress photo yet'}
                  </Text>
                </View>
              </View>
            </ToolSectionCard>

            {/* Working Actions */}
            <View style={{ gap: 8 }}>
              <ToolPrimaryButton
                label={isTamil ? '+ கண்காணிப்புப் பதிவு சேர்' : '+ Add Observation'}
                onPress={() => setActivePanel(activePanel === 'observation' ? 'none' : 'observation')}
                isTamil={isTamil}
              />
              <ToolSecondaryButton
                label={isTamil ? '+ சிகிச்சை பதிவு செய்' : '+ Record Treatment'}
                onPress={() => setActivePanel(activePanel === 'treatment' ? 'none' : 'treatment')}
                isTamil={isTamil}
              />
              <ToolSecondaryButton
                label={isTamil ? 'பண்ணை பணிகளைப் பார்' : 'View Recovery Tasks'}
                onPress={() => router.push('/tasks' as never)}
                isTamil={isTamil}
              />
            </View>

            {activePanel === 'observation' ? (
              <ToolSectionCard title={isTamil ? 'புதிய கண்காணிப்பு' : 'Record Observation'} isTamil={isTamil}>
                <ToolSelectField
                  label={isTamil ? 'நிலை மாற்றம்' : 'Observed Change'}
                  options={[
                    { id: 'improving', label: isTamil ? 'முன்னேற்றம்' : 'Improving' },
                    { id: 'no_improvement', label: isTamil ? 'மாற்றமில்லை' : 'No Improvement' },
                    { id: 'worsening', label: isTamil ? 'மோசமாகிறது' : 'Worsening' },
                    { id: 'recovered', label: isTamil ? 'குணமடைந்தது' : 'Recovered' },
                    { id: 'not_sure', label: isTamil ? 'தெரியவில்லை' : 'Not sure' },
                  ]}
                  selected={condChange}
                  onSelect={(v) => setCondChange(v as typeof condChange)}
                  isTamil={isTamil}
                />
                <ToolInputField
                  label={isTamil ? 'குறிப்புகள்' : 'Observation Notes'}
                  value={obsNotes}
                  onChangeText={setObsNotes}
                  isTamil={isTamil}
                />
                <ToolImagePicker
                  imageUri={obsPhotoUri}
                  onPickCamera={() => pickObsPhoto(true)}
                  onPickGallery={() => pickObsPhoto(false)}
                  onRemove={() => setObsPhotoUri(null)}
                  cameraLabel={tt.cameraBtn}
                  galleryLabel={tt.galleryBtn}
                  replaceLabel={tt.replaceBtn}
                  removeLabel={tt.removeBtn}
                  isTamil={isTamil}
                />
                <ToolPrimaryButton
                  label={saving ? (isTamil ? 'சேமிக்கிறது...' : 'Saving...') : isTamil ? 'கண்காணிப்பைச் சேமி' : 'Save Observation'}
                  onPress={handleRecordObservation}
                  disabled={saving}
                  isTamil={isTamil}
                />
              </ToolSectionCard>
            ) : null}

            {activePanel === 'treatment' ? (
              <ToolSectionCard title={isTamil ? 'சிகிச்சை பதிவு' : 'Record Actual Treatment'} isTamil={isTamil}>
                <ToolSelectField
                  label={isTamil ? 'சிகிச்சை வகை' : 'Treatment Type'}
                  options={[
                    { id: 'organic', label: isTamil ? 'இயற்கை' : 'Organic' },
                    { id: 'chemical', label: isTamil ? 'ரசாயன' : 'Chemical' },
                    { id: 'cultural', label: isTamil ? 'சாகுபடி முறை' : 'Cultural' },
                    { id: 'mechanical', label: isTamil ? 'இயந்திர முறை' : 'Mechanical' },
                    { id: 'other', label: isTamil ? 'மற்றவை' : 'Other' },
                  ]}
                  selected={tType}
                  onSelect={(v) => setTType(v as typeof tType)}
                  isTamil={isTamil}
                />
                <ToolInputField
                  label={isTamil ? 'பொருள் / மருந்து பெயர்' : 'Product or Material Name'}
                  value={productName}
                  onChangeText={setProductName}
                  isTamil={isTamil}
                />
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <View style={{ flex: 1 }}>
                    <ToolInputField
                      label={isTamil ? 'அளவு (விருப்பம்)' : 'Quantity (Optional)'}
                      value={quantity}
                      onChangeText={setQuantity}
                      isTamil={isTamil}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <ToolInputField
                      label={isTamil ? 'அலகு' : 'Unit'}
                      value={unit}
                      onChangeText={setUnit}
                      placeholder="ml / g / kg"
                      isTamil={isTamil}
                    />
                  </View>
                </View>
                <ToolInputField
                  label={isTamil ? 'செலவு ₹ (விருப்பம்)' : 'Actual Expense ₹ (Optional)'}
                  value={expenseInr}
                  onChangeText={setExpenseInr}
                  isTamil={isTamil}
                />
                {expenseInr ? (
                  <Pressable
                    onPress={() => setRecordExpense((v) => !v)}
                    style={styles.checkRow}
                  >
                    <Text style={styles.bodyLine}>
                      {recordExpense ? '☑' : '☐'}{' '}
                      {isTamil ? 'பண்ணை செலவில் சேர்க்கவும்' : 'Save as Farm Crop Protection Expense'}
                    </Text>
                  </Pressable>
                ) : null}
                <ToolInputField
                  label={isTamil ? 'குறிப்புகள்' : 'Notes'}
                  value={tNotes}
                  onChangeText={setTNotes}
                  isTamil={isTamil}
                />
                <ToolPrimaryButton
                  label={saving ? (isTamil ? 'சேமிக்கிறது...' : 'Saving...') : isTamil ? 'சிகிச்சையைச் சேமி' : 'Save Treatment Record'}
                  onPress={handleRecordTreatment}
                  disabled={!productName.trim() || saving}
                  isTamil={isTamil}
                />
              </ToolSectionCard>
            ) : null}

            {/* History */}
            <ToolSectionCard title={isTamil ? 'சிகிச்சை & கண்காணிப்பு வரலாறு' : 'Chronological History'} isTamil={isTamil}>
              {treatments.length === 0 && observations.length === 0 ? (
                <Text style={styles.note}>
                  {isTamil ? 'இதுவரை பதிவுகள் இல்லை.' : 'No treatments or observations recorded yet.'}
                </Text>
              ) : (
                <>
                  {treatments.map((tr) => (
                    <Text key={tr.treatmentRecordId} style={styles.bodyLine}>
                      • [{tr.treatmentDate}] {tr.treatmentType}: {tr.productName}
                      {tr.expenseAmountInr ? ` (₹${tr.expenseAmountInr})` : ''}
                    </Text>
                  ))}
                  {observations.map((ob) => (
                    <Text key={ob.observationId} style={styles.bodyLine}>
                      • [{ob.observationDate}] {ob.conditionChange.replace(/_/g, ' ')}
                      {ob.notes ? ` — ${ob.notes}` : ''}
                    </Text>
                  ))}
                </>
              )}
            </ToolSectionCard>

            {/* Complete / Archive */}
            {plan.status !== 'recovered' && plan.status !== 'archived' ? (
              <View style={{ gap: 8 }}>
                <ToolPrimaryButton
                  label={isTamil ? 'மீட்பு முடிந்தது என உறுதிப்படுத்து' : 'Mark Crop as Recovered'}
                  onPress={async () => {
                    await completeRecoveryPlan({ token: session?.token, userId, planId: plan.recoveryPlanId });
                    await loadDetail();
                  }}
                  isTamil={isTamil}
                />
                <ToolSecondaryButton
                  label={isTamil ? 'திட்டத்தைக் காப்பகப்படுத்து' : 'Archive Plan'}
                  onPress={async () => {
                    await archiveRecoveryPlan({ token: session?.token, userId, planId: plan.recoveryPlanId });
                    router.replace('/tools/recovery-monitoring' as never);
                  }}
                  isTamil={isTamil}
                />
              </View>
            ) : null}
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
  meta: { fontFamily: 'Manrope_600SemiBold', fontSize: 13, color: TOOLS_COLORS.textSecondary },
  bodyLine: { fontFamily: 'Manrope_500Medium', fontSize: 13, lineHeight: 19, color: TOOLS_COLORS.textPrimary },
  note: { fontFamily: 'Manrope_500Medium', fontSize: 12, color: TOOLS_COLORS.textSecondary },
  compareRow: { flexDirection: 'row', gap: 10 },
  compareCol: { flex: 1, gap: 4 },
  compareImg: { width: '100%', height: 120, borderRadius: 12, backgroundColor: '#EDF6E5' },
  compareCaption: { fontFamily: 'Manrope_600SemiBold', fontSize: 11.5, color: TOOLS_COLORS.textSecondary },
  checkRow: { paddingVertical: 6 },
});
