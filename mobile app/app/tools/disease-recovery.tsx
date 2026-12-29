import React, { useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import {
  TRArrowRightIcon,
  TR_COLORS,
  TRHeader,
  TRHeroBanner,
  TRPrimaryButton,
  TRSearchBar,
} from '../../components/tools/TreatmentRecoveryShared';
import {
  ToolEmptyState,
  ToolSourceCard,
} from '../../components/tools/ToolsShared';
import { getCropImageSource } from '../../data/cropCatalogue';
import { TARGET_TOOL_CROPS } from '../../data/toolsCatalog';
import { DISEASE_ADVISORIES } from '../../data/toolsReferences';
import { useAuth, useLanguage } from '../../hooks';
import { useActiveFarmCrops } from '../../hooks/useActiveFarmCrops';
import {
  createConfirmedFollowUpTask,
  fetchTreatmentAdvisory,
  saveAdvisoryItem,
  type TreatmentAdvisoryResponse,
} from '../../services/treatmentRecoveryService';

const HERO_IMG = require('../../assets/images/treatment-recovery/disease-recovery.webp');

function ChevronDownIcon() {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
      <Path
        d="M6 9l6 6 6-6"
        stroke={TR_COLORS.secondary}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function InspectStepIcon() {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
      <Circle cx={11} cy={11} r={7} stroke={TR_COLORS.primary} strokeWidth={1.8} />
      <Path d="M20 20l-3.5-3.5" stroke={TR_COLORS.primary} strokeWidth={1.8} strokeLinecap="round" />
    </Svg>
  );
}

function RemoveStepIcon() {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
      <Path
        d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 002 2h6a2 2 0 002-2l1-12M9 7V4h6v3"
        stroke={TR_COLORS.primary}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function MonitorStepIcon() {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
      <Rect x={3} y={4} width={18} height={16} rx={3} stroke={TR_COLORS.primary} strokeWidth={1.8} />
      <Path
        d="M7 14l3-3 3 2 4-5"
        stroke={TR_COLORS.primary}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export default function DiseaseRecoveryScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    cropId?: string;
    diseaseId?: string;
    rawModelScore?: string;
    compatibleEvidence?: string;
    certainty?: string;
    confidence?: string;
  }>();
  const { session } = useAuth();
  const { activeFarm } = useActiveFarmCrops();
  const { language, t } = useLanguage();
  const isTamil = language === 'ta';
  const tt = t.tools;

  const parsedRawScore = useMemo(() => {
    const n = Number(params.rawModelScore);
    return params.rawModelScore && Number.isFinite(n) && n >= 0 && n <= 1 ? n : null;
  }, [params.rawModelScore]);

  const parsedCompatibleEvidence = useMemo(() => {
    const n = Number(params.compatibleEvidence);
    return params.compatibleEvidence && Number.isFinite(n) && n >= 0 && n <= 1 ? n : null;
  }, [params.compatibleEvidence]);

  const [liveAdvisory, setLiveAdvisory] = useState<TreatmentAdvisoryResponse | null>(null);
  const [advisoryLoading, setAdvisoryLoading] = useState(false);
  const [advisoryNotice, setAdvisoryNotice] = useState<string | null>(null);
  const [taskPendingConfirm, setTaskPendingConfirm] = useState<string | null>(null);
  const [taskCreating, setTaskCreating] = useState(false);

  const initialCropId = useMemo(() => {
    const raw = String(params.cropId || '').trim().toLowerCase();
    if (!raw) return 'all';
    if (raw === 'rice') return 'paddy';
    return raw;
  }, [params.cropId]);

  const [cropFilter, setCropFilter] = useState<string>(initialCropId);
  const [cropModalOpen, setCropModalOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(() => {
    const dRaw = String(params.diseaseId || '').trim().toLowerCase();
    if (!dRaw) return null;
    const match = DISEASE_ADVISORIES.find(
      (d) =>
        d.id.toLowerCase() === dRaw ||
        d.diseaseNameEn.toLowerCase().includes(dRaw) ||
        dRaw.includes(d.diseaseNameEn.toLowerCase())
    );
    return match ? match.id : null;
  });
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const hasUnsupportedParam = useMemo(() => {
    const dRaw = String(params.diseaseId || '').trim().toLowerCase();
    if (!dRaw) return false;
    return !DISEASE_ADVISORIES.some(
      (d) =>
        d.id.toLowerCase() === dRaw ||
        d.diseaseNameEn.toLowerCase().includes(dRaw) ||
        dRaw.includes(d.diseaseNameEn.toLowerCase())
    );
  }, [params.diseaseId]);

  const cropOptions = useMemo(() => {
    const map = new Map<string, { id: string; en: string; ta: string }>();
    for (const c of TARGET_TOOL_CROPS) map.set(c.id, { id: c.id, en: c.en, ta: c.ta });
    for (const d of DISEASE_ADVISORIES) {
      if (!map.has(d.cropId)) {
        map.set(d.cropId, { id: d.cropId, en: d.cropNameEn, ta: d.cropNameTa });
      }
    }
    return [{ id: 'all', en: 'All Crops', ta: 'அனைத்துப் பயிர்கள்' }, ...Array.from(map.values())];
  }, []);

  const activeCropOption =
    cropOptions.find((c) => c.id === cropFilter) || cropOptions[0];

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return DISEASE_ADVISORIES.filter((d) => {
      if (cropFilter !== 'all' && d.cropId !== cropFilter) return false;
      if (!q) return true;
      return `${d.diseaseNameEn} ${d.diseaseNameTa} ${d.cropNameEn} ${d.cropNameTa} ${d.symptomsEn.join(' ')}`
        .toLowerCase()
        .includes(q);
    });
  }, [cropFilter, query]);

  const handleSave = async (item: (typeof DISEASE_ADVISORIES)[number]) => {
    if (!session?.user?.id) return;
    await saveAdvisoryItem(session.user.id, {
      id: `disease-${item.id}`,
      category: 'disease',
      farmId: activeFarm?.farmId,
      cropId: item.cropId,
      knowledgeVersion: liveAdvisory?.knowledgeVersion || 'tr_unified_v1.0.0',
      title: isTamil ? item.diseaseNameTa : item.diseaseNameEn,
      subtitle: isTamil ? item.cropNameTa : item.cropNameEn,
      summary: (isTamil ? item.culturalControlsTa : item.culturalControlsEn).join(' · '),
      route: '/tools/disease-recovery',
    });
    setSavedNotice(tt.savedToast);
    setTimeout(() => setSavedNotice(null), 2500);
  };

  const handleFetchLiveAdvisory = async (item: (typeof DISEASE_ADVISORIES)[number]) => {
    setAdvisoryLoading(true);
    setAdvisoryNotice(null);
    try {
      const res = await fetchTreatmentAdvisory({
        token: session?.token || null,
        advisoryType: 'DISEASE_RECOVERY',
        farmId: activeFarm?.farmId || null,
        cropId: item.cropId,
        diseaseId: item.id,
        confidence: parsedCompatibleEvidence ?? parsedRawScore ?? undefined,
      });
      if (res.ok && res.advisory) {
        setLiveAdvisory(res.advisory);
      } else {
        setLiveAdvisory(null);
        setAdvisoryNotice(
          res.message ||
            (isTamil
              ? 'ஆஃப்லைன் நிலை: உள்ளூர் வழிகாட்டி காட்டப்படுகிறது.'
              : 'Offline mode: showing locally bundled verified recovery guide.')
        );
      }
    } finally {
      setAdvisoryLoading(false);
    }
  };

  const handleConfirmFollowUpTask = async (item: (typeof DISEASE_ADVISORIES)[number]) => {
    if (!activeFarm?.farmId) {
      setSavedNotice(
        isTamil ? 'பணி சேர்க்க செயலில் உள்ள பண்ணையைத் தேர்ந்தெடுக்கவும்.' : 'Select an active farm to add a task.'
      );
      setTimeout(() => setSavedNotice(null), 2500);
      return;
    }
    setTaskCreating(true);
    try {
      const title = `Inspect ${item.cropId} plants for ${item.diseaseNameEn} spread`;
      const res = await createConfirmedFollowUpTask({
        token: session?.token || null,
        farmId: activeFarm.farmId,
        cropName: item.cropNameEn,
        title,
        confirmed: true,
      });
      setTaskPendingConfirm(null);
      setSavedNotice(
        res.ok
          ? isTamil
            ? 'ஆய்வுப் பணி சேர்க்கப்பட்டது.'
            : 'Inspection follow-up task added.'
          : res.message || (isTamil ? 'பணி சேர்க்க முடியவில்லை.' : 'Unable to add follow-up task.')
      );
      setTimeout(() => setSavedNotice(null), 2800);
    } finally {
      setTaskCreating(false);
    }
  };

  return (
    <View style={styles.root}>
      <TRHeader
        title={isTamil ? 'நோய் மீட்பு' : 'Disease Recovery'}
        fallbackRoute="/tools"
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.container}>
          <TRHeroBanner
            image={HERO_IMG}
            headline={isTamil ? 'உங்கள் பயிர் மீள உதவுங்கள்' : 'Help your crop recover'}
            isTamil={isTamil}
          />

          <TRSearchBar
            value={query}
            onChangeText={setQuery}
            placeholder={isTamil ? 'பயிர் அல்லது நோய் தேடுக' : 'Search crop or disease'}
            isTamil={isTamil}
          />

          {/* Crop Selector Dropdown */}
          <Pressable
            style={styles.dropdownRow}
            onPress={() => setCropModalOpen(true)}
            accessibilityRole="button"
          >
            {cropFilter !== 'all' ? (
              <Image
                source={getCropImageSource(cropFilter)}
                style={styles.dropdownThumb}
                contentFit="cover"
              />
            ) : null}
            <Text style={[styles.dropdownText, isTamil && styles.tamilBold]}>
              {isTamil ? activeCropOption.ta : activeCropOption.en}
            </Text>
            <ChevronDownIcon />
          </Pressable>

          {params.certainty || parsedRawScore !== null || parsedCompatibleEvidence !== null ? (
            <View style={styles.toast}>
              <Text style={styles.toastText}>
                {isTamil
                  ? `AI பரிசோதனை குறிப்பு: இது உறுதிப்படுத்தப்பட்ட நோயறிதல் அல்ல.${
                      parsedCompatibleEvidence !== null
                        ? ` பொருந்தக்கூடிய நோய் ஆதாரம்: ${Math.round(parsedCompatibleEvidence * 100)}%.`
                        : ''
                    }${
                      parsedRawScore !== null
                        ? ` மூல மாதிரி மதிப்பெண்: ${Math.round(parsedRawScore * 100)}%.`
                        : ''
                    }`
                  : `AI Screening Note (not a confirmed diagnosis):${
                      params.certainty ? ` Certainty: ${params.certainty}.` : ''
                    }${
                      parsedCompatibleEvidence !== null
                        ? ` Compatible disease evidence: ${(parsedCompatibleEvidence * 100).toFixed(1)}%.`
                        : ''
                    }${
                      parsedRawScore !== null
                        ? ` Raw model score: ${(parsedRawScore * 100).toFixed(1)}%.`
                        : ''
                    }`}
              </Text>
            </View>
          ) : null}

          {hasUnsupportedParam ? (
            <View style={styles.toast}>
              <Text style={styles.toastText}>
                {isTamil
                  ? `தேர்ந்தெடுக்கப்பட்ட நோய் (${params.diseaseId}) மீட்பு வழிகாட்டியில் இல்லை; பொருந்தாத நோய்க்கு மாற்றப்படவில்லை.`
                  : `Selected prediction (${params.diseaseId}) is not in the verified recovery directory and was not mapped to an unrelated disease.`}
              </Text>
            </View>
          ) : null}

          {savedNotice ? (
            <View style={styles.toast}>
              <Text style={styles.toastText}>{savedNotice}</Text>
            </View>
          ) : null}

          {/* Disease Cards */}
          {filtered.length === 0 ? (
            <ToolEmptyState
              title={tt.noSearchTitle}
              body={tt.noSearchBody}
              isTamil={isTamil}
            />
          ) : (
            filtered.map((item) => {
              const isOpen = selectedPlanId === item.id;
              const symptoms = isTamil ? item.symptomsTa : item.symptomsEn;
              const cultural = isTamil ? item.culturalControlsTa : item.culturalControlsEn;
              const biological = isTamil ? item.biologicalOptionsTa : item.biologicalOptionsEn;
              const prevention = isTamil ? item.preventionTa : item.preventionEn;

              return (
                <View key={item.id} style={styles.diseaseCard}>
                  <View style={styles.diseaseTopRow}>
                    <Image
                      source={getCropImageSource(item.cropId)}
                      style={styles.diseaseThumb}
                      contentFit="cover"
                    />
                    <View style={styles.diseaseInfo}>
                      <Text style={[styles.diseaseTitle, isTamil && styles.tamilBold]}>
                        {isTamil ? item.diseaseNameTa : item.diseaseNameEn}
                      </Text>
                      <Text style={[styles.diseaseSub, isTamil && styles.tamilBody]} numberOfLines={2}>
                        {`${isTamil ? item.cropNameTa : item.cropNameEn} • ${symptoms[0] || ''}`}
                      </Text>
                      <Pressable
                        style={styles.viewPlanPill}
                        onPress={() => setSelectedPlanId(isOpen ? null : item.id)}
                      >
                        <Text style={[styles.viewPlanText, isTamil && styles.tamilBold]}>
                          {isOpen
                            ? isTamil
                              ? 'மீட்புத் திட்டத்தை மூடு'
                              : 'Hide recovery plan'
                            : isTamil
                              ? 'மீட்புத் திட்டத்தைப் பார்'
                              : 'View recovery plan'}
                        </Text>
                        <TRArrowRightIcon color={TR_COLORS.primary} size={15} />
                      </Pressable>
                    </View>
                  </View>

                  {isOpen ? (
                    <View style={styles.detailsBody}>
                      <View style={styles.detailBlock}>
                        <Text style={[styles.detailHeading, isTamil && styles.tamilBold]}>
                          {isTamil ? 'பொதுவான அறிகுறிகள்' : 'Common symptoms'}
                        </Text>
                        {symptoms.map((s, idx) => (
                          <Text key={idx} style={[styles.detailLine, isTamil && styles.tamilBody]}>
                            {`• ${s}`}
                          </Text>
                        ))}
                      </View>

                      <View style={styles.detailBlock}>
                        <Text style={[styles.detailHeading, isTamil && styles.tamilBold]}>
                          {isTamil ? 'சாகுபடி முறை கட்டுப்பாடு' : 'Cultural control'}
                        </Text>
                        {cultural.map((c, idx) => (
                          <Text key={idx} style={[styles.detailLine, isTamil && styles.tamilBody]}>
                            {`• ${c}`}
                          </Text>
                        ))}
                      </View>

                      {biological.length > 0 ? (
                        <View style={styles.detailBlock}>
                          <Text style={[styles.detailHeading, isTamil && styles.tamilBold]}>
                            {isTamil ? 'உயிரியல் கட்டுப்பாடு' : 'Biological control'}
                          </Text>
                          {biological.map((b, idx) => (
                            <Text key={idx} style={[styles.detailLine, isTamil && styles.tamilBody]}>
                              {`• ${b}`}
                            </Text>
                          ))}
                        </View>
                      ) : null}

                      <View style={styles.detailBlock}>
                        <Text style={[styles.detailHeading, isTamil && styles.tamilBold]}>
                          {isTamil ? 'தடுப்பு நடவடிக்கைகள்' : 'Prevention'}
                        </Text>
                        {prevention.map((p, idx) => (
                          <Text key={idx} style={[styles.detailLine, isTamil && styles.tamilBody]}>
                            {`• ${p}`}
                          </Text>
                        ))}
                      </View>

                      <ToolSourceCard source={item.referenceSource} isTamil={isTamil} />

                      <Pressable style={styles.saveBtn} onPress={() => handleSave(item)}>
                        <Text style={[styles.saveBtnText, isTamil && styles.tamilBold]}>
                          {isTamil ? 'ஆலோசனையை சேமி' : 'Save Advisory'}
                        </Text>
                      </Pressable>

                      <Pressable
                        style={styles.saveBtn}
                        onPress={() => void handleFetchLiveAdvisory(item)}
                        disabled={advisoryLoading}
                      >
                        <Text style={[styles.saveBtnText, isTamil && styles.tamilBold]}>
                          {advisoryLoading
                            ? isTamil
                              ? 'சரிபார்க்கிறது...'
                              : 'Checking...'
                            : isTamil
                              ? 'நேரடி மீட்பு ஆலோசனையைப் பார்'
                              : 'Verify Live Recovery Advisory'}
                        </Text>
                      </Pressable>

                      {advisoryNotice ? (
                        <Text style={[styles.detailLine, isTamil && styles.tamilBody]}>
                          {advisoryNotice}
                        </Text>
                      ) : null}

                      {liveAdvisory && liveAdvisory.cropId === item.cropId ? (
                        <View style={styles.detailBlock}>
                          <Text style={[styles.stepTitle, isTamil && styles.tamilBold]}>
                            {isTamil
                              ? `சரிபார்ப்பு நிலை: ${liveAdvisory.verificationStatus}`
                              : `Verification Status: ${liveAdvisory.verificationStatus}`}
                          </Text>
                          {liveAdvisory.safetyLimitations.map((s, idx) => (
                            <Text key={idx} style={[styles.detailLine, isTamil && styles.tamilBody]}>
                              {`• ${s}`}
                            </Text>
                          ))}
                        </View>
                      ) : null}

                      {taskPendingConfirm === item.id ? (
                        <View style={styles.detailBlock}>
                          <Text style={[styles.detailLine, isTamil && styles.tamilBody]}>
                            {isTamil
                              ? 'பாதிக்கப்பட்ட செடிகளை ஆய்வு செய்யும் பணியைச் சேர்க்கவா?'
                              : 'Confirm adding an inspection follow-up task for this crop?'}
                          </Text>
                          <Pressable
                            style={styles.saveBtn}
                            onPress={() => void handleConfirmFollowUpTask(item)}
                            disabled={taskCreating}
                          >
                            <Text style={[styles.saveBtnText, isTamil && styles.tamilBold]}>
                              {taskCreating
                                ? isTamil
                                  ? 'சேர்க்கிறது...'
                                  : 'Adding...'
                                : isTamil
                                  ? 'ஆம், ஆய்வுப் பணியைச் சேர்'
                                  : 'Confirm Inspection Task'}
                            </Text>
                          </Pressable>
                        </View>
                      ) : (
                        <Pressable
                          style={styles.saveBtn}
                          onPress={() => setTaskPendingConfirm(item.id)}
                        >
                          <Text style={[styles.saveBtnText, isTamil && styles.tamilBold]}>
                            {isTamil ? 'ஆய்வுப் பணியைத் திட்டமிடு' : 'Add Inspection Follow-Up Task'}
                          </Text>
                        </Pressable>
                      )}
                    </View>
                  ) : null}
                </View>
              );
            })
          )}

          {/* Guided Recovery Steps */}
          <View style={styles.stepCard}>
            <View style={styles.stepIconBox}>
              <InspectStepIcon />
            </View>
            <View style={styles.stepText}>
              <Text style={[styles.stepTitle, isTamil && styles.tamilBold]}>
                {isTamil ? 'பாதிக்கப்பட்ட செடிகளைப் பரிசோதிக்கவும்' : 'Inspect affected plants'}
              </Text>
              <Text style={[styles.stepSub, isTamil && styles.tamilBody]}>
                {isTamil ? 'இலைகள், தண்டுகள் மற்றும் பரவலைச் சரிபார்க்கவும்.' : 'Check leaves, stems and spread.'}
              </Text>
            </View>
          </View>

          <View style={styles.stepCard}>
            <View style={styles.stepIconBox}>
              <RemoveStepIcon />
            </View>
            <View style={styles.stepText}>
              <Text style={[styles.stepTitle, isTamil && styles.tamilBold]}>
                {isTamil ? 'பாதிக்கப்பட்ட பகுதிகளை அகற்றவும்' : 'Remove infected material'}
              </Text>
              <Text style={[styles.stepSub, isTamil && styles.tamilBody]}>
                {isTamil ? 'பாதுகாப்பாக அகற்றி அழிக்கவும்.' : 'Remove and dispose safely.'}
              </Text>
            </View>
          </View>

          <Pressable
            style={styles.stepCard}
            onPress={() => router.push('/tools/recovery-monitoring' as never)}
          >
            <View style={styles.stepIconBox}>
              <MonitorStepIcon />
            </View>
            <View style={styles.stepText}>
              <Text style={[styles.stepTitle, isTamil && styles.tamilBold]}>
                {isTamil ? 'மீட்பைக் கண்காணிக்கவும்' : 'Monitor recovery'}
              </Text>
              <Text style={[styles.stepSub, isTamil && styles.tamilBody]}>
                {isTamil ? 'ஆரோக்கியமான புதிய வளர்ச்சியைப் பாருங்கள்.' : 'Watch for healthy new growth.'}
              </Text>
            </View>
          </Pressable>

          <TRPrimaryButton
            label={isTamil ? 'மீட்பு வழிகாட்டிகளைப் பார்' : 'Explore recovery guides'}
            onPress={() => router.push('/tools/recovery-monitoring' as never)}
            isTamil={isTamil}
          />
        </View>
      </ScrollView>

      <Modal visible={cropModalOpen} transparent animationType="fade">
        <Pressable style={styles.modalBackdrop} onPress={() => setCropModalOpen(false)}>
          <View style={styles.modalSheet}>
            <Text style={[styles.modalTitle, isTamil && styles.tamilBold]}>
              {isTamil ? 'பயிரைத் தேர்ந்தெடுக்கவும்' : 'Select Crop'}
            </Text>
            <ScrollView style={{ maxHeight: 340 }}>
              {cropOptions.map((c) => {
                const active = c.id === cropFilter;
                return (
                  <Pressable
                    key={c.id}
                    style={[styles.modalRow, active && styles.modalRowActive]}
                    onPress={() => {
                      setCropFilter(c.id);
                      setCropModalOpen(false);
                    }}
                  >
                    <Text
                      style={[
                        styles.modalRowText,
                        isTamil && styles.tamilBody,
                        active && styles.modalRowTextActive,
                      ]}
                    >
                      {isTamil ? c.ta : c.en}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: TR_COLORS.bg },
  scroll: { flex: 1 },
  content: { paddingHorizontal: 16, paddingBottom: 36, alignItems: 'center' },
  container: { width: '100%', maxWidth: 680, gap: 12 },
  dropdownRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: TR_COLORS.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: TR_COLORS.border,
    paddingHorizontal: 13,
    minHeight: 48,
  },
  dropdownThumb: { width: 26, height: 26, borderRadius: 13 },
  dropdownText: {
    flex: 1,
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 14,
    color: TR_COLORS.heading,
  },
  toast: {
    backgroundColor: TR_COLORS.accent,
    borderRadius: 12,
    padding: 10,
  },
  toastText: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 12.5,
    color: TR_COLORS.primary,
  },
  diseaseCard: {
    backgroundColor: TR_COLORS.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: TR_COLORS.border,
    padding: 12,
    gap: 10,
  },
  diseaseTopRow: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  diseaseThumb: {
    width: 84,
    height: 84,
    borderRadius: 12,
    backgroundColor: TR_COLORS.accent,
  },
  diseaseInfo: { flex: 1, gap: 5 },
  diseaseTitle: {
    fontFamily: 'Sora_700Bold',
    fontSize: 15.5,
    color: TR_COLORS.heading,
  },
  diseaseSub: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 12.5,
    lineHeight: 17,
    color: TR_COLORS.secondary,
  },
  viewPlanPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: TR_COLORS.accent,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
    marginTop: 2,
  },
  viewPlanText: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 12.5,
    color: TR_COLORS.primary,
  },
  detailsBody: {
    borderTopWidth: 1,
    borderTopColor: TR_COLORS.border,
    paddingTop: 10,
    gap: 10,
  },
  detailBlock: { gap: 3 },
  detailHeading: {
    fontFamily: 'Sora_700Bold',
    fontSize: 13.5,
    color: TR_COLORS.primary,
  },
  detailLine: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 12.5,
    lineHeight: 18,
    color: TR_COLORS.heading,
  },
  saveBtn: {
    borderWidth: 1,
    borderColor: TR_COLORS.primary,
    borderRadius: 12,
    paddingVertical: 9,
    alignItems: 'center',
  },
  saveBtnText: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 13,
    color: TR_COLORS.primary,
  },
  stepCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: TR_COLORS.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: TR_COLORS.border,
    padding: 12,
  },
  stepIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: TR_COLORS.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepText: { flex: 1, gap: 2 },
  stepTitle: {
    fontFamily: 'Sora_700Bold',
    fontSize: 14,
    color: TR_COLORS.heading,
  },
  stepSub: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 12.5,
    color: TR_COLORS.secondary,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    padding: 20,
  },
  modalSheet: {
    backgroundColor: TR_COLORS.card,
    borderRadius: 18,
    padding: 16,
    gap: 10,
  },
  modalTitle: {
    fontFamily: 'Sora_700Bold',
    fontSize: 16,
    color: TR_COLORS.heading,
  },
  modalRow: { paddingVertical: 11, paddingHorizontal: 10, borderRadius: 10 },
  modalRowActive: { backgroundColor: TR_COLORS.accent },
  modalRowText: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 14,
    color: TR_COLORS.heading,
  },
  modalRowTextActive: {
    fontFamily: 'Manrope_600SemiBold',
    color: TR_COLORS.primary,
  },
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
  tamilBody: { fontFamily: 'NotoSansTamil_500Medium' },
});
