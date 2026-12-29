import React, { useEffect, useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Image, type ImageProps } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { KrishiGuardBrand } from '../../components/welcome/KrishiGuardBrand';
import { OnboardingProgress } from '../../components/onboarding/OnboardingProgress';
import { ExperienceSelectionCard } from '../../components/onboarding/ExperienceSelectionCard';
import { OnboardingContinueButton } from '../../components/onboarding/OnboardingContinueButton';
import { useAuth, useLanguage, useOnboarding } from '../../hooks';
import { colors } from '../../theme/colors';
import { radii, spacing } from '../../theme/spacing';
import { fontFamilies } from '../../theme/typography';
import {
  isValidFarmingExperienceId,
  TOTAL_ONBOARDING_STEPS,
  type FarmingExperienceId,
} from '../../types/onboarding';
import type { AuthErrorCode } from '../../types';

const HERO_BG = require('../../assets/images/onboarding/farming-experience/farming-experience-background.webp');

const EXPERIENCE_IMAGES: Record<FarmingExperienceId, ImageProps['source']> = {
  new_to_farming: require('../../assets/images/onboarding/farming-experience/new-to-farming.webp'),
  less_than_5_years: require('../../assets/images/onboarding/farming-experience/beginner-farmer.webp'),
  five_to_ten_years: require('../../assets/images/onboarding/farming-experience/experienced-farmer.webp'),
  more_than_ten_years: require('../../assets/images/onboarding/farming-experience/senior-farmer.webp'),
};

