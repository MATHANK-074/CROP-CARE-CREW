import React, { useMemo, useRef, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import {
  FeedScreenHeader,
  FeedStepProgress,
  FeedStickyActionBar,
} from '../../../components/livestock/feed/FeedSharedComponents';
import { useFarm } from '../../../context/FarmContext';
import { useFeedPlanFlow } from '../../../context/FeedPlanFlowContext';
import { useAuth, useLanguage } from '../../../hooks';
import { getFeedProfileLabel } from '../../../services/cattleClassificationLabels';
import { getPlanSessionLabel, type PlanSession } from '../../../services/feedPlanLabels';
import { getWarningLabel } from '../../../services/feedRecommendationLabels';
import {
  clearFeedPlanLocalDraft,
  createOrActivateFeedPlan,
  reviseFeedPlan,
  saveFeedPlanLocalDraft,
} from '../../../services/cattleFeedPlanService';
import { checkIsOnline } from '../../../services/sync/syncService';

const SESSIONS: PlanSession[] = ['morning', 'afternoon', 'evening', 'custom'];

export default function ReviewAndActivateFeedPlanScreen() {
  const router = useRouter();
  const { session } = useAuth();
  const { activeFarm } = useFarm();
  const { language } = useLanguage();
  const lang = language === 'ta' ? 'ta' : 'en';
  const isTamil = lang === 'ta';
  const {
    selectedCow,
    editingPlan,
    planName,
    setPlanName,
    effectiveStartDate,
    setEffectiveStartDate,
    effectiveEndDate,
    planSource,
    entries,
    recommendation,
  } = useFeedPlanFlow();

  const sessionRef = useRef(session);
  sessionRef.current = session;

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const costSummary = useMemo(() => {
    let daily = 0;
    let hasPriced = false;
    let missingPrices = 0;
    for (const e of entries) {
      if (typeof e.pricePerUnit === 'number' && Number.isFinite(e.pricePerUnit)) {
        daily += e.quantity * e.pricePerUnit;
        hasPriced = true;
      } else {
        missingPrices += 1;
      }
    }
    const roundedDaily = hasPriced ? Math.round(daily * 100) / 100 : null;
    const monthly = roundedDaily !== null ? Math.round(roundedDaily * 30 * 100) / 100 : null;
    return { daily: roundedDaily, monthly, missingPrices };
  }, [entries]);

  const handleSubmit = async (activate: boolean) => {
    if (submitting) return;
    const s = sessionRef.current;
    if (!s || !activeFarm?.farmId || !selectedCow) return;

    setSubmitting(true);
    setErrorMsg(null);
    setInfoMsg(null);

    const online = await checkIsOnline();
    if (!online) {
      await saveFeedPlanLocalDraft(s.user.id, activeFarm.farmId, selectedCow._id, {
        planName: planName.trim() || `${selectedCow.name || selectedCow.tagId} Feed Plan`,
        effectiveStartDate,
        effectiveEndDate,
        planSource,
        entries,
        updatedAt: new Date().toISOString(),
      });
      setSubmitting(false);
      setInfoMsg(
        isTamil
          ? 'இணையம் இல்லை. உங்கள் திட்டம் உள்ளூர் வரைவாக சேமிக்கப்பட்டது; ஆன்லைனில் வந்ததும் செயல்படுத்தலாம்.'
          : 'Offline: your plan is saved locally as a draft. Connect to the internet to activate it.'
      );
      return;
    }

    const res = editingPlan
      ? await reviseFeedPlan(s, selectedCow._id, editingPlan.planId, {
          planName: planName.trim() || editingPlan.planName,
          effectiveStartDate,
          effectiveEndDate: effectiveEndDate || null,
          entries,
          activate,
          expectedVersion: editingPlan.planVersion,
        })
      : await createOrActivateFeedPlan(s, selectedCow._id, activeFarm.farmId, {
          planName: planName.trim() || `${selectedCow.name || selectedCow.tagId} Feed Plan`,
          effectiveStartDate,
          effectiveEndDate: effectiveEndDate || null,
          planSource,
          entries,
          activate,
          idempotencyKey: `f4_ui_${selectedCow._id}_${Date.now()}`,
        });

    setSubmitting(false);
    if (!res.ok) {
      setErrorMsg(res.message || (isTamil ? 'திட்டத்தைச் சேமிக்க முடியவில்லை.' : 'Could not save feed plan.'));
      return;
    }

    await clearFeedPlanLocalDraft(s.user.id, activeFarm.farmId, selectedCow._id);
    router.replace({
      pathname: '/livestock/feed/details' as any,
      params: { animalId: selectedCow._id },
    });
  };

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <FeedScreenHeader
        title={isTamil ? 'சரிபார்த்து செயல்படுத்துங்கள்' : 'Review & Activate'}
        subtitle={selectedCow ? selectedCow.name || selectedCow.tagId : ''}
        onBack={() => router.back()}
        isTamil={isTamil}
      />

      <FeedStepProgress
        currentStep={5}
        totalSteps={5}
        labels={
          isTamil
            ? ['கால்நடை', 'தீவனம்', 'பரிந்துரை', 'திட்டம்', 'உறுதிப்படுத்தல்']
            : ['Select Cattle', 'Available Feed', 'Recommendations', 'Create Plan', 'Review']
        }
        isTamil={isTamil}
      />

      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.content}>
        {selectedCow ? (
          <View style={styles.profileCard}>
            <Text style={styles.cowTitle}>{selectedCow.name || selectedCow.tagId}</Text>
            <Text style={styles.profileSub}>
              {selectedCow.classification?.feedProfiles
                ?.map((p) => getFeedProfileLabel(p, lang))
                .join(' · ')}
            </Text>
          </View>
        ) : null}

        <View style={styles.card}>
          <Text style={styles.label}>{isTamil ? 'திட்டப் பெயர்' : 'Plan Name'}</Text>
          <TextInput
            value={planName}
            onChangeText={setPlanName}
            style={styles.input}
          />
          <Text style={styles.label}>{isTamil ? 'தொடக்க தேதி (YYYY-MM-DD)' : 'Effective Start Date (YYYY-MM-DD)'}</Text>
          <TextInput
            value={effectiveStartDate}
            onChangeText={setEffectiveStartDate}
            style={styles.input}
          />
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>
            {isTamil ? 'நேர வாரியான தீவனப் பட்டியல்' : 'Session-Wise Summary'}
          </Text>
          {SESSIONS.map((ses) => {
            const list = entries.filter((e) => e.session === ses);
            if (list.length === 0) return null;
            return (
              <View key={ses} style={styles.sessionBlock}>
                <Text style={styles.sessionTitle}>{getPlanSessionLabel(ses, lang)}</Text>
                {list.map((e) => (
                  <Text key={e.entryId} style={styles.bodyText}>
                    • {e.feedName[lang]} — {e.quantity} {e.unit}
                  </Text>
                ))}
              </View>
            );
          })}
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>
            {isTamil ? 'மதிப்பிடப்பட்ட செலவு (திட்டம்)' : 'Estimated Cost (Planned)'}
          </Text>
          <Text style={styles.costText}>
            {isTamil ? 'தினசரி செலவு: ' : 'Daily Cost: '}
            {costSummary.daily !== null ? `₹${costSummary.daily}` : '—'}
          </Text>
          <Text style={styles.metaText}>
            {isTamil ? 'மாதாந்திர மதிப்பீடு (~30 நாட்கள்): ' : 'Monthly Estimate: '}
            {costSummary.monthly !== null ? `₹${costSummary.monthly}` : '—'}
          </Text>
        </View>

        {recommendation?.warnings?.map((w) => (
          <View key={w} style={styles.warnBanner}>
            <Text style={styles.warnText}>{getWarningLabel(w, lang)}</Text>
          </View>
        ))}

        <View style={styles.infoBanner}>
          <Text style={styles.infoText}>
            {isTamil
              ? 'இந்த அளவுகள் விவசாயியால் உறுதிப்படுத்தப்பட்ட திட்டமிட்ட அளவுகளே தவிர, உண்மையான நுகர்வு அல்லது அறிவியல் ரீதியாக சரிபார்க்கப்பட்ட தீவனம் அல்ல.'
              : 'Quantities are farmer-confirmed planned targets — not actual consumption or a scientifically validated ration.'}
          </Text>
        </View>

        {infoMsg ? (
          <View style={styles.warnBanner}>
            <Text style={styles.warnText}>{infoMsg}</Text>
          </View>
        ) : null}

        {errorMsg ? (
          <View style={styles.errorBanner}>
            <Text style={styles.errorText}>{errorMsg}</Text>
          </View>
        ) : null}
      </ScrollView>

      <FeedStickyActionBar
        secondaryLabel={isTamil ? 'வரைவாகச் சேமி' : 'Save as Draft'}
        onSecondary={() => handleSubmit(false)}
        primaryLabel={isTamil ? 'திட்டத்தை இயக்கு' : 'Activate Plan'}
        onPrimary={() => handleSubmit(true)}
        primaryLoading={submitting}
        isTamil={isTamil}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF' },
  content: { padding: 16, gap: 12 },
  profileCard: { backgroundColor: '#EDF6E5', borderRadius: 14, padding: 12, gap: 2 },
  cowTitle: { fontFamily: 'Sora_700Bold', fontSize: 15, color: '#142A10' },
  profileSub: { fontFamily: 'Manrope_600SemiBold', fontSize: 12.5, color: '#08752B' },
  card: {
    backgroundColor: '#FAFDF9',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#DCE8D6',
    padding: 14,
    gap: 8,
  },
  label: { fontFamily: 'Manrope_600SemiBold', fontSize: 12, color: '#536052' },
  input: {
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#DCE8D6',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 13.5,
    color: '#142A10',
  },
  sectionTitle: { fontFamily: 'Sora_700Bold', fontSize: 14.5, color: '#142A10' },
  sessionBlock: { gap: 4, paddingTop: 4 },
  sessionTitle: { fontFamily: 'Manrope_700Bold', fontSize: 13, color: '#08752B' },
  bodyText: { fontFamily: 'Manrope_500Medium', fontSize: 13, color: '#142A10' },
  metaText: { fontFamily: 'Manrope_500Medium', fontSize: 12.5, color: '#536052' },
  costText: { fontFamily: 'Sora_700Bold', fontSize: 15, color: '#164521' },
  infoBanner: { backgroundColor: '#EDF5FF', borderRadius: 12, padding: 12 },
  infoText: { fontFamily: 'Manrope_500Medium', fontSize: 12, color: '#1E3A8A' },
  warnBanner: { backgroundColor: '#FFF4D6', borderRadius: 12, padding: 12 },
  warnText: { fontFamily: 'Manrope_600SemiBold', fontSize: 12, color: '#92400E' },
  errorBanner: { backgroundColor: '#FEE2E2', borderRadius: 12, padding: 12 },
  errorText: { fontFamily: 'Manrope_600SemiBold', fontSize: 12, color: '#991B1B' },
});
