import React, { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { KrishiGuardBrand } from '../components/welcome/KrishiGuardBrand';
import { RegisterInputField, type RegisterInputRef } from '../components/ui/RegisterInputField';
import { PrimaryActionButton } from '../components/ui/PrimaryActionButton';
import { GoogleSignInButton } from '../components/ui/GoogleSignInButton';
import { useAuth, useLanguage } from '../hooks';
import { colors } from '../theme/colors';
import { radii, spacing } from '../theme/spacing';
import { fontFamilies } from '../theme/typography';
import type { AuthErrorCode } from '../types';

const REGISTER_BG = require('../assets/images/register-farm-background.webp');

type FeedbackKind = 'error' | 'info';

interface FormFeedback {
  kind: FeedbackKind;
  code: AuthErrorCode;
}

export default function RegisterScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    oauth?: string;
    name?: string;
    email?: string;
    profileImg?: string;
  }>();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { language, t } = useLanguage();
  const { register, completeOAuthRegistration, signInWithGoogle } = useAuth();
  const isTamil = language === 'ta';

  // Google account completion mode (409 oauth_needs_registration from POST /api/auth/google)
  const [googleDraft, setGoogleDraft] = useState<{
    name: string;
    email: string;
    profileImg: string;
  } | null>(
    params.oauth === 'google' && params.email
      ? {
          name: params.name || '',
          email: params.email,
          profileImg: params.profileImg || '',
        }
      : null
  );
  const isGoogleCompletion = Boolean(googleDraft);

  const [name, setName] = useState(params.name || '');
  const [email, setEmail] = useState(params.email || '');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [feedback, setFeedback] = useState<FormFeedback | null>(null);

  const emailRef = useRef<RegisterInputRef>(null);
  const phoneRef = useRef<RegisterInputRef>(null);
  const passwordRef = useRef<RegisterInputRef>(null);
  const confirmPasswordRef = useRef<RegisterInputRef>(null);

  // Stabilize layout height across soft-keyboard resize events on Android.
  const stableMetricsRef = useRef({ width, height });
  if (
    Math.abs(width - stableMetricsRef.current.width) > 1 ||
    height > stableMetricsRef.current.height
  ) {
    stableMetricsRef.current = { width, height };
  }
  const layoutHeight = stableMetricsRef.current.height;

  const isTablet = width >= 600;
  const isSmallWidth = width <= 360;
  const isVeryNarrow = width < 340;
  const isCompactHeight = layoutHeight < 680;
  const isVeryShort = layoutHeight < 600;

  // Cinematic sunrise hero strip (24–27% height on standard Android phones)
  const topHeroHeight = isTablet
    ? Math.min(Math.round(layoutHeight * 0.28), 290)
    : isVeryShort
      ? Math.max(118, Math.round(layoutHeight * 0.21))
      : isCompactHeight
        ? Math.max(144, Math.round(layoutHeight * 0.23))
        : Math.min(216, Math.round(layoutHeight * 0.255));

  const horizontalPad = isTablet ? spacing.xxxl : isSmallWidth ? spacing.lg : spacing.xl;
  const headingSize = isCompactHeight ? 21 : isSmallWidth ? 22 : isTamil ? 22 : 26;

  // Restrained entrance translation (content visible immediately on frame 0)
  const panelTranslateY = useRef(new Animated.Value(8)).current;

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (!mounted) return;
        if (enabled) {
          panelTranslateY.setValue(0);
          return;
        }
        Animated.timing(panelTranslateY, {
          toValue: 0,
          duration: 260,
          useNativeDriver: true,
        }).start();
      })
      .catch(() => {
        panelTranslateY.setValue(0);
      });

    return () => {
      mounted = false;
    };
  }, [panelTranslateY]);

  const busy = isSubmitting || isGoogleLoading;

  const handleBackToSignIn = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/auth');
    }
  };

  const handleSubmit = async () => {
    if (busy) return;
    setFeedback(null);
    setIsSubmitting(true);

    const result = googleDraft
      ? await completeOAuthRegistration({
          name,
          email: googleDraft.email,
          phone,
          profile_img: googleDraft.profileImg,
        })
      : await register({
          name,
          email,
          phone,
          password,
          confirmPassword,
        });

    setIsSubmitting(false);

    if (!result.ok) {
      setFeedback({
        kind: 'error',
        code: result.errorCode ?? 'unknown',
      });
      return;
    }

    router.replace('/post-auth');
  };

  const handleGoogleContinue = async () => {
    if (busy) return;
    setFeedback(null);
    setIsGoogleLoading(true);

    const result = await signInWithGoogle();
    setIsGoogleLoading(false);

    if (!result.ok) {
      if (result.errorCode === 'oauth_needs_registration' && result.suggestedOAuthProfile) {
        const suggested = result.suggestedOAuthProfile;
        setGoogleDraft({
          name: suggested.name || '',
          email: suggested.email || '',
          profileImg: suggested.profile_img || '',
        });
        setName(suggested.name || '');
        setEmail(suggested.email || '');
        setFeedback({
          kind: 'info',
          code: 'oauth_needs_registration',
        });
        return;
      }

      const code = result.errorCode ?? 'oauth_not_configured';
      setFeedback({
        kind:
          code === 'oauth_not_configured' || code === 'oauth_cancelled'
            ? 'info'
            : 'error',
        code,
      });
      return;
    }

    router.replace('/post-auth');
  };

  const hasNameError = feedback?.kind === 'error' && feedback.code === 'missing_fields' && !name.trim();
  const hasEmailError =
    feedback?.kind === 'error' &&
    (feedback.code === 'invalid_email' ||
      feedback.code === 'user_exists' ||
      (feedback.code === 'missing_fields' && !email.trim()));
  const hasPhoneError =
    feedback?.kind === 'error' &&
    (feedback.code === 'invalid_phone' ||
      (feedback.code === 'missing_fields' && !phone.trim()));
  const hasPasswordError =
    feedback?.kind === 'error' &&
    (feedback.code === 'password_too_short' ||
      (feedback.code === 'missing_fields' && !password));
  const hasConfirmError =
    feedback?.kind === 'error' &&
    (feedback.code === 'password_mismatch' ||
      (feedback.code === 'missing_fields' && !confirmPassword));

  const scrollContent = (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={styles.scrollContent}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      bounces={false}
    >
      {/* Upper Cinematic Agricultural Hero */}
      <View style={[styles.heroContainer, { height: topHeroHeight }]}>
        <Image
          source={REGISTER_BG}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          contentPosition={{ bottom: '0%', left: '50%' }}
          priority="high"
          accessibilityLabel="Tamil Nadu agricultural sunrise landscape with coconut trees, temple tower, green paddy fields, and red tractor"
        />

        {/* Subtle top sky scrim for high-contrast branding */}
        <LinearGradient
          colors={[colors.skyScrimTop, colors.skyScrimMid, colors.skyScrimClear]}
          locations={[0, 0.56, 1]}
          style={styles.skyScrim}
          pointerEvents="none"
        />

        <View
          style={[
            styles.topBar,
            {
              paddingTop: Math.max(insets.top, 10) + (isCompactHeight ? 2 : 8),
              paddingHorizontal: horizontalPad,
            },
          ]}
        >
          <View style={styles.backRow}>
            <Pressable
              onPress={handleBackToSignIn}
              accessibilityRole="button"
              accessibilityLabel={t.register.backToSignIn}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              style={({ pressed }) => [styles.backButton, pressed && styles.backPressed]}
            >
              <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
                <Path
                  d="M19 12H5M5 12L11 6M5 12L11 18"
                  stroke={colors.deepForest}
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </Svg>
            </Pressable>
          </View>

          <View
            style={[
              styles.brandWrap,
              isCompactHeight && styles.brandWrapCompact,
              isVeryNarrow && styles.brandWrapNarrow,
            ]}
          >
            <KrishiGuardBrand
              variant="dark"
              centered
              compact={isCompactHeight || isVeryNarrow}
            />
          </View>
        </View>

        {/* Organic asymmetric curved transition matching approved reference */}
        <View style={styles.curveWrap} pointerEvents="none">
          <Svg
            viewBox="0 0 400 54"
            preserveAspectRatio="none"
            style={styles.curveSvg}
          >
            <Path
              d="M0 54 L0 30 C44 2, 118 0, 184 18 C252 36, 332 34, 400 22 L400 54 Z"
              fill={colors.ivorySurface}
            />
          </Svg>
        </View>
      </View>

      {/* Warm Ivory Registration Surface */}
      <View style={styles.sheetHost}>
        <Animated.View
          style={[
            styles.sheet,
            isCompactHeight && styles.sheetCompact,
            {
              paddingHorizontal: horizontalPad,
              paddingBottom: Math.max(insets.bottom, 18) + (isCompactHeight ? 10 : 18),
              transform: [{ translateY: panelTranslateY }],
            },
          ]}
        >
          {/* Heading with subtle botanical sprout accent */}
          <View style={styles.headingBlock}>
            <View style={styles.headingRow}>
              <View style={styles.headingSprout} pointerEvents="none">
                <Svg width={26} height={26} viewBox="0 0 28 28" fill="none">
                  <Path
                    d="M14 23C14 14 20 8 25 8C25 16 19.5 21 14 21"
                    fill="#4B8328"
                  />
                  <Path
                    d="M13.5 21C13.5 13 8 7.5 3 7.5C3 14.5 7.5 19.5 13.5 19.5"
                    fill={colors.naturalLime}
                  />
                  <Path
                    d="M14 25V16.5"
                    stroke="#1C4928"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                </Svg>
              </View>
              <Text
                style={[
                  styles.heading,
                  isTamil && styles.headingTamil,
                  {
                    fontSize: headingSize,
                    lineHeight: Math.round(headingSize * (isTamil ? 1.35 : 1.22)),
                  },
                ]}
                accessibilityRole="header"
                allowFontScaling
                maxFontSizeMultiplier={1.25}
              >
                {isGoogleCompletion ? t.register.googleHeading : t.register.heading}
              </Text>
            </View>
            <Text
              style={[styles.subheading, isTamil && styles.subheadingTamil]}
              allowFontScaling
              maxFontSizeMultiplier={1.3}
            >
              {isGoogleCompletion ? t.register.googleSubheading : t.register.subheading}
            </Text>
          </View>

          {/* Inline Validation / Status Banner */}
          {feedback && (
            <View
              style={[
                styles.feedbackBanner,
                feedback.kind === 'error' ? styles.feedbackError : styles.feedbackInfo,
              ]}
              accessibilityRole="alert"
            >
              <Svg
                width={18}
                height={18}
                viewBox="0 0 24 24"
                fill="none"
                style={styles.feedbackIcon}
              >
                <Path
                  d="M12 8v4m0 4h.01M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z"
                  stroke={feedback.kind === 'error' ? colors.errorText : colors.infoText}
                  strokeWidth="2.1"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </Svg>
              <Text
                style={[
                  styles.feedbackText,
                  isTamil && styles.feedbackTextTamil,
                  feedback.kind === 'error'
                    ? styles.feedbackTextError
                    : styles.feedbackTextInfo,
                ]}
                allowFontScaling
              >
                {t.auth.errors[feedback.code]}
              </Text>
            </View>
          )}

          {/* Form Fields */}
          <View style={[styles.formFields, isCompactHeight && styles.formFieldsCompact]}>
            <RegisterInputField
              label={t.register.fullNameLabel}
              value={name}
              onChangeText={(text) => {
                setName(text);
                if (feedback?.kind === 'error') setFeedback(null);
              }}
              placeholder={t.register.fullNamePlaceholder}
              icon="user"
              isTamil={isTamil}
              autoCapitalize="words"
              autoCorrect={false}
              autoComplete="name"
              textContentType="name"
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => {
                if (isGoogleCompletion) {
                  phoneRef.current?.focus();
                } else {
                  emailRef.current?.focus();
                }
              }}
              hasError={hasNameError}
              editable={!busy}
            />

            <RegisterInputField
              ref={emailRef}
              label={t.register.emailLabel}
              value={email}
              onChangeText={(text) => {
                setEmail(text);
                if (feedback?.kind === 'error') setFeedback(null);
              }}
              placeholder={t.register.emailPlaceholder}
              icon="mail"
              isTamil={isTamil}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              textContentType="emailAddress"
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => phoneRef.current?.focus()}
              hasError={hasEmailError}
              editable={!busy && !isGoogleCompletion}
            />

            <RegisterInputField
              ref={phoneRef}
              label={t.register.phoneLabel}
              value={phone}
              onChangeText={(text) => {
                setPhone(text);
                if (feedback?.kind === 'error') setFeedback(null);
              }}
              placeholder={t.register.phonePlaceholder}
              icon="phone"
              prefixText={t.register.phonePrefix}
              isTamil={isTamil}
              keyboardType="phone-pad"
              autoComplete="tel"
              textContentType="telephoneNumber"
              maxLength={14}
              returnKeyType={isGoogleCompletion ? 'done' : 'next'}
              submitBehavior={isGoogleCompletion ? undefined : 'submit'}
              onSubmitEditing={() => {
                if (isGoogleCompletion) {
                  handleSubmit();
                } else {
                  passwordRef.current?.focus();
                }
              }}
              hasError={hasPhoneError}
              editable={!busy}
            />

            {!isGoogleCompletion && (
              <>
                <RegisterInputField
                  ref={passwordRef}
                  label={t.register.passwordLabel}
                  value={password}
                  onChangeText={(text) => {
                    setPassword(text);
                    if (feedback?.kind === 'error') setFeedback(null);
                  }}
                  placeholder={t.register.passwordPlaceholder}
                  icon="lock"
                  isTamil={isTamil}
                  secure
                  showPasswordLabel={t.auth.showPassword}
                  hidePasswordLabel={t.auth.hidePassword}
                  autoComplete="new-password"
                  textContentType="newPassword"
                  returnKeyType="next"
                  submitBehavior="submit"
                  onSubmitEditing={() => confirmPasswordRef.current?.focus()}
                  hasError={hasPasswordError}
                  editable={!busy}
                />

                <RegisterInputField
                  ref={confirmPasswordRef}
                  label={t.register.confirmPasswordLabel}
                  value={confirmPassword}
                  onChangeText={(text) => {
                    setConfirmPassword(text);
                    if (feedback?.kind === 'error') setFeedback(null);
                  }}
                  placeholder={t.register.confirmPasswordPlaceholder}
                  icon="lock"
                  isTamil={isTamil}
                  secure
                  showPasswordLabel={t.auth.showPassword}
                  hidePasswordLabel={t.auth.hidePassword}
                  autoComplete="new-password"
                  textContentType="newPassword"
                  returnKeyType="done"
                  onSubmitEditing={handleSubmit}
                  hasError={hasConfirmError}
                  editable={!busy}
                />
              </>
            )}
          </View>

          {/* Primary Create Account Pill Button */}
          <View style={styles.ctaWrap}>
            <PrimaryActionButton
              label={
                isGoogleCompletion
                  ? t.register.googleCompleteButton
                  : t.register.submitButton
              }
              isTamil={isTamil}
              onPress={handleSubmit}
              loading={isSubmitting}
              disabled={busy}
              compact={isCompactHeight}
              accessibilityHint={t.register.submitHint}
            />
          </View>

          {/* Already Have an Account Link */}
          <View style={styles.footerRow}>
            <Text
              style={[styles.footerPrompt, isTamil && styles.footerTextTamil]}
              allowFontScaling
              maxFontSizeMultiplier={1.25}
            >
              {t.register.alreadyHaveAccount}
            </Text>
            <Pressable
              onPress={handleBackToSignIn}
              accessibilityRole="button"
              accessibilityLabel={t.register.signInLink}
              hitSlop={{ top: 10, bottom: 10, left: 6, right: 6 }}
              style={({ pressed }) => [styles.signInBtn, pressed && styles.textBtnPressed]}
            >
              <Text
                style={[styles.signInText, isTamil && styles.signInTextTamil]}
                allowFontScaling
                maxFontSizeMultiplier={1.25}
              >
                {t.register.signInLink}
              </Text>
            </Pressable>
          </View>
        </Animated.View>
      </View>
    </ScrollView>
  );

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      {Platform.OS === 'ios' ? (
        <KeyboardAvoidingView style={styles.flex} behavior="padding">
          {scrollContent}
        </KeyboardAvoidingView>
      ) : (
        scrollContent
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.ivorySurface,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    backgroundColor: colors.ivorySurface,
  },
  heroContainer: {
    width: '100%',
    position: 'relative',
    overflow: 'hidden',
    backgroundColor: '#E8EEE0',
  },
  skyScrim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '58%',
  },
  topBar: {
    zIndex: 2,
  },
  backRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
  },
  backButton: {
    width: 48,
    height: 48,
    borderRadius: radii.pill,
    backgroundColor: colors.backBtnLightBg,
    borderWidth: 1,
    borderColor: colors.backBtnLightBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backPressed: {
    opacity: 0.72,
    transform: [{ scale: 0.96 }],
  },
  brandWrap: {
    marginTop: -30,
    alignItems: 'center',
  },
  brandWrapCompact: {
    marginTop: -36,
  },
  brandWrapNarrow: {
    marginTop: -42,
    paddingLeft: 44,
  },
  curveWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: -1,
    height: 42,
    zIndex: 3,
  },
  curveSvg: {
    width: '100%',
    height: 42,
  },
  sheetHost: {
    flex: 1,
    width: '100%',
    backgroundColor: colors.ivorySurface,
    alignItems: 'center',
  },
  sheet: {
    width: '100%',
    maxWidth: 460,
    paddingTop: 2,
    gap: 9,
  },
  sheetCompact: {
    gap: 8,
  },
  headingBlock: {
    alignItems: 'center',
    gap: 4,
    marginBottom: 2,
  },
  headingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    flexShrink: 1,
  },
  headingSprout: {
    marginTop: -2,
  },
  heading: {
    fontFamily: fontFamilies.displayBold,
    color: colors.forestBlack,
    textAlign: 'center',
    letterSpacing: -0.5,
    flexShrink: 1,
  },
  headingTamil: {
    fontFamily: fontFamilies.tamilBold,
    letterSpacing: 0,
    includeFontPadding: false,
  },
  subheading: {
    fontFamily: fontFamilies.bodyMedium,
    fontSize: 13.5,
    lineHeight: 19,
    color: colors.headingMuted,
    textAlign: 'center',
    maxWidth: 320,
  },
  subheadingTamil: {
    fontFamily: fontFamilies.tamilMedium,
    lineHeight: 21,
  },
  feedbackBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: radii.md,
    borderWidth: 1,
  },
  feedbackError: {
    backgroundColor: colors.errorBg,
    borderColor: colors.errorBorder,
  },
  feedbackInfo: {
    backgroundColor: colors.infoBg,
    borderColor: colors.infoBorder,
  },
  feedbackIcon: {
    marginTop: 1,
  },
  feedbackText: {
    flex: 1,
    fontFamily: fontFamilies.bodyMedium,
    fontSize: 13,
    lineHeight: 18,
  },
  feedbackTextTamil: {
    fontFamily: fontFamilies.tamilMedium,
    lineHeight: 20,
  },
  feedbackTextError: {
    color: colors.errorText,
  },
  feedbackTextInfo: {
    color: colors.infoText,
  },
  formFields: {
    gap: 8,
  },
  formFieldsCompact: {
    gap: 7,
  },
  ctaWrap: {
    marginTop: 4,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginVertical: 1,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: colors.dividerLine,
  },
  dividerText: {
    fontFamily: fontFamilies.bodyMedium,
    fontSize: 13,
    color: colors.headingMuted,
  },
  dividerTextTamil: {
    fontFamily: fontFamilies.tamilMedium,
    fontSize: 12.5,
  },
  footerRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 2,
  },
  footerPrompt: {
    fontFamily: fontFamilies.bodyMedium,
    fontSize: 13.5,
    lineHeight: 20,
    color: colors.headingMuted,
  },
  footerTextTamil: {
    fontFamily: fontFamilies.tamilMedium,
    fontSize: 13,
    lineHeight: 21,
  },
  signInBtn: {
    minHeight: 36,
    justifyContent: 'center',
  },
  signInText: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 13.5,
    lineHeight: 20,
    color: '#1C4928',
    textDecorationLine: 'underline',
  },
  signInTextTamil: {
    fontFamily: fontFamilies.tamilBold,
    fontSize: 13,
    lineHeight: 21,
  },
  textBtnPressed: {
    opacity: 0.65,
  },
});
