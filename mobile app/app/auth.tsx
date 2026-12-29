import React, { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Keyboard,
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
import { KrishiGuardBrand } from '../components/welcome/KrishiGuardBrand';
import { AuthTextField, type AuthTextInputRef } from '../components/ui/AuthTextField';
import { PrimaryActionButton } from '../components/ui/PrimaryActionButton';
import { GoogleSignInButton } from '../components/ui/GoogleSignInButton';
import { useAuth, useLanguage } from '../hooks';
import { requestPasswordResetOTP } from '../services/accountSecurityService';
import { colors } from '../theme/colors';
import { radii, spacing } from '../theme/spacing';
import { fontFamilies } from '../theme/typography';
import type { AuthErrorCode } from '../types';

const SIGNIN_BG = require('../assets/images/signin-farm-background.webp');

type FeedbackKind = 'error' | 'info';

interface FormFeedback {
  kind: FeedbackKind;
  code: AuthErrorCode;
}

export default function SignInScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { language, t } = useLanguage();
  const { signIn, signInWithGoogle } = useAuth();
  const isTamil = language === 'ta';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [isForgotLoading, setIsForgotLoading] = useState(false);
  const [feedback, setFeedback] = useState<FormFeedback | null>(null);
  const passwordInputRef = useRef<AuthTextInputRef>(null);

  // Stabilize layout height across soft-keyboard resize events on Android:
  // only recalculate when screen width changes (e.g. orientation change).
  const stableMetricsRef = useRef({ width, height });
  if (Math.abs(width - stableMetricsRef.current.width) > 1 || height > stableMetricsRef.current.height) {
    stableMetricsRef.current = { width, height };
  }
  const layoutHeight = stableMetricsRef.current.height;

  // Responsive layout metrics (derived from stable layoutHeight to prevent keyboard thrashing)
  const isTablet = width >= 600;
  const isSmallWidth = width <= 360;
  const isVeryNarrow = width < 340;
  const isCompactHeight = layoutHeight < 680;
  const isVeryShort = layoutHeight < 600;

  // Compact hero on short devices and Tamil 2-line headings so the whole form + footer fit cleanly
  const topHeroHeight = isTablet
    ? Math.min(Math.round(layoutHeight * 0.34), 340)
    : isVeryShort
      ? Math.max(122, Math.round(layoutHeight * 0.21))
      : isCompactHeight
        ? Math.max(142, Math.round(layoutHeight * 0.22))
        : isTamil
          ? Math.min(228, Math.round(layoutHeight * 0.265))
          : Math.min(272, Math.round(layoutHeight * 0.30));

  const horizontalPad = isTablet ? spacing.xxxl : isSmallWidth ? spacing.xl : spacing.xxl;
  const headingSize = isCompactHeight ? 23 : isSmallWidth ? 25 : isTamil ? 26 : 29;

  // Subtle native entrance slide (content starts visible to prevent blank flash)
  const panelTranslateY = useRef(new Animated.Value(10)).current;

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
          duration: 280,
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

  useEffect(() => {
    if (!__DEV__) return;
    console.log('[SignInScreen] MOUNT');
    const showSub = Keyboard.addListener('keyboardDidShow', (e) => {
      console.log('[SignInScreen] KEYBOARD SHOW height=', e.endCoordinates.height);
    });
    const hideSub = Keyboard.addListener('keyboardDidHide', () => {
      console.log('[SignInScreen] KEYBOARD HIDE');
    });
    return () => {
      console.log('[SignInScreen] UNMOUNT');
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/language');
    }
  };

  const handleSignIn = async () => {
    if (busy) return;
    setFeedback(null);
    setIsSubmitting(true);

    const result = await signIn({ email, password });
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

  const handleGoogleSignIn = async () => {
    if (busy) return;
    setFeedback(null);
    setIsGoogleLoading(true);

    const result = await signInWithGoogle();
    setIsGoogleLoading(false);

    if (!result.ok) {
      if (result.errorCode === 'oauth_needs_registration' && result.suggestedOAuthProfile) {
        router.push({
          pathname: '/register',
          params: {
            oauth: 'google',
            name: result.suggestedOAuthProfile.name || '',
            email: result.suggestedOAuthProfile.email || '',
            profileImg: result.suggestedOAuthProfile.profile_img || '',
          },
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

  const handleForgotPassword = async () => {
    if (isForgotLoading || isSubmitting || isGoogleLoading) return;
    const cleanEmail = email.trim().toLowerCase();
    const hasValidEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail);
    if (!hasValidEmail) {
      router.push('/forgot-password');
      return;
    }

    setIsForgotLoading(true);
    try {
      const res = await requestPasswordResetOTP(cleanEmail);
      if (res.ok) {
        router.push({
          pathname: '/verify-reset-otp',
          params: { email: cleanEmail, cooldown: '60', totalSteps: '3' },
        });
        return;
      }
      router.push({
        pathname: '/forgot-password',
        params: {
          email: cleanEmail,
          initialErrorCode: res.code || 'EMAIL_SERVICE_UNAVAILABLE',
          ...(res.retryAfterSeconds ? { retryAfterSeconds: String(res.retryAfterSeconds) } : {}),
        },
      });
    } finally {
      setIsForgotLoading(false);
    }
  };

  const handleCreateAccount = () => {
    router.push('/register');
  };

  const hasEmailError =
    feedback?.kind === 'error' &&
    (feedback.code === 'invalid_email' ||
      (feedback.code === 'missing_fields' && !email.trim()));

  const hasPasswordError =
    feedback?.kind === 'error' &&
    feedback.code === 'missing_fields' &&
    !password;

  const content = (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={styles.scrollContent}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      bounces={false}
    >
          {/* Upper Cinematic Landscape */}
          <View style={[styles.heroContainer, { height: topHeroHeight }]}>
            <Image
              source={SIGNIN_BG}
              style={StyleSheet.absoluteFill}
              contentFit="cover"
              contentPosition={{ top: '28%', left: '50%' }}
              priority="high"
              accessibilityLabel="Tamil Nadu farmland at sunrise with coconut trees, temple gopuram, green paddy fields, and red tractor"
            />

            {/* Soft sky scrim keeping dark brand wordmark legible */}
            <LinearGradient
              colors={[colors.skyScrimTop, colors.skyScrimMid, colors.skyScrimClear]}
              locations={[0, 0.58, 1]}
              style={styles.skyScrim}
              pointerEvents="none"
            />

            <View
              style={[
                styles.topBar,
                {
                  paddingTop: Math.max(insets.top, 12) + (isCompactHeight ? 4 : 10),
                  paddingHorizontal: horizontalPad,
                },
              ]}
            >
              <View style={styles.backRow}>
                <Pressable
                  onPress={handleBack}
                  accessibilityRole="button"
                  accessibilityLabel={t.auth.backToLanguage}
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

            {/* Organic Curved Warm-Ivory Sheet Boundary */}
            <View style={styles.curveWrap} pointerEvents="none">
              <Svg
                viewBox="0 0 400 56"
                preserveAspectRatio="none"
                style={styles.curveSvg}
              >
                <Path
                  d="M0 56 L0 36 C45 6, 120 4, 195 16 C272 28, 342 18, 400 38 L400 56 Z"
                  fill={colors.ivorySurface}
                />
              </Svg>

              {/* Small organic sprout mark resting on the upper-left curve shoulder */}
              <View style={styles.shoulderLeaf} importantForAccessibility="no-hide-descendants">
                <Svg width={28} height={28} viewBox="0 0 28 28" fill="none">
                  <Path
                    d="M14 23C14 14 20 8 25 8C25 16 19.5 21 14 21"
                    fill={colors.leafAccent}
                  />
                  <Path
                    d="M13.5 21C13.5 13 8 7.5 3 7.5C3 14.5 7.5 19.5 13.5 19.5"
                    fill={colors.naturalLime}
                  />
                  <Path
                    d="M14 24.5V16.5"
                    stroke={colors.primaryGreen}
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                </Svg>
              </View>
            </View>
          </View>

          {/* Lower Warm-Ivory Authentication Surface */}
          <View style={styles.sheetHost}>
            <Animated.View
              style={[
                styles.sheet,
                isCompactHeight && styles.sheetCompact,
                {
                  paddingHorizontal: horizontalPad,
                  paddingBottom: Math.max(insets.bottom, 18) + (isCompactHeight ? 8 : 16),
                  transform: [{ translateY: panelTranslateY }],
                },
              ]}
            >
              {/* Localized Heading */}
              <View style={styles.headingBlock}>
                <Text
                  style={[
                    styles.heading,
                    isTamil && styles.headingTamil,
                    {
                      fontSize: headingSize,
                      lineHeight: Math.round(headingSize * (isTamil ? 1.35 : 1.2)),
                    },
                  ]}
                  accessibilityRole="header"
                  allowFontScaling
                  maxFontSizeMultiplier={1.25}
                >
                  {t.auth.heading}
                </Text>
                <Text
                  style={[styles.subheading, isTamil && styles.subheadingTamil]}
                  allowFontScaling
                  maxFontSizeMultiplier={1.3}
                >
                  {t.auth.subheading}
                </Text>
              </View>

              {/* Inline Feedback Banner */}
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
                <AuthTextField
                  label={t.auth.emailLabel}
                  value={email}
                  onChangeText={(text) => {
                    setEmail(text);
                    if (feedback?.kind === 'error') setFeedback(null);
                  }}
                  placeholder={t.auth.emailPlaceholder}
                  icon="mail"
                  isTamil={isTamil}
                  keyboardType="email-address"
                  autoComplete="email"
                  textContentType="emailAddress"
                  returnKeyType="next"
                  blurOnSubmit={false}
                  onSubmitEditing={() => passwordInputRef.current?.focus()}
                  hasError={hasEmailError}
                  editable={!busy}
                />

                <AuthTextField
                  ref={passwordInputRef}
                  label={t.auth.passwordLabel}
                  value={password}
                  onChangeText={(text) => {
                    setPassword(text);
                    if (feedback?.kind === 'error') setFeedback(null);
                  }}
                  placeholder={t.auth.passwordPlaceholder}
                  icon="lock"
                  isTamil={isTamil}
                  secure
                  showPasswordLabel={t.auth.showPassword}
                  hidePasswordLabel={t.auth.hidePassword}
                  autoComplete="password"
                  textContentType="password"
                  returnKeyType="done"
                  onSubmitEditing={handleSignIn}
                  hasError={hasPasswordError}
                  editable={!busy}
                />

                <View style={styles.forgotRow}>
                  <Pressable
                    onPress={() => {
                      void handleForgotPassword();
                    }}
                    disabled={isForgotLoading}
                    accessibilityRole="button"
                    accessibilityLabel={t.auth.forgotPassword}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    style={({ pressed }) => [
                      styles.forgotBtn,
                      (pressed || isForgotLoading) && styles.textBtnPressed,
                    ]}
                  >
                    <Text
                      style={[styles.forgotText, isTamil && styles.forgotTextTamil]}
                      allowFontScaling
                      maxFontSizeMultiplier={1.25}
                    >
                      {t.auth.forgotPassword}
                    </Text>
                  </Pressable>
                </View>
              </View>

              {/* Primary Sign-in CTA */}
              <View style={styles.primaryCtaWrap}>
                <PrimaryActionButton
                  label={t.auth.signInButton}
                  isTamil={isTamil}
                  onPress={handleSignIn}
                  loading={isSubmitting}
                  disabled={busy}
                  compact={isCompactHeight}
                  accessibilityHint={t.auth.signingInHint}
                />
              </View>

              {/* Create Account Action */}
              <View style={styles.footerRow}>
                <Text
                  style={[styles.footerPrompt, isTamil && styles.footerTextTamil]}
                  allowFontScaling
                  maxFontSizeMultiplier={1.25}
                >
                  {t.auth.newToApp}
                </Text>
                <Pressable
                  onPress={handleCreateAccount}
                  accessibilityRole="button"
                  accessibilityLabel={t.auth.createAccount}
                  hitSlop={{ top: 10, bottom: 10, left: 6, right: 6 }}
                  style={({ pressed }) => [styles.createBtn, pressed && styles.textBtnPressed]}
                >
                  <Text
                    style={[styles.createText, isTamil && styles.createTextTamil]}
                    allowFontScaling
                    maxFontSizeMultiplier={1.25}
                  >
                    {t.auth.createAccount}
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
    height: 44,
    zIndex: 3,
  },
  curveSvg: {
    width: '100%',
    height: 44,
  },
  shoulderLeaf: {
    position: 'absolute',
    top: -4,
    left: 26,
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
    gap: 11,
  },
  sheetCompact: {
    gap: 9,
  },
  headingBlock: {
    alignItems: 'center',
    gap: 4,
    marginBottom: 2,
  },
  heading: {
    fontFamily: fontFamilies.displayBold,
    color: colors.headingDark,
    textAlign: 'center',
    letterSpacing: -0.6,
  },
  headingTamil: {
    fontFamily: fontFamilies.tamilBold,
    letterSpacing: 0,
    includeFontPadding: false,
  },
  subheading: {
    fontFamily: fontFamilies.bodyMedium,
    fontSize: 15,
    lineHeight: 22,
    color: colors.headingMuted,
    textAlign: 'center',
  },
  subheadingTamil: {
    fontFamily: fontFamilies.tamilMedium,
    lineHeight: 24,
  },
  feedbackBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingVertical: 11,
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
    fontSize: 13.5,
    lineHeight: 19,
  },
  feedbackTextTamil: {
    fontFamily: fontFamilies.tamilMedium,
    lineHeight: 21,
  },
  feedbackTextError: {
    color: colors.errorText,
  },
  feedbackTextInfo: {
    color: colors.infoText,
  },
  formFields: {
    gap: 10,
  },
  formFieldsCompact: {
    gap: 8,
  },
  forgotRow: {
    alignItems: 'flex-end',
    marginTop: -2,
  },
  forgotBtn: {
    minHeight: 34,
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  forgotText: {
    fontFamily: fontFamilies.bodySemiBold,
    fontSize: 13.5,
    color: colors.primaryGreen,
  },
  forgotTextTamil: {
    fontFamily: fontFamilies.tamilSemiBold,
    fontSize: 13,
  },
  textBtnPressed: {
    opacity: 0.65,
  },
  primaryCtaWrap: {
    marginTop: 2,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginVertical: 2,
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
    marginTop: 4,
  },
  footerPrompt: {
    fontFamily: fontFamilies.bodyMedium,
    fontSize: 14,
    lineHeight: 20,
    color: colors.headingMuted,
  },
  footerTextTamil: {
    fontFamily: fontFamilies.tamilMedium,
    fontSize: 13.5,
    lineHeight: 22,
  },
  createBtn: {
    minHeight: 36,
    justifyContent: 'center',
  },
  createText: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 14,
    lineHeight: 20,
    color: colors.deepForest,
    textDecorationLine: 'underline',
  },
  createTextTamil: {
    fontFamily: fontFamilies.tamilBold,
    fontSize: 13.5,
    lineHeight: 22,
  },
});
