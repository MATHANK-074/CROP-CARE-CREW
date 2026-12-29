import React, { useEffect, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { KrishiBottomNav } from '../../components/navigation/KrishiBottomNav';
import {
  TOOLS_COLORS,
  ToolAvailabilityNotice,
  ToolEmptyState,
  ToolLoadingState,
  ToolOfflineNotice,
  ToolPrimaryButton,
  ToolScreenHeader,
  ToolSecondaryButton,
  ToolSectionCard,
  ToolSourceCard,
} from '../../components/tools/ToolsShared';
import { CHEMICAL_FERTILIZERS, ORGANIC_FERTILIZERS } from '../../data/fertilizerCatalogue';
import { useAuth, useLanguage } from '../../hooks';
import {
  createSoilImprovementPlan,
  getCachedAdvisoryById,
  listFarmSoilAdvisories,
} from '../../services/soilHealthService';
import type { SoilAdvisoryRecord } from '../../types/soilHealth';

const ALL_FERTILIZERS = [...CHEMICAL_FERTILIZERS, ...ORGANIC_FERTILIZERS];

export default function SoilHealthResultScreen() {
  const router = useRouter();
  const { advisoryId, farmId } = useLocalSearchParams<{ advisoryId?: string; farmId?: string }>();
  const { session } = useAuth();
  const { language } = useLanguage();
  const isTamil = language === 'ta';
  const token = session?.token || null;
  const userId = session?.user?.id || 'guest';

  const [advisory, setAdvisory] = useState<SoilAdvisoryRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [creatingPlan, setCreatingPlan] = useState(false);

  useEffect(() => {
    let active = true;
    const fId = String(farmId || '');
    if (!fId) {
      setLoading(false);
      return;
    }
    getCachedAdvisoryById(userId, fId, advisoryId ? String(advisoryId) : undefined)
      .then(async (cached) => {
        if (!active) return;
        if (cached) {
          setAdvisory(cached);
          setLoading(false);
          return;
        }
        const { advisories } = await listFarmSoilAdvisories(token, userId, fId);
        if (!active) return;
        const found = advisoryId
          ? advisories.find((a) => a.advisoryId === advisoryId) || advisories[0] || null
          : advisories[0] || null;
        setAdvisory(found);
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [advisoryId, farmId, token, userId]);

  const handleCreatePlan = async () => {
    if (!advisory) return;
    setCreatingPlan(true);
    try {
      const res = await createSoilImprovementPlan({ token, userId, advisory });
      if (res.ok && res.plan) {
        router.push({
          pathname: '/tools/soil-improvement-plan',
          params: { farmId: advisory.farmId, planId: res.plan.planId },
        });
      }
    } finally {
      setCreatingPlan(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.root} edges={['top']}>
        <ToolScreenHeader title={isTamil ? 'மண் வள முடிவுகள்' : 'Soil Health Report'} fallbackRoute="/tools/soil-health" isTamil={isTamil} />
        <ToolLoadingState message={isTamil ? 'அறிக்கை தயாராகிறது...' : 'Loading soil advisory...'} />
      </SafeAreaView>
    );
  }

  if (!advisory) {
    return (
      <SafeAreaView style={styles.root} edges={['top']}>
        <ToolScreenHeader title={isTamil ? 'மண் வள முடிவுகள்' : 'Soil Health Report'} fallbackRoute="/tools/soil-health" isTamil={isTamil} />
        <View style={styles.content}>
          <ToolEmptyState
            title={isTamil ? 'மண் அறிக்கை இல்லை' : 'No Soil Advisory Found'}
            body={isTamil ? 'மண் வள ஆலோசனைத் திரையில் மதிப்புகளை உள்ளிடவும்.' : 'Run a soil test analysis from the Soil Health screen.'}
            isTamil={isTamil}
          />
          <ToolPrimaryButton
            label={isTamil ? 'மண் ஆலோசனைக்குச் செல்' : 'Go to Soil Health'}
            onPress={() => router.replace('/tools/soil-health')}
            isTamil={isTamil}
          />
        </View>
      </SafeAreaView>
    );
  }

  const { evaluation, recommendations } = advisory;
  const testedParams = evaluation.parameterEvaluations.filter((p) => p.value !== null);
  const organicItems = ALL_FERTILIZERS.filter((f) => recommendations.organicCandidateIds.includes(f.id));
  const chemicalItems = ALL_FERTILIZERS.filter((f) => recommendations.chemicalCandidateIds.includes(f.id));

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <ToolScreenHeader
        title={isTamil ? 'மண் வள பகுப்பாய்வு அறிக்கை' : 'Soil Health Advisory Report'}
        subtitle={
          advisory.cropName
            ? `${advisory.cropName} • v${advisory.ruleBundleVersion}`
            : `Rule Bundle v${advisory.ruleBundleVersion}`
        }
        fallbackRoute="/tools/soil-health"
        isTamil={isTamil}
      />

      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        {advisory.offlinePending ? (
          <ToolOfflineNotice
            title={isTamil ? 'ஆஃப்லைன் சேமிப்பு' : 'Saved Offline'}
            body={isTamil ? 'இணையம் இணைந்தவுடன் தானாக ஒத்திசைக்கப்படும்.' : 'This advisory was generated offline and will sync automatically when online.'}
            isTamil={isTamil}
          />
        ) : null}

        <ToolSectionCard
          title={isTamil ? 'அறிக்கைச் சுருக்கம்' : 'Assessment Summary'}
          isTamil={isTamil}
        >
          <View style={styles.badgeRow}>
            <View style={styles.badgeGreen}>
              <Text style={styles.badgeGreenText}>
                {evaluation.mode === 'no_soil_test'
                  ? isTamil ? 'மாதிரி வழிகாட்டி' : 'Sampling Guide'
                  : `${evaluation.providedParameterCount}/${evaluation.totalStandardParameters} ${isTamil ? 'அளவுகள்' : 'Parameters'}`}
              </Text>
            </View>
            <View style={styles.badgeSoft}>
              <Text style={styles.badgeSoftText}>
                {evaluation.completenessStatus === 'complete'
                  ? isTamil ? 'முழு அறிக்கை' : 'Complete Report'
                  : evaluation.completenessStatus === 'partial'
                  ? isTamil ? 'பகுதி அறிக்கை' : 'Partial Report'
                  : isTamil ? 'பரிசோதனை இல்லை' : 'No Lab Test'}
              </Text>
            </View>
          </View>

          {evaluation.plausibilityWarnings.map((w, idx) => (
            <Text key={idx} style={styles.warningText}>
              • {isTamil ? w.messageTa : w.messageEn}
            </Text>
          ))}
          {evaluation.discrepancies.map((d, idx) => (
            <Text key={idx} style={styles.warningText}>
              • {isTamil ? d.messageTa : d.messageEn}
            </Text>
          ))}
        </ToolSectionCard>

        {evaluation.pendingReviewNotices.length > 0 ? (
          <ToolAvailabilityNotice
            title={isTamil ? 'ஆய்வில் உள்ள விதிகள் (pH / OC)' : 'Pending Agronomist Rule Review'}
            body={evaluation.pendingReviewNotices
              .map((n) => (isTamil ? n.reasonTa : n.reasonEn))
              .join(' ')}
            isTamil={isTamil}
          />
        ) : null}

        {testedParams.length > 0 ? (
          <ToolSectionCard
            title={isTamil ? 'மண் அளவுரு மதிப்பீடு' : 'Parameter-by-Parameter Evaluation'}
            isTamil={isTamil}
          >
            {testedParams.map((p) => (
              <View key={p.parameter} style={styles.paramRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.paramName}>{isTamil ? p.nameTa : p.nameEn}</Text>
                  <Text style={styles.paramVal}>
                    {p.value} {p.unit}
                    {p.sourceName ? ` • ${p.sourceName}` : ''}
                  </Text>
                  {p.noteEn ? (
                    <Text style={styles.paramNote}>{isTamil ? p.noteTa : p.noteEn}</Text>
                  ) : null}
                </View>
                <View
                  style={[
                    styles.ratingBadge,
                    p.rating === 'low' || p.rating === 'deficient' || p.rating === 'high_saline'
                      ? styles.ratingLow
                      : p.rating === 'medium' || p.rating === 'critical'
                      ? styles.ratingMid
                      : p.ratingStatus === 'unverified_rule_pending_review'
                      ? styles.ratingPending
                      : styles.ratingGood,
                  ]}
                >
                  <Text style={styles.ratingText}>{isTamil ? p.labelTa : p.labelEn}</Text>
                </View>
              </View>
            ))}
          </ToolSectionCard>
        ) : null}

        <ToolSectionCard
          title={isTamil ? 'மண் மேம்பாட்டு ஆலோசனைகள்' : 'Actionable Soil Advisories'}
          isTamil={isTamil}
        >
          {recommendations.advisories.length === 0 ? (
            <Text style={styles.bodyText}>
              {isTamil
                ? 'மதிப்பிடப்பட்ட அளவுகளில் முக்கிய குறைபாடு இல்லை. தொடர்ந்து அங்கக உரமிடுதலைப் பராமரிக்கவும்.'
                : 'No acute deficiencies detected among evaluated parameters. Continue balanced organic matter management.'}
            </Text>
          ) : (
            recommendations.advisories.map((adv) => (
              <View key={adv.id} style={styles.advisoryBlock}>
                <Text style={styles.advTitle}>{isTamil ? adv.titleTa : adv.titleEn}</Text>
                <Text style={styles.bodyText}>{isTamil ? adv.summaryTa : adv.summaryEn}</Text>
                {(isTamil ? adv.actionStepsTa : adv.actionStepsEn).map((st, idx) => (
                  <Text key={idx} style={styles.stepBullet}>
                    ✓ {st}
                  </Text>
                ))}
                <Text style={styles.precautionText}>
                  {isTamil ? 'கவனம்: ' : 'Precaution: '}
                  {isTamil ? adv.precautionsTa : adv.precautionsEn}
                </Text>
              </View>
            ))
          )}
        </ToolSectionCard>

        {organicItems.length > 0 || chemicalItems.length > 0 ? (
          <ToolSectionCard
            title={isTamil ? 'பொருத்தமான உர வாய்ப்புகள் (அளவின்றி)' : 'Suitable Fertilizer Options (Qualitative)'}
            isTamil={isTamil}
          >
            {recommendations.fertilizerNotes.map((n, i) => (
              <Text key={i} style={styles.bodyText}>
                • {isTamil ? n.guidanceTa : n.guidanceEn}
              </Text>
            ))}
            {recommendations.excludedCandidates.map((ex, i) => (
              <Text key={i} style={styles.warningText}>
                ⚠ {isTamil ? ex.reasonTa : ex.reasonEn}
              </Text>
            ))}
            {organicItems.length > 0 ? (
              <View style={styles.fertGroup}>
                <Text style={styles.fertGroupTitle}>
                  {isTamil ? 'இயற்கை & உயிர் உரங்கள்:' : 'Organic & Biofertilizers:'}
                </Text>
                <Text style={styles.fertNames}>
                  {organicItems.map((x) => (isTamil ? x.nameTa : x.nameEn)).join(', ')}
                </Text>
              </View>
            ) : null}
            {chemicalItems.length > 0 ? (
              <View style={styles.fertGroup}>
                <Text style={styles.fertGroupTitle}>
                  {isTamil ? 'ரசாயன உரங்கள் (அதிகாரப்பூர்வ வழிகாட்டுதலுடன்):' : 'Chemical Options (follow officer dosage):'}
                </Text>
                <Text style={styles.fertNames}>
                  {chemicalItems.map((x) => (isTamil ? x.nameTa : x.nameEn)).join(', ')}
                </Text>
              </View>
            ) : null}
          </ToolSectionCard>
        ) : null}

        <ToolSectionCard
          title={isTamil ? 'STCR-IPNS & ஆய்வகப் பரிந்துரை' : 'STCR-IPNS & Lab Prescription'}
          isTamil={isTamil}
        >
          {recommendations.stcrStatus.preservedLabPrescription ? (
            <View style={styles.labRxBox}>
              <Text style={styles.labRxLabel}>
                {isTamil ? 'உங்கள் ஆய்வக அட்டை பரிந்துரை:' : 'Preserved Lab Card Prescription:'}
              </Text>
              <Text style={styles.labRxVal}>{recommendations.stcrStatus.preservedLabPrescription}</Text>
            </View>
          ) : null}
          <Text style={styles.bodyText}>
            {isTamil ? recommendations.stcrStatus.descriptionTa : recommendations.stcrStatus.descriptionEn}
          </Text>
        </ToolSectionCard>

        {recommendations.citations.length > 0 ? (
          <ToolSectionCard title={isTamil ? 'அங்கீகரிக்கப்பட்ட ஆதாரங்கள்' : 'Verified Sources'} isTamil={isTamil}>
            {recommendations.citations.map((src) => (
              <Pressable key={src.id} onPress={() => Linking.openURL(src.url)}>
                <ToolSourceCard
                  source={`${isTamil ? src.nameTa : src.nameEn} (${src.url})`}
                  isTamil={isTamil}
                />
              </Pressable>
            ))}
          </ToolSectionCard>
        ) : null}

        <ToolPrimaryButton
          label={
            creatingPlan
              ? isTamil ? 'திட்டம் உருவாக்கப்படுகிறது...' : 'Creating Plan...'
              : isTamil ? 'மண் மேம்பாட்டுத் திட்டத்தைத் தொடங்கு' : 'Create Soil Improvement Plan'
          }
          onPress={handleCreatePlan}
          disabled={creatingPlan}
          isTamil={isTamil}
        />

        <ToolSecondaryButton
          label={isTamil ? 'இந்த முடிவைப் பற்றி கேள்வி கேளுங்கள்' : 'Ask about this result'}
          onPress={() =>
            router.push({
              pathname: '/tools/ai-assistant',
              params: {
                farmId: advisory.farmId,
                soilTestId: advisory.testId || '',
                advisoryId: advisory.advisoryId,
                cropName: advisory.cropName || '',
              },
            })
          }
          isTamil={isTamil}
        />

        <ToolSecondaryButton
          label={isTamil ? 'புதிய மண் பரிசோதனை' : 'Run Another Soil Assessment'}
          onPress={() => router.replace('/tools/soil-health')}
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
  content: { padding: 16, paddingBottom: 100, gap: 12 },
  badgeRow: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  badgeGreen: { backgroundColor: TOOLS_COLORS.dark, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5 },
  badgeGreenText: { fontFamily: 'Manrope_700Bold', fontSize: 12, color: '#FFFFFF' },
  badgeSoft: { backgroundColor: TOOLS_COLORS.lightGreen, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5 },
  badgeSoftText: { fontFamily: 'Manrope_700Bold', fontSize: 12, color: TOOLS_COLORS.dark },
  warningText: { fontFamily: 'Manrope_600SemiBold', fontSize: 12, color: '#9A3412', marginTop: 4, lineHeight: 18 },
  paramRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: TOOLS_COLORS.border,
    gap: 10,
  },
  paramName: { fontFamily: 'Manrope_700Bold', fontSize: 13, color: TOOLS_COLORS.textPrimary },
  paramVal: { fontFamily: 'Manrope_500Medium', fontSize: 12, color: TOOLS_COLORS.textSecondary, marginTop: 2 },
  paramNote: { fontFamily: 'Manrope_500Medium', fontSize: 11, color: '#9A3412', marginTop: 3 },
  ratingBadge: { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 },
  ratingLow: { backgroundColor: '#FEE2E2' },
  ratingMid: { backgroundColor: '#FEF3C7' },
  ratingPending: { backgroundColor: '#E5E7EB' },
  ratingGood: { backgroundColor: TOOLS_COLORS.lightGreen },
  ratingText: { fontFamily: 'Manrope_700Bold', fontSize: 11, color: TOOLS_COLORS.textPrimary },
  advisoryBlock: {
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: TOOLS_COLORS.border,
    gap: 5,
  },
  advTitle: { fontFamily: 'Sora_700Bold', fontSize: 14, color: TOOLS_COLORS.dark },
  bodyText: { fontFamily: 'Manrope_500Medium', fontSize: 13, color: TOOLS_COLORS.textSecondary, lineHeight: 19 },
  stepBullet: { fontFamily: 'Manrope_600SemiBold', fontSize: 13, color: TOOLS_COLORS.textPrimary, lineHeight: 19 },
  precautionText: { fontFamily: 'Manrope_600SemiBold', fontSize: 12, color: '#9A3412', marginTop: 2 },
  fertGroup: { marginTop: 8 },
  fertGroupTitle: { fontFamily: 'Manrope_700Bold', fontSize: 12, color: TOOLS_COLORS.dark },
  fertNames: { fontFamily: 'Manrope_600SemiBold', fontSize: 13, color: TOOLS_COLORS.textPrimary, marginTop: 2 },
  labRxBox: { backgroundColor: TOOLS_COLORS.lightGreen, padding: 10, borderRadius: 10, marginBottom: 8 },
  labRxLabel: { fontFamily: 'Manrope_700Bold', fontSize: 12, color: TOOLS_COLORS.dark },
  labRxVal: { fontFamily: 'Manrope_500Medium', fontSize: 13, color: TOOLS_COLORS.textPrimary, marginTop: 2 },
});
