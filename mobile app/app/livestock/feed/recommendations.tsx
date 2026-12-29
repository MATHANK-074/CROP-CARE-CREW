import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import {
  FEED_CATALOGUE_IMAGES,
  FeedIngredientPhoto,
  FeedScreenHeader,
  FeedStepProgress,
  FeedStickyActionBar,
} from '../../../components/livestock/feed/FeedSharedComponents';
import { useFarm } from '../../../context/FarmContext';
import { useFeedPlanFlow } from '../../../context/FeedPlanFlowContext';
import { useAuth, useLanguage } from '../../../hooks';
import {
  getClassificationStatusLabel,
  getFeedProfileLabel,
  getMissingInputLabel,
} from '../../../services/cattleClassificationLabels';
import {
  getCategoryLabel,
  getModeLabel,
  getRecStatusLabel,
  getWarningLabel,
  type RecommendationMode,
} from '../../../services/feedRecommendationLabels';
import { previewFeedRecommendation } from '../../../services/feedRecommendationService';

const MODES: RecommendationMode[] = ['available_feed', 'balanced_guidance', 'budget_comparison'];

export default function FeedRecommendationsScreen() {
  const router = useRouter();
  const { session } = useAuth();
  const { activeFarm } = useFarm();
  const { language } = useLanguage();
  const lang = language === 'ta' ? 'ta' : 'en';
  const isTamil = lang === 'ta';
  const {
    selectedCow,
    selectedFeedIds,
    setSelectedFeedIds,
    customFeeds,
    recommendationMode,
    setRecommendationMode,
    recommendation,
    setRecommendation,
    setPlanSource,
  } = useFeedPlanFlow();

  const sessionRef = useRef(session);
  sessionRef.current = session;

  const [loading, setLoading] = useState(true);
  const [fromCache, setFromCache] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadRecommendation = useCallback(async () => {
    const s = sessionRef.current;
    if (!s || !selectedCow) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    const availableFeeds = selectedFeedIds.map((id) => {
      const custom = customFeeds.find((c) => c.id === id);
      return {
        feedId: id,
        availability: 'available' as const,
        ...(custom
          ? { isCustom: true, customName: custom.name.en, category: custom.category, unit: custom.recordingUnit }
          : {}),
      };
    });

    const res = await previewFeedRecommendation(
      s,
      selectedCow._id,
      activeFarm?.farmId || null,
      {
        mode: recommendationMode,
        availableFeeds,
        farmerQuantities: [],
      },
      JSON.stringify(selectedCow.classification?.feedProfiles || [])
    );
    setLoading(false);
    setFromCache(res.fromCache);
    if (res.recommendation) {
      setRecommendation(res.recommendation);
    } else {
      setErrorMsg(res.error || (isTamil ? 'பரிந்துரைகளைப் பெற முடியவில்லை.' : 'Failed to load recommendations.'));
    }
  }, [selectedCow, selectedFeedIds, customFeeds, recommendationMode, activeFarm?.farmId, isTamil, setRecommendation]);

  useEffect(() => {
    loadRecommendation();
  }, [loadRecommendation]);

  const toggleCandidate = (feedId: string) => {
    setSelectedFeedIds((prev) =>
      prev.includes(feedId) ? prev.filter((x) => x !== feedId) : [...prev, feedId]
    );
  };

  if (!selectedCow) {
    return (
      <View style={styles.root}>
        <FeedScreenHeader
          title={isTamil ? 'தீவனப் பரிந்துரைகள்' : 'Feed Recommendations'}
          onBack={() => router.back()}
          isTamil={isTamil}
        />
        <View style={styles.recoveryCard}>
          <Text style={styles.sectionTitle}>
            {isTamil ? 'முதலில் ஒரு கால்நடையைத் தேர்ந்தெடுக்கவும்' : 'Select an animal first'}
          </Text>
          <Pressable
            onPress={() => router.replace('/livestock/feed/select-cattle' as any)}
            style={styles.recoveryPrimaryBtn}
          >
            <Text style={styles.recoveryPrimaryText}>
              {isTamil ? 'கால்நடையைத் தேர்ந்தெடு' : 'Select Cattle'}
            </Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <FeedScreenHeader
        title={isTamil ? 'தீவனப் பரிந்துரைகள்' : 'Feed Recommendations'}
        subtitle={isTamil ? 'படி 3 / 5' : 'Step 3 of 5'}
        onBack={() => router.back()}
        isTamil={isTamil}
      />

      <FeedStepProgress
        currentStep={3}
        totalSteps={5}
        labels={
          isTamil
            ? ['கால்நடை', 'தீவனம்', 'பரிந்துரை', 'திட்டம்', 'உறுதிப்படுத்தல்']
            : ['Select Cattle', 'Available Feed', 'Recommendations', 'Create Plan', 'Review']
        }
        isTamil={isTamil}
      />

      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.content}>
        {/* Compact Intelligence Header + F2 Profile */}
        <View style={styles.intelCard}>
          <View style={styles.intelThumbWrap}>
            <Image
              source={FEED_CATALOGUE_IMAGES.nutritionIntelligence}
              style={styles.intelThumb}
              contentFit="cover"
            />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={styles.cowTitle} numberOfLines={1}>
              {selectedCow.name || selectedCow.tagId}
            </Text>
            <Text style={styles.profileSub} numberOfLines={2}>
              {selectedCow.classification?.feedProfiles
                ?.map((p) => getFeedProfileLabel(p, lang))
                .join(' · ') ||
                getClassificationStatusLabel(selectedCow.classification?.classificationStatus, lang)}
            </Text>
          </View>
        </View>

        {/* 3 Modes */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {MODES.map((m) => {
            const active = recommendationMode === m;
            return (
              <Pressable
                key={m}
                onPress={() => setRecommendationMode(m)}
                style={[styles.modeChip, active && styles.modeChipActive]}
              >
                <Text style={[styles.modeText, active && styles.modeTextActive]}>
                  {getModeLabel(m, lang)}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {fromCache ? (
          <View style={styles.compactWarn}>
            <Text style={styles.warnText}>
              {isTamil ? 'ஆஃப்லைன் சேமித்த பரிந்துரை' : 'Offline cached recommendation'}
            </Text>
          </View>
        ) : null}

        {loading ? (
          <ActivityIndicator size="large" color="#08752B" style={{ marginVertical: 24 }} />
        ) : errorMsg ? (
          <View style={styles.errorBanner}>
            <Text style={styles.errorText}>{errorMsg}</Text>
          </View>
        ) : recommendation ? (
          <>
            {/* Compact Status + Category Guidance Strip */}
            <View style={styles.compactInfo}>
              <Text style={styles.infoTitle}>
                {getRecStatusLabel(recommendation.recommendationStatus, lang)}
              </Text>
              <Text style={styles.infoText}>
                {isTamil
                  ? 'வகை-நிலை வழிகாட்டுதல் மட்டுமே (சமச்சீர் தீவனக் கணக்கீடு அல்ல).'
                  : 'Category-level guidance only — not a scientifically validated ration.'}
              </Text>
            </View>

            {recommendation.warnings.length > 0 ? (
              <View style={styles.compactWarn}>
                {recommendation.warnings.map((w) => (
                  <Text key={w} style={styles.warnText}>
                    • {getWarningLabel(w, lang)}
                  </Text>
                ))}
              </View>
            ) : null}

            {recommendation.missingAnimalInputs.length > 0 ? (
              <Text style={styles.metaText}>
                {isTamil ? 'விடுபட்ட விவரங்கள்: ' : 'Missing animal details: '}
                {recommendation.missingAnimalInputs.map((m) => getMissingInputLabel(m, lang)).join(', ')}
              </Text>
            ) : null}

            {recommendation.missingFeedCategories.length > 0 ? (
              <Text style={styles.metaText}>
                {isTamil ? 'கூடுதலாகப் பரிசீலிக்க வேண்டிய பிரிவுகள்: ' : 'Missing categories: '}
                {recommendation.missingFeedCategories.map((c) => getCategoryLabel(c, lang)).join(', ')}
              </Text>
            ) : null}

            <Text style={styles.sectionTitle}>
              {isTamil ? 'பரிந்துரைக்கப்பட்ட தீவனங்கள்' : 'Candidate Ingredients'}
            </Text>

            {recommendation.suggestedFeeds.length === 0 ? (
              <View style={styles.recoveryCard}>
                <Text style={styles.cowTitle}>
                  {isTamil ? 'தகுதியான தீவனங்கள் தேர்ந்தெடுக்கப்படவில்லை' : 'No eligible feed selected'}
                </Text>
                <Text style={styles.metaText}>
                  {isTamil
                    ? 'பண்ணையில் உள்ள தீவனங்களைத் தேர்ந்தெடுக்கவும் அல்லது சமச்சீர் வழிகாட்டுதலைப் பார்க்கவும்.'
                    : 'Select available feeds from the catalogue, switch to Balanced Guidance, or build a manual plan.'}
                </Text>
                <View style={styles.recoveryActions}>
                  <Pressable
                    onPress={() => router.back()}
                    style={styles.recoveryPrimaryBtn}
                  >
                    <Text style={styles.recoveryPrimaryText}>
                      {isTamil ? 'கிடைக்கும் தீவனத்தைத் தேர்ந்தெடு' : 'Select Available Feed'}
                    </Text>
                  </Pressable>
                  {recommendationMode === 'available_feed' ? (
                    <Pressable
                      onPress={() => setRecommendationMode('balanced_guidance')}
                      style={styles.recoverySecondaryBtn}
                    >
                      <Text style={styles.recoverySecondaryText}>
                        {isTamil ? 'சமச்சீர் வழிகாட்டுதலைப் பார்' : 'Switch to Balanced Guidance'}
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
              </View>
            ) : (
              recommendation.suggestedFeeds.map((item) => {
                const isAvailable = item.availability === 'available';
                const needsReview = recommendation.recommendationStatus === 'review_required';
                const selected = selectedFeedIds.includes(item.feedId);
                const badgeLabel = needsReview
                  ? isTamil
                    ? 'மதிப்பாய்வு தேவை'
                    : 'Requires Review'
                  : isAvailable
                  ? isTamil
                    ? 'கிடைக்கும் பரிந்துரை'
                    : 'Available Candidate'
                  : isTamil
                  ? 'கூடுதல் பரிந்துரை'
                  : 'Additional Candidate';

                return (
                  <Pressable
                    key={item.feedId}
                    onPress={() => toggleCandidate(item.feedId)}
                    style={[styles.recCard, selected && styles.recCardSelected]}
                    accessibilityRole="button"
                  >
                    <View style={styles.recThumbWrap}>
                      <FeedIngredientPhoto feedId={item.feedId} category={item.category} height={52} />
                    </View>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={styles.recName} numberOfLines={1}>
                        {item.name[lang]}
                      </Text>
                      <Text style={styles.metaText} numberOfLines={1}>
                        {getCategoryLabel(item.category, lang)} · {item.recordingUnit}
                      </Text>
                      <Text
                        style={[
                          styles.badgeText,
                          needsReview
                            ? { backgroundColor: '#FFF4D6', color: '#92400E' }
                            : isAvailable
                            ? { backgroundColor: '#EDF6E5', color: '#08752B' }
                            : { backgroundColor: '#EDF5FF', color: '#1E40AF' },
                        ]}
                      >
                        {badgeLabel}
                      </Text>
                    </View>
                    <View style={[styles.checkBox, selected && styles.checkBoxSelected]}>
                      {selected ? <Text style={styles.checkMark}>✓</Text> : null}
                    </View>
                  </Pressable>
                );
              })
            )}
          </>
        ) : null}
      </ScrollView>

      <FeedStickyActionBar
        secondaryLabel={isTamil ? 'கைமுறைத் திட்டம்' : 'Manual Plan'}
        onSecondary={() => {
          setPlanSource('manual_farmer_practice');
          router.push('/livestock/feed/create-plan' as any);
        }}
        primaryLabel={isTamil ? 'திட்டத்தைத் தனிப்பயனாக்கு' : 'Customize Feed Plan'}
        onPrimary={() => {
          setPlanSource('f3_guided');
          router.push('/livestock/feed/create-plan' as any);
        }}
        isTamil={isTamil}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF' },
  content: { padding: 16, gap: 10 },
  intelCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#EDF6E5',
    borderRadius: 14,
    padding: 10,
  },
  intelThumbWrap: { width: 52, height: 44, borderRadius: 10, overflow: 'hidden' },
  intelThumb: { width: '100%', height: '100%' },
  cowTitle: { fontFamily: 'Sora_700Bold', fontSize: 14.5, color: '#142A10' },
  profileSub: { fontFamily: 'Manrope_600SemiBold', fontSize: 12, color: '#08752B' },
  modeChip: {
    minHeight: 38,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#DCE8D6',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeChipActive: { backgroundColor: '#164521', borderColor: '#164521' },
  modeText: { fontFamily: 'Manrope_600SemiBold', fontSize: 12, color: '#142A10' },
  modeTextActive: { color: '#FFFFFF' },
  compactInfo: {
    backgroundColor: '#EDF5FF',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    gap: 2,
  },
  infoTitle: { fontFamily: 'Sora_700Bold', fontSize: 12.5, color: '#1E40AF' },
  infoText: { fontFamily: 'Manrope_500Medium', fontSize: 11.5, color: '#1E3A8A' },
  compactWarn: {
    backgroundColor: '#FFF4D6',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    gap: 3,
  },
  warnText: { fontFamily: 'Manrope_600SemiBold', fontSize: 11.5, color: '#92400E' },
  errorBanner: { backgroundColor: '#FEE2E2', borderRadius: 12, padding: 10 },
  errorText: { fontFamily: 'Manrope_600SemiBold', fontSize: 12, color: '#991B1B' },
  sectionTitle: { fontFamily: 'Sora_700Bold', fontSize: 14.5, color: '#142A10', marginTop: 2 },
  metaText: { fontFamily: 'Manrope_500Medium', fontSize: 12, color: '#536052' },
  recCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#DCE8D6',
    backgroundColor: '#FFFFFF',
  },
  recCardSelected: { borderColor: '#08752B', borderWidth: 2, backgroundColor: '#F7FBF4' },
  recThumbWrap: { width: 64, height: 52, borderRadius: 10, overflow: 'hidden' },
  recName: { fontFamily: 'Sora_700Bold', fontSize: 13.5, color: '#142A10' },
  badgeText: {
    alignSelf: 'flex-start',
    fontFamily: 'Manrope_700Bold',
    fontSize: 10.5,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    marginTop: 2,
  },
  checkBox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: '#B8C7B4',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkBoxSelected: { backgroundColor: '#08752B', borderColor: '#08752B' },
  checkMark: { color: '#FFFFFF', fontSize: 13, fontFamily: 'Sora_700Bold' },
  recoveryCard: {
    backgroundColor: '#FAFDF9',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#DCE8D6',
    padding: 16,
    gap: 10,
  },
  recoveryActions: { gap: 8, marginTop: 4 },
  recoveryPrimaryBtn: {
    minHeight: 48,
    borderRadius: 12,
    backgroundColor: '#08752B',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  recoveryPrimaryText: { fontFamily: 'Sora_700Bold', fontSize: 13.5, color: '#FFFFFF' },
  recoverySecondaryBtn: {
    minHeight: 46,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#DCE8D6',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  recoverySecondaryText: { fontFamily: 'Manrope_700Bold', fontSize: 13, color: '#142A10' },
});
