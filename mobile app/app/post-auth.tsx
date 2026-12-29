import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { KrishiGuardBrand } from '../components/welcome/KrishiGuardBrand';
import { resolveServerOnboardingDestination } from '../services/onboardingGateService';
import { loadOnboardingDraft } from '../services/onboardingStorage';
import { useAuth, useLanguage } from '../hooks';
import { colors } from '../theme/colors';
import { radii, spacing } from '../theme/spacing';
import { fontFamilies } from '../theme/typography';
import type { AuthErrorCode } from '../types';

/**
 * Branded server-truth routing gate shown immediately after login/registration
 * or app restart. Prevents onboarding flicker and guarantees completed users
 * (mobile or existing website accounts) go straight to `/home`.
 */
export default function PostAuthGateScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { session, isAuthenticated, isHydrating, signOut } = useAuth();
  const { language, t } = useLanguage();
  const isTamil = language === 'ta';

  const [errorCode, setErrorCode] = useState<AuthErrorCode | null>(null);
  const [checking, setChecking] = useState(true);

  const runGateCheck = useCallback(async () => {
    if (!session) return;
    setChecking(true);
    setErrorCode(null);

    const result = await resolveServerOnboardingDestination(session);
    if (!result.ok || !result.resolution) {
      if (result.errorCode === 'session_expired') {
        await signOut();
        router.replace('/auth');
        return;
      }
      // Preserve offline access for previously authenticated users without misclassifying onboarding.
      const isNetworkIssue =
        result.errorCode === 'network_error' ||
        result.errorCode === 'backend_unreachable' ||
        result.errorCode === 'device_offline' ||
        result.errorCode === 'timeout';
      if (isNetworkIssue) {
        const localDraft = await loadOnboardingDraft(session.user.id).catch(() => null);
        if (localDraft && localDraft.draftStatus !== 'saved' && localDraft.currentStep >= 1 && localDraft.currentStep <= 8) {
          const stepRoutes: Record<number, string> = {
            1: '/onboarding/personal-details',
            2: '/onboarding/farming-experience',
            3: '/onboarding/farm-location',
            4: '/onboarding/land-details',
            5: '/onboarding/farming-preferences',
            6: '/onboarding/water-resources',
            7: '/onboarding/crop-preferences',
            8: '/onboarding/livestock-details',
          };
          router.replace((stepRoutes[localDraft.currentStep] || '/home') as any);
          return;
        }
        router.replace('/home');
        return;
      }
      setErrorCode(result.errorCode ?? 'network_error');
      setChecking(false);
      return;
    }

    router.replace(result.resolution.destination);
  }, [session, router, signOut]);

  useEffect(() => {
    if (isHydrating) return;
    if (!isAuthenticated || !session) {
      router.replace('/auth');
      return;
    }
    runGateCheck();
  }, [isHydrating, isAuthenticated, session, router, runGateCheck]);

  const handleSignOut = async () => {
    await signOut();
    router.replace('/auth');
  };

  return (
    <View
      style={[
        styles.root,
        {
          paddingTop: Math.max(insets.top, 24),
          paddingBottom: Math.max(insets.bottom, 24),
        },
      ]}
    >
      <StatusBar style="light" />
      <KrishiGuardBrand variant="light" centered />

      <View style={styles.center}>
        {checking ? (
          <>
            <ActivityIndicator size="large" color={colors.naturalLime} />
            <Text style={[styles.statusText, isTamil && styles.tamilText]}>
              {isTamil
                ? 'உங்கள் பண்ணை விவரங்களைச் சரிபார்க்கிறோம்...'
                : 'Checking your farm profile...'}
            </Text>
          </>
        ) : (
          <>
            <Text style={[styles.errorTitle, isTamil && styles.tamilText]}>
              {errorCode ? t.auth.errors[errorCode] : t.auth.errors.network_error}
            </Text>
            <Pressable
              onPress={runGateCheck}
              accessibilityRole="button"
              style={({ pressed }) => [styles.retryBtn, pressed && styles.pressed]}
            >
              <Text style={[styles.retryText, isTamil && styles.tamilText]}>
                {t.onboarding.retryButton}
              </Text>
            </Pressable>
            <Pressable
              onPress={handleSignOut}
              accessibilityRole="button"
              style={({ pressed }) => [styles.signOutBtn, pressed && styles.pressed]}
            >
              <Text style={[styles.signOutText, isTamil && styles.tamilText]}>
                {t.homePlaceholder.signOut}
              </Text>
            </Pressable>
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.forestBlack,
    paddingHorizontal: spacing.xxl,
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 16,
    maxWidth: 340,
  },
  statusText: {
    fontFamily: fontFamilies.bodyMedium,
    fontSize: 15,
    lineHeight: 22,
    color: colors.sage,
    textAlign: 'center',
  },
  errorTitle: {
    fontFamily: fontFamilies.bodySemiBold,
    fontSize: 15.5,
    lineHeight: 23,
    color: colors.warmIvory,
    textAlign: 'center',
  },
  retryBtn: {
    marginTop: 4,
    minHeight: 50,
    minWidth: 180,
    borderRadius: radii.pill,
    backgroundColor: colors.naturalLime,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  retryText: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 15.5,
    color: colors.deepForest,
  },
  signOutBtn: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  signOutText: {
    fontFamily: fontFamilies.bodySemiBold,
    fontSize: 14,
    color: colors.sage,
    textDecorationLine: 'underline',
  },
  pressed: {
    opacity: 0.78,
  },
  tamilText: {
    fontFamily: fontFamilies.tamilSemiBold,
  },
});