export default function FarmingExperienceScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { language, t } = useLanguage();
  const { session, isAuthenticated, isHydrating } = useAuth();
  const {
    draft,
    completedSteps,
    updateFarmingExperienceDraft,
    saveFarmingExperienceAndContinue,
  } = useOnboarding();
  const isTamil = language === 'ta';

  // Default to null — NEVER arbitrarily preselect an option without saved data.
  const [selected, setSelected] = useState<FarmingExperienceId | null>(() => {
    if (draft?.farmingExperience && isValidFarmingExperienceId(draft.farmingExperience)) {
      return draft.farmingExperience;
    }
    if (session?.user?.farmingExperience && isValidFarmingExperienceId(session.user.farmingExperience)) {
      return session.user.farmingExperience;
    }
    return null;
  });
  const [isSaving, setIsSaving] = useState(false);
  const [errorCode, setErrorCode] = useState<AuthErrorCode | null>(null);

  // Restore saved draft or server value once hydrated
  useEffect(() => {
    if (selected) return;
    if (draft?.farmingExperience && isValidFarmingExperienceId(draft.farmingExperience)) {
      setSelected(draft.farmingExperience);
    } else if (session?.user?.farmingExperience && isValidFarmingExperienceId(session.user.farmingExperience)) {
      setSelected(session.user.farmingExperience);
    }
  }, [draft?.farmingExperience, session?.user?.farmingExperience, selected]);

  // Auth guard
  useEffect(() => {
    if (!isHydrating && !isAuthenticated) {
      router.replace('/auth');
    }
  }, [isHydrating, isAuthenticated, router]);

  const isTablet = width >= 600;
  const isCompactHeight = height < 680;
  const heroHeight = isTablet
    ? Math.min(Math.round(height * 0.25), 255)
    : isCompactHeight
      ? Math.max(168, Math.round(height * 0.24))
      : Math.min(220, Math.round(height * 0.255));
  const horizontalPad = isTablet ? spacing.xxxl : 20;

  const stepLabel = t.onboarding.stepLabel
    .replace('{{step}}', '2')
    .replace('{{total}}', String(TOTAL_ONBOARDING_STEPS));

  const options = useMemo(
    () => [
      {
        id: 'new_to_farming' as const,
        title: t.onboarding.expNewTitle,
        description: t.onboarding.expNewDesc,
        image: EXPERIENCE_IMAGES.new_to_farming,
      },
      {
        id: 'less_than_5_years' as const,
        title: t.onboarding.expBeginnerTitle,
        description: t.onboarding.expBeginnerDesc,
        image: EXPERIENCE_IMAGES.less_than_5_years,
      },
      {
        id: 'five_to_ten_years' as const,
        title: t.onboarding.expExperiencedTitle,
        description: t.onboarding.expExperiencedDesc,
        image: EXPERIENCE_IMAGES.five_to_ten_years,
      },
      {
        id: 'more_than_ten_years' as const,
        title: t.onboarding.expSeniorTitle,
        description: t.onboarding.expSeniorDesc,
        image: EXPERIENCE_IMAGES.more_than_ten_years,
      },
    ],
    [t]
  );

  const handleSelect = (id: FarmingExperienceId) => {
    setErrorCode(null);
    setSelected(id);
    updateFarmingExperienceDraft(id);
  };

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/onboarding/personal-details');
    }
  };

  const handleContinue = async () => {
    if (!selected || isSaving) return;
    setErrorCode(null);
    setIsSaving(true);

    const result = await saveFarmingExperienceAndContinue(selected);
    setIsSaving(false);

    if (!result.ok) {
      setErrorCode(result.errorCode ?? 'unknown');
      return;
    }

    router.push('/onboarding/farm-location');
  };

  const effectiveCompleted: readonly (1 | 2 | 3 | 4 | 5 | 6 | 7 | 8)[] =
    completedSteps.includes(1) ? completedSteps : [1, ...completedSteps];

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />

      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        {/* Clean Cinematic Farmer Hero */}
        <View style={[styles.heroContainer, { height: heroHeight }]}>
          <Image
            source={HERO_BG}
            style={[styles.heroImage, { height: Math.round(heroHeight * 1.95) }]}
            contentFit="cover"
            contentPosition={{ top: '2%', left: '50%' }}
            priority="high"
            accessibilityLabel="Smiling Tamil farmer in white shirt and green towel against golden sunrise paddy fields and temple tower"
          />

          <LinearGradient
            colors={[
              'rgba(247, 249, 243, 0.78)',
              'rgba(247, 249, 243, 0.28)',
              'rgba(247, 249, 243, 0)',
            ]}
            locations={[0, 0.52, 1]}
            style={styles.skyScrim}
            pointerEvents="none"
          />

          <View
            style={[
              styles.topBar,
              {
                paddingTop: Math.max(insets.top, 10) + 4,
                paddingHorizontal: horizontalPad,
              },
            ]}
          >
            <Pressable
              onPress={handleBack}
              accessibilityRole="button"
              accessibilityLabel={t.onboarding.backLabel}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              style={({ pressed }) => [styles.frostedBackBtn, pressed && styles.pressed]}
            >
              <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
                <Path
                  d="M19 12H5M5 12L11 6M5 12L11 18"
                  stroke={colors.onboardingForest}
                  strokeWidth="2.3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </Svg>
            </Pressable>

            <View style={styles.brandWrap}>
              <KrishiGuardBrand variant="dark" centered compact />
            </View>
          </View>

          <View style={styles.curveWrap} pointerEvents="none">
            <Svg
              viewBox="0 0 400 40"
              preserveAspectRatio="none"
              style={styles.curveSvg}
            >
              <Path
                d="M0 40 L0 26 C64 4, 146 0, 218 14 C290 28, 352 24, 400 12 L400 40 Z"
                fill={colors.onboardingBg}
              />
            </Svg>
          </View>
        </View>

        {/* Warm-White Selection Surface */}
        <View style={styles.sheetHost}>
          <View
            style={[
              styles.sheet,
              {
                paddingHorizontal: horizontalPad,
                paddingBottom: Math.max(insets.bottom, 18) + 12,
              },
            ]}
          >
            {/* Dynamic Reusable 8-Step Plant Progress — Step 2 Active */}
            <OnboardingProgress
              currentStep={2}
              totalSteps={TOTAL_ONBOARDING_STEPS}
              completedSteps={effectiveCompleted}
              currentStepTitle={t.onboarding.farmingExperienceTitle}
              isTamil={isTamil}
              stepLabel={stepLabel}
            />

            {/* Heading with hand-and-seedling outline icon */}
            <View style={styles.headingBlock}>
              <View style={styles.headingRow}>
                <Svg width={26} height={26} viewBox="0 0 24 24" fill="none">
                  <Path
                    d="M12 13V8M12 8C12 5.5 14 4 16.5 4C16.5 6.5 15 8 12 8Z"
                    stroke={colors.onboardingForest}
                    strokeWidth="1.9"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <Path
                    d="M12 10C10 10 8.5 8.5 8.5 6.5C10.5 6.5 12 8 12 10Z"
                    stroke={colors.onboardingForest}
                    strokeWidth="1.9"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <Path
                    d="M4 17.5h4.5c1.6 0 2.6.8 4 1.5 1.3.6 3.5.6 5.5-.6l2-1.4"
                    stroke={colors.onboardingForest}
                    strokeWidth="1.9"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <Path
                    d="M4 15.5v4"
                    stroke={colors.onboardingForest}
                    strokeWidth="1.9"
                    strokeLinecap="round"
                  />
                </Svg>
                <Text
                  style={[styles.heading, isTamil && styles.headingTamil]}
                  accessibilityRole="header"
                  allowFontScaling
                  maxFontSizeMultiplier={1.25}
                >
                  {t.onboarding.farmingExperienceTitle}
                </Text>
              </View>
              <Text
                style={[styles.question, isTamil && styles.questionTamil]}
                allowFontScaling
                maxFontSizeMultiplier={1.3}
              >
                {t.onboarding.farmingExperienceQuestion}
              </Text>
            </View>

            {errorCode && (
              <View style={styles.errorBanner} accessibilityRole="alert">
                <Text style={[styles.errorText, isTamil && styles.tamilText]}>
                  {t.auth.errors[errorCode]}
                </Text>
              </View>
            )}

            {/* Four Vertically Stacked Selectable Photographic Cards */}
            <View
              style={styles.cardsStack}
              accessibilityRole="radiogroup"
              accessibilityLabel={t.onboarding.farmingExperienceTitle}
            >
              {options.map((opt) => (
                <ExperienceSelectionCard
                  key={opt.id}
                  id={opt.id}
                  title={opt.title}
                  description={opt.description}
                  image={opt.image}
                  selected={selected === opt.id}
                  disabled={isSaving}
                  isTamil={isTamil}
                  onPress={() => handleSelect(opt.id)}
                  accessibilityLabel={`${opt.title}, ${opt.description}`}
                />
              ))}
            </View>

            {/* Primary Continue Button (disabled until a valid selection is made) */}
            <View style={styles.ctaWrap}>
              <OnboardingContinueButton
                label={errorCode ? t.onboarding.retryButton : t.onboarding.continueButton}
                isTamil={isTamil}
                onPress={handleContinue}
                loading={isSaving}
                disabled={!selected}
                accessibilityHint={t.onboarding.continueHint}
              />
            </View>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.onboardingBg,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    backgroundColor: colors.onboardingBg,
  },
  heroContainer: {
    width: '100%',
    position: 'relative',
    overflow: 'hidden',
    backgroundColor: '#E4ECDF',
  },
  heroImage: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    width: '100%',
  },
  skyScrim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '46%',
  },
  topBar: {
    zIndex: 4,
    flexDirection: 'row',
    alignItems: 'center',
  },
  frostedBackBtn: {
    width: 38,
    height: 38,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.85)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.72,
  },
  brandWrap: {
    flex: 1,
    paddingRight: 38,
    alignItems: 'center',
  },
  curveWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: -1,
    height: 36,
    zIndex: 3,
  },
  curveSvg: {
    width: '100%',
    height: 36,
  },
  sheetHost: {
    flex: 1,
    width: '100%',
    backgroundColor: colors.onboardingBg,
    alignItems: 'center',
  },
  sheet: {
    width: '100%',
    maxWidth: 460,
    flex: 1,
    paddingTop: 4,
    gap: 14,
  },
  headingBlock: {
    alignItems: 'flex-start',
    gap: 4,
  },
  headingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  heading: {
    fontFamily: fontFamilies.outfitExtraBold,
    fontSize: 24,
    lineHeight: 30,
    color: colors.onboardingText,
    letterSpacing: -0.4,
  },
  headingTamil: {
    fontFamily: fontFamilies.tamilBold,
    fontSize: 21,
    lineHeight: 29,
    letterSpacing: 0,
  },
  question: {
    fontFamily: fontFamilies.figtreeRegular,
    fontSize: 14,
    lineHeight: 20,
    color: colors.onboardingTextMuted,
  },
  questionTamil: {
    fontFamily: fontFamilies.tamilMedium,
    fontSize: 13.5,
    lineHeight: 21,
  },
  errorBanner: {
    paddingVertical: 9,
    paddingHorizontal: 13,
    borderRadius: 12,
    backgroundColor: colors.errorBg,
    borderWidth: 1,
    borderColor: colors.errorBorder,
  },
  errorText: {
    fontFamily: fontFamilies.figtreeRegular,
    fontSize: 13,
    lineHeight: 18,
    color: colors.errorText,
  },
  tamilText: {
    fontFamily: fontFamilies.tamilMedium,
  },
  cardsStack: {
    width: '100%',
    gap: 11,
  },
  ctaWrap: {
    marginTop: 'auto',
    paddingTop: 10,
  },
});
