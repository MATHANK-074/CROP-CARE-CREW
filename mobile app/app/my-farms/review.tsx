import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth, useLanguage } from '../../hooks';
import { useFarm } from '../../context/FarmContext';
import { useAddFarm } from '../../context/AddFarmContext';
import { KrishiGuardBrand } from '../../components/welcome/KrishiGuardBrand';
import { OnboardingProgress } from '../../components/onboarding/OnboardingProgress';
import { BackArrowIcon } from '../../components/profile/ProfileIcons';

const HERO_BG = require('../../assets/images/my-farm/my-farm-background.webp');

interface SummaryCardProps {
  title: string;
  lines: string[];
  editLabel: string;
  onEdit: () => void;
  isTamil: boolean;
}

function ReviewSectionCard({
  title,
  lines,
  editLabel,
  onEdit,
  isTamil,
}: SummaryCardProps) {
  return (
    <View style={styles.sectionCard}>
      <View style={styles.sectionHeader}>
        <Text style={[styles.sectionTitle, isTamil && styles.tamilBold]}>
          {title}
        </Text>
        <Pressable
          onPress={onEdit}
          style={styles.editPill}
          accessibilityRole="button"
        >
          <Text style={[styles.editPillText, isTamil && styles.tamilBold]}>
            {editLabel}
          </Text>
        </Pressable>
      </View>
      <View style={styles.sectionLines}>
        {lines.map((line, idx) => (
          <Text key={idx} style={[styles.sectionLine, isTamil && styles.tamilBody]}>
            {line}
          </Text>
        ))}
      </View>
    </View>
  );
}

