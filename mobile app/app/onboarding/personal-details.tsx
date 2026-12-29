import React, { useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { KrishiGuardBrand } from '../../components/welcome/KrishiGuardBrand';
import { ProfilePhotoCard } from '../../components/onboarding/ProfilePhotoCard';
import {
  OnboardingTextField,
  type OnboardingInputRef,
} from '../../components/onboarding/OnboardingTextField';
import { OnboardingContinueButton } from '../../components/onboarding/OnboardingContinueButton';
import { useAuth, useLanguage, useOnboarding } from '../../hooks';
import { resolveServerOnboardingDestination } from '../../services/onboardingGateService';
import { colors } from '../../theme/colors';
import { radii, spacing } from '../../theme/spacing';
import { fontFamilies } from '../../theme/typography';
import type { AuthErrorCode } from '../../types';

const ONBOARDING_BG = require('../../assets/images/onboarding/personal-details-background.webp');

export default function PersonalDetailsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { language, t } = useLanguage();
  const { session, isAuthenticated, isHydrating } = useAuth();
  const {
    draft,
    updatePersonalDetails,
    savePersonalDetailsAndContinue,
  } = useOnboarding();
  const isTamil = language === 'ta';

  const [fullName, setFullName] = useState(
    draft?.personalDetails.fullName || session?.user?.name || ''
  );
  const [preferredName, setPreferredName] = useState(
    draft?.personalDetails.preferredName || ''
  );
  const [isSaving, setIsSaving] = useState(false);
  const [errorCode, setErrorCode] = useState<AuthErrorCode | null>(null);
  const [photoNotice, setPhotoNotice] = useState<string | null>(null);

  const preferredNameRef = useRef<OnboardingInputRef>(null);

  // Sync draft values when user-scoped draft hydrates from AsyncStorage
  useEffect(() => {
    if (draft?.personalDetails.fullName && !fullName) {
      setFullName(draft.personalDetails.fullName);
    } else if (!fullName && session?.user?.name) {
      setFullName(session.user.name);
    }
    if (draft?.personalDetails.preferredName && !preferredName) {
      setPreferredName(draft.personalDetails.preferredName);
    }
  }, [draft?.personalDetails.fullName, draft?.personalDetails.preferredName, session?.user?.name, fullName, preferredName]);

  // Enforce authentication guard + prevent completed users from re-entering onboarding
  useEffect(() => {
    if (isHydrating) return;
    if (!isAuthenticated || !session) {
      router.replace('/auth');
      return;
    }
    let active = true;
    resolveServerOnboardingDestination(session).then((res) => {
      if (!active || !res.ok || !res.resolution) return;
      if (res.resolution.state === 'complete') {
        router.replace('/home');
      }
    });
    return () => {
      active = false;
    };
  }, [isHydrating, isAuthenticated, session, router]);

  // Stabilize layout height across soft-keyboard resize events on Android
  const stableMetricsRef = useRef({ width, height });
  if (
    Math.abs(width - stableMetricsRef.current.width) > 1 ||
    height > stableMetricsRef.current.height
  ) {
    stableMetricsRef.current = { width, height };
  }
  const layoutHeight = stableMetricsRef.current.height;

  const isTablet = width >= 600;
  const isCompactHeight = layoutHeight < 680;

  // Balanced compact cinematic header keeping farmer face fully visible
  const heroHeight = isTablet
    ? Math.min(Math.round(layoutHeight * 0.27), 270)
    : isCompactHeight
      ? Math.max(176, Math.round(layoutHeight * 0.26))
      : Math.min(238, Math.round(layoutHeight * 0.275));

  const horizontalPad = isTablet ? spacing.xxxl : 22;

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/home');
    }
  };

  const handlePhotoPress = () => {
    setPhotoNotice(t.onboarding.photoUnavailableNotice);
  };

  const handleContinue = async () => {
    if (isSaving) return;
    setErrorCode(null);
    setPhotoNotice(null);
    setIsSaving(true);

    const result = await savePersonalDetailsAndContinue({
      fullName,
      preferredName,
      profilePhotoUri:
        draft?.personalDetails.profilePhotoUri || session?.user?.profile_img || '',
    });

    setIsSaving(false);

    if (!result.ok) {
      setErrorCode(result.errorCode ?? 'unknown');
      return;
    }

    router.push('/onboarding/farming-experience');
  };

  const photoUri =
    draft?.personalDetails.profilePhotoUri || session?.user?.profile_img || '';

  const content = (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={styles.scrollContent}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      bounces={false}
    >
      {/* Compact Cinematic Agricultural Header */}
      <View style={[styles.heroContainer, { height: heroHeight }]}>
        <Image
          source={ONBOARDING_BG}
          style={[styles.heroImage, { height: Math.round(heroHeight * 2.55) }]}
          contentFit="cover"
          contentPosition={{ top: '2%', left: '50%' }}
          priority="high"
          accessibilityLabel="Smiling Tamil farmer in white shirt and green shoulder towel against golden sunrise paddy fields and temple tower"
        />

        {/* Subtle sky gradient for crisp logo & frosted back-button contrast */}
        <LinearGradient
          colors={[
            'rgba(247, 249, 243, 0.78)',
            'rgba(247, 249, 243, 0.30)',
            'rgba(247, 249, 243, 0)',
          ]}
          locations={[0, 0.52, 1]}
          style={styles.skyScrim}
          pointerEvents="none"
        />

        {/* Safe-area top navigation: compact frosted-glass back button + neat centered logo */}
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

        {/* Smooth, minimal curved transition into warm-white background */}
        <View style={styles.curveWrap} pointerEvents="none">
          <Svg
            viewBox="0 0 400 42"
            preserveAspectRatio="none"
            style={styles.curveSvg}
          >
            <Path
              d="M0 42 L0 26 C64 4, 146 0, 218 14 C290 28, 352 24, 400 12 L400 42 Z"
              fill={colors.onboardingBg}
            />
          </Svg>
        </View>
      </View>

      {/* Clean Warm-White Form Area */}
      <View style={styles.sheetHost}>
        {/* Subtle non-interactive botanical corner accents */}
        <Svg
          width={76}
          height={76}
          viewBox="0 0 100 100"
          style={styles.decorLeft}
          pointerEvents="none"
        >
          <Path
            d="M0 100 C8 68, 28 46, 56 32 C40 58, 30 78, 26 100 Z"
            fill="rgba(168, 220, 89, 0.20)"
          />
          <Path
            d="M0 100 C20 80, 44 68, 72 64 C50 80, 32 90, 16 100 Z"
            fill="rgba(20, 61, 36, 0.08)"
          />
        </Svg>
        <Svg
          width={76}
          height={76}
          viewBox="0 0 100 100"
          style={styles.decorRight}
          pointerEvents="none"
        >
          <Path
            d="M100 100 C92 68, 72 46, 44 32 C60 58, 70 78, 74 100 Z"
            fill="rgba(168, 220, 89, 0.20)"
          />
          <Path
            d="M100 100 C80 80, 56 68, 28 64 C50 80, 68 90, 84 100 Z"
            fill="rgba(20, 61, 36, 0.08)"
          />
        </Svg>

        <View
          style={[
            styles.sheet,
            {
              paddingHorizontal: horizontalPad,
              paddingBottom: Math.max(insets.bottom, 18) + 12,
            },
          ]}
        >
          {/* Heading Block (Outfit Bold + Figtree Regular) */}
          <View style={styles.headingBlock}>
            <Text
              style={[styles.heading, isTamil && styles.headingTamil]}
              accessibilityRole="header"
              allowFontScaling
              maxFontSizeMultiplier={1.25}
            >
              {t.onboarding.personalDetailsTitle}
            </Text>
            <Text
              style={[styles.subtitle, isTamil && styles.subtitleTamil]}
              allowFontScaling
              maxFontSizeMultiplier={1.3}
            >
              {t.onboarding.personalDetailsSubtitle}
            </Text>
          </View>

          {/* Compact Sage-Tinted Profile Photo Upload Card */}
          <ProfilePhotoCard
            photoUri={photoUri}
            label={t.onboarding.profilePhotoLabel}
            optionalTag={t.onboarding.optionalTag}
            hint={t.onboarding.profilePhotoHint}
            isTamil={isTamil}
            onPress={handlePhotoPress}
          />

          {photoNotice && (
            <View style={styles.infoBanner} accessibilityRole="alert">
              <Text style={[styles.infoText, isTamil && styles.infoTextTamil]}>
                {photoNotice}
              </Text>
            </View>
          )}

          {errorCode && (
            <View style={styles.errorBanner} accessibilityRole="alert">
              <Text style={[styles.errorText, isTamil && styles.infoTextTamil]}>
                {t.auth.errors[errorCode]}
              </Text>
            </View>
          )}

          {/* Compact Premium Rounded Inputs */}
          <View style={styles.fieldsStack}>
            <OnboardingTextField
              label={t.onboarding.fullNameLabel}
              required
              value={fullName}
              onChangeText={(text) => {
                setFullName(text);
                updatePersonalDetails({ fullName: text });
                if (errorCode) setErrorCode(null);
              }}
              placeholder={t.onboarding.fullNamePlaceholder}
              icon="user"
              isTamil={isTamil}
              autoCapitalize="words"
              autoComplete="name"
              textContentType="name"
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => preferredNameRef.current?.focus()}
              hasError={errorCode === 'missing_fields' && !fullName.trim()}
            />

            <OnboardingTextField
              ref={preferredNameRef}
              label={t.onboarding.preferredNameLabel}
              optionalTag={t.onboarding.optionalTag}
              value={preferredName}
              onChangeText={(text) => {
                setPreferredName(text);
                updatePersonalDetails({ preferredName: text });
              }}
              placeholder={t.onboarding.preferredNamePlaceholder}
              icon="leaf"
              isTamil={isTamil}
              autoCapitalize="words"
              returnKeyType="done"
              onSubmitEditing={handleContinue}
            />
          </View>

          {/* Balanced Bottom Action Area */}
          <View style={styles.ctaWrap}>
            <OnboardingContinueButton
              label={errorCode ? t.onboarding.retryButton : t.onboarding.continueButton}
              isTamil={isTamil}
              onPress={handleContinue}
              loading={isSaving}
              accessibilityHint={t.onboarding.continueHint}
            />
          </View>
        </View>
      </View>
    </ScrollView>
  );

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      {Platform.OS === 'ios' ? (
        <KeyboardAvoidingView style={styles.flex} behavior="padding">
          {content}
        </KeyboardAvoidingView>
      ) : (
        content
      )}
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
    height: 38,
    zIndex: 3,
  },
  curveSvg: {
    width: '100%',
    height: 38,
  },
  sheetHost: {
    flex: 1,
    width: '100%',
    backgroundColor: colors.onboardingBg,
    alignItems: 'center',
    position: 'relative',
    overflow: 'hidden',
  },
  decorLeft: {
    position: 'absolute',
    left: -6,
    bottom: -6,
    zIndex: 0,
  },
  decorRight: {
    position: 'absolute',
    right: -6,
    bottom: -6,
    zIndex: 0,
  },
  sheet: {
    width: '100%',
    maxWidth: 460,
    flex: 1,
    paddingTop: 6,
    gap: 16,
    zIndex: 2,
  },
  headingBlock: {
    alignItems: 'flex-start',
    gap: 4,
  },
  heading: {
    fontFamily: fontFamilies.outfitExtraBold,
    fontSize: 25,
    lineHeight: 30,
    color: colors.onboardingText,
    letterSpacing: -0.4,
  },
  headingTamil: {
    fontFamily: fontFamilies.tamilBold,
    fontSize: 22,
    lineHeight: 30,
    letterSpacing: 0,
  },
  subtitle: {
    fontFamily: fontFamilies.figtreeRegular,
    fontSize: 14,
    lineHeight: 20,
    color: colors.onboardingTextMuted,
  },
  subtitleTamil: {
    fontFamily: fontFamilies.tamilMedium,
    fontSize: 13.5,
    lineHeight: 21,
  },
  infoBanner: {
    paddingVertical: 9,
    paddingHorizontal: 13,
    borderRadius: 12,
    backgroundColor: colors.onboardingSage,
    borderWidth: 1,
    borderColor: colors.onboardingBorder,
  },
  infoText: {
    fontFamily: fontFamilies.figtreeRegular,
    fontSize: 12.5,
    lineHeight: 18,
    color: colors.onboardingForest,
  },
  infoTextTamil: {
    fontFamily: fontFamilies.tamilMedium,
    lineHeight: 20,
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
  fieldsStack: {
    gap: 13,
  },
  ctaWrap: {
    marginTop: 'auto',
    paddingTop: 12,
  },
});