export default function AddFarmReviewScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { isAuthenticated, isHydrating } = useAuth();
  const { activeFarmId } = useFarm();
  const { draft, discardDraft, saveFinalFarm } = useAddFarm();
  const { language, t } = useLanguage();
  const isTamil = language === 'ta';

  const [setAsActive, setSetAsActive] = useState(!activeFarmId);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isHydrating && !isAuthenticated) {
      router.replace('/auth');
    }
  }, [isHydrating, isAuthenticated, router]);

  if (isHydrating || !isAuthenticated) {
    return (
      <View style={styles.center}>
        <StatusBar style="dark" />
        <ActivityIndicator size="large" color="#164521" />
      </View>
    );
  }

  if (!draft) {
    return (
      <View style={styles.center}>
        <StatusBar style="dark" />
        <Text style={[styles.emptyTitle, isTamil && styles.tamilBold]}>
          {t.myFarm.emptyTitle}
        </Text>
        <Pressable
          style={styles.primaryBtn}
          onPress={() => router.replace('/my-farms')}
        >
          <Text style={[styles.primaryBtnText, isTamil && styles.tamilBold]}>
            {t.myFarms.title}
          </Text>
        </Pressable>
      </View>
    );
  }

  const locationSummary = draft.farmLocation.selectedLocation
    ? draft.farmLocation.selectedLocation.displayLabel
    : t.addFarm.notAdded;

  const landAreaText = draft.landDetails.areaInput.trim()
    ? `${draft.landDetails.areaInput.trim()} ${draft.landDetails.areaUnit}`
    : t.myFarm.notRecorded;

  const ownershipText = draft.landDetails.ownership
    ? draft.landDetails.ownership.replace(/_/g, ' ')
    : t.addFarm.notAdded;

  const methodText = draft.farmingPreferences.farmingMethod
    ? draft.farmingPreferences.farmingMethod.replace(/_/g, ' ')
    : t.addFarm.notAdded;

  const patternText =
    draft.farmingPreferences.cultivationPatterns.length > 0
      ? draft.farmingPreferences.cultivationPatterns
          .map((p) => p.replace(/_/g, ' '))
          .join(', ')
      : t.addFarm.notAdded;

  const waterSourcesText =
    draft.waterResources.waterSources.length > 0
      ? draft.waterResources.waterSources.map((w) => w.replace(/_/g, ' ')).join(', ')
      : t.addFarm.notAdded;

  const irrigationText =
    draft.waterResources.irrigationMethods.length > 0
      ? draft.waterResources.irrigationMethods.map((m) => m.replace(/_/g, ' ')).join(', ')
      : t.addFarm.notAdded;

  const cropsText =
    draft.cropPreferences.preferredCropIds.length > 0
      ? draft.cropPreferences.preferredCropIds.join(', ')
      : draft.cropPreferences.needsCropSuggestions
      ? t.onboarding.cpNeedSuggestions
      : t.addFarm.notAdded;

  const livestockText =
    draft.livestockDetails.ownershipStatus === 'no_livestock'
      ? isTamil
        ? 'கால்நடைகள் இல்லை'
        : 'No livestock'
      : draft.livestockDetails.selectedTypes.length > 0
      ? draft.livestockDetails.selectedTypes.join(', ')
      : t.addFarm.notAdded;

  const handleSaveFarm = async () => {
    if (isSaving) return;
    setErrorMsg(null);
    setIsSaving(true);

    const res = await saveFinalFarm({ setAsActive });
    setIsSaving(false);

    if (!res.ok) {
      if (res.errorType === 'missing_name') {
        setErrorMsg(t.addFarm.farmNameRequiredError);
      } else if (res.errorType === 'missing_location') {
        setErrorMsg(t.addFarm.locationRequiredToSave);
      } else if (res.errorType === 'offline') {
        setErrorMsg(t.addFarm.offlineSaveError);
      } else {
        setErrorMsg(t.addFarm.saveError);
      }
      return;
    }

    Alert.alert(
      t.addFarm.title,
      res.pendingSync ? t.home.syncPending : t.addFarm.successToast
    );
    router.replace('/my-farms');
  };

  const handleDiscard = () => {
    Alert.alert(t.addFarm.discardConfirmTitle, t.addFarm.discardConfirmMessage, [
      { text: t.profile.editProfileCancel, style: 'cancel' },
      {
        text: t.addFarm.discardDraft,
        style: 'destructive',
        onPress: async () => {
          await discardDraft();
          router.replace('/my-farms');
        },
      },
    ]);
  };

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom, 20) + 28 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.hero, { paddingTop: Math.max(insets.top, 12) + 8 }]}>
          <Image source={HERO_BG} style={styles.heroBg} contentFit="cover" />
          <LinearGradient
            colors={['rgba(255,255,255,0.88)', 'rgba(255,255,255,0.45)', '#FFFFFF']}
            locations={[0, 0.55, 1]}
            style={styles.heroBg}
          />
          <View style={styles.topRow}>
            <Pressable
              onPress={() => router.back()}
              style={styles.backBtn}
              accessibilityRole="button"
            >
              <BackArrowIcon size={20} color="#142A10" />
            </Pressable>
            <KrishiGuardBrand compact variant="dark" />
            <View style={{ width: 44 }} />
          </View>
        </View>

        <View style={styles.body}>
          <OnboardingProgress
            currentStep={7}
            totalSteps={7}
            completedSteps={draft.completedSteps as any}
            currentStepTitle={t.addFarm.reviewStepLabel}
            isTamil={isTamil}
            stepLabel={isTamil ? 'படி 7 / 7' : 'Step 7 of 7'}
          />

          <View style={styles.headingWrap}>
            <Text style={[styles.title, isTamil && styles.tamilBold]}>
              {t.addFarm.reviewTitle}
            </Text>
            <Text style={[styles.subtitle, isTamil && styles.tamilBody]}>
              {t.addFarm.reviewSubtitle}
            </Text>
          </View>

          <ReviewSectionCard
            title={t.addFarm.sectionFarmLocation}
            lines={[
              draft.farmLocation.farmName || t.addFarm.notAdded,
              locationSummary,
            ]}
            editLabel={t.addFarm.editSection}
            onEdit={() =>
              router.push('/onboarding/farm-location?mode=add&returnTo=review')
            }
            isTamil={isTamil}
          />

          <ReviewSectionCard
            title={t.addFarm.sectionLandDetails}
            lines={[landAreaText, ownershipText]}
            editLabel={t.addFarm.editSection}
            onEdit={() =>
              router.push('/onboarding/land-details?mode=add&returnTo=review')
            }
            isTamil={isTamil}
          />

          <ReviewSectionCard
            title={t.addFarm.sectionFarmingMethod}
            lines={[
              `${t.addFarm.sectionFarmingMethod}: ${methodText}`,
              `${t.addFarm.sectionCultivationPattern}: ${patternText}`,
            ]}
            editLabel={t.addFarm.editSection}
            onEdit={() =>
              router.push('/onboarding/farming-preferences?mode=add&returnTo=review')
            }
            isTamil={isTamil}
          />

          <ReviewSectionCard
            title={t.addFarm.sectionWaterSources}
            lines={[
              `${t.addFarm.sectionWaterSources}: ${waterSourcesText}`,
              `${t.addFarm.sectionIrrigation}: ${irrigationText}`,
            ]}
            editLabel={t.addFarm.editSection}
            onEdit={() =>
              router.push('/onboarding/water-resources?mode=add&returnTo=review')
            }
            isTamil={isTamil}
          />

          <ReviewSectionCard
            title={t.addFarm.sectionCrops}
            lines={[cropsText]}
            editLabel={t.addFarm.editSection}
            onEdit={() =>
              router.push('/onboarding/crop-preferences?mode=add&returnTo=review')
            }
            isTamil={isTamil}
          />

          <ReviewSectionCard
            title={t.addFarm.sectionLivestock}
            lines={[livestockText]}
            editLabel={t.addFarm.editSection}
            onEdit={() =>
              router.push('/onboarding/livestock-details?mode=add&returnTo=review')
            }
            isTamil={isTamil}
          />

          <View style={styles.switchCard}>
            <Text style={[styles.switchLabel, isTamil && styles.tamilBold]}>
              {t.addFarm.setAsActiveLabel}
            </Text>
            <Switch
              value={setAsActive}
              onValueChange={setSetAsActive}
              trackColor={{ false: '#D8E4D2', true: '#A3D95C' }}
              thumbColor={setAsActive ? '#164521' : '#FFFFFF'}
            />
          </View>

          {errorMsg ? (
            <View style={styles.errorBox}>
              <Text style={[styles.errorText, isTamil && styles.tamilBody]}>
                {errorMsg}
              </Text>
            </View>
          ) : null}

          <Pressable
            style={styles.primaryBtn}
            onPress={handleSaveFarm}
            disabled={isSaving}
          >
            {isSaving ? (
              <View style={styles.busyRow}>
                <ActivityIndicator size="small" color="#FFFFFF" />
                <Text style={[styles.primaryBtnText, isTamil && styles.tamilBold]}>
                  {t.addFarm.savingFarm}
                </Text>
              </View>
            ) : (
              <Text style={[styles.primaryBtnText, isTamil && styles.tamilBold]}>
                {t.addFarm.saveFarmButton}
              </Text>
            )}
          </Pressable>

          <View style={styles.secondaryRow}>
            <Pressable
              style={styles.secondaryBtn}
              onPress={() => router.replace('/my-farms')}
              disabled={isSaving}
            >
              <Text style={[styles.secondaryBtnText, isTamil && styles.tamilBold]}>
                {t.addFarm.saveAndExit}
              </Text>
            </Pressable>
            <Pressable
              style={styles.discardBtn}
              onPress={handleDiscard}
              disabled={isSaving}
            >
              <Text style={[styles.discardBtnText, isTamil && styles.tamilBold]}>
                {t.addFarm.discardDraft}
              </Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF' },
  center: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 14,
  },
  emptyTitle: { fontFamily: 'Sora_700Bold', fontSize: 17, color: '#142A10' },
  scroll: { flex: 1, backgroundColor: '#FFFFFF' },
  scrollContent: { backgroundColor: '#FFFFFF' },
  hero: { paddingHorizontal: 16, paddingBottom: 20, position: 'relative' },
  heroBg: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { paddingHorizontal: 16, gap: 12 },
  headingWrap: { gap: 4, marginTop: 4 },
  title: { fontFamily: 'Sora_800ExtraBold', fontSize: 24, color: '#142A10' },
  subtitle: { fontFamily: 'Manrope_500Medium', fontSize: 13.5, color: '#536052' },
  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#DCE8D6',
    padding: 14,
    gap: 6,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  sectionTitle: { fontFamily: 'Sora_700Bold', fontSize: 14.5, color: '#142A10', flex: 1 },
  editPill: {
    backgroundColor: '#EDF6E5',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  editPillText: { fontFamily: 'Manrope_700Bold', fontSize: 12, color: '#164521' },
  sectionLines: { gap: 2 },
  sectionLine: { fontFamily: 'Manrope_500Medium', fontSize: 13, color: '#536052' },
  switchCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#EDF6E5',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  switchLabel: { fontFamily: 'Manrope_700Bold', fontSize: 14, color: '#142A10', flex: 1 },
  errorBox: { backgroundColor: '#FFF0F0', borderRadius: 14, padding: 12 },
  errorText: { fontFamily: 'Manrope_600SemiBold', fontSize: 13, color: '#C62828' },
  primaryBtn: {
    backgroundColor: '#164521',
    borderRadius: 999,
    minHeight: 54,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    marginTop: 4,
  },
  primaryBtnText: { fontFamily: 'Manrope_700Bold', fontSize: 15.5, color: '#FFFFFF' },
  busyRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  secondaryRow: { flexDirection: 'row', gap: 10 },
  secondaryBtn: {
    flex: 1,
    backgroundColor: '#EDF6E5',
    borderRadius: 999,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: { fontFamily: 'Manrope_700Bold', fontSize: 13.5, color: '#164521' },
  discardBtn: {
    flex: 1,
    backgroundColor: '#FFF0F0',
    borderRadius: 999,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  discardBtnText: { fontFamily: 'Manrope_700Bold', fontSize: 13.5, color: '#C62828' },
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
  tamilBody: { fontFamily: 'NotoSansTamil_500Medium' },
});
