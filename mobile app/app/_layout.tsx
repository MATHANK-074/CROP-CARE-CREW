import React, { useEffect, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppUpdateCoordinator } from '../components/AppUpdateCoordinator';
import {
  useFonts,
  Sora_600SemiBold,
  Sora_700Bold,
  Sora_800ExtraBold,
} from '@expo-google-fonts/sora';
import {
  Manrope_500Medium,
  Manrope_600SemiBold,
  Manrope_700Bold,
} from '@expo-google-fonts/manrope';
import {
  NotoSansTamil_500Medium,
  NotoSansTamil_600SemiBold,
  NotoSansTamil_700Bold,
} from '@expo-google-fonts/noto-sans-tamil';
import {
  Outfit_700Bold,
  Outfit_800ExtraBold,
} from '@expo-google-fonts/outfit';
import {
  Figtree_400Regular,
  Figtree_600SemiBold,
  Figtree_700Bold,
} from '@expo-google-fonts/figtree';
import { LanguageProvider } from '../context/LanguageContext';
import { AuthProvider } from '../context/AuthContext';
import { UnitsFormatProvider } from '../context/UnitsFormatContext';
import { DataUsageProvider } from '../context/DataUsageContext';
import { OnboardingProvider } from '../context/OnboardingContext';
import { FarmProvider } from '../context/FarmContext';
import { SyncProvider } from '../context/SyncContext';
import { AddFarmProvider } from '../context/AddFarmContext';
import { EditFarmProvider } from '../context/EditFarmContext';
import { FeedPlanFlowProvider } from '../context/FeedPlanFlowContext';
import { colors } from '../theme/colors';
import {
  configureForegroundNotificationHandler,
  resolveSafeNotificationRoute,
} from '../services/expoPushService';

SplashScreen.preventAutoHideAsync().catch(() => {});
configureForegroundNotificationHandler();

export default function RootLayout() {
  const router = useRouter();
  const [fontsLoaded, fontError] = useFonts({
    Sora_600SemiBold,
    Sora_700Bold,
    Sora_800ExtraBold,
    Manrope_500Medium,
    Manrope_600SemiBold,
    Manrope_700Bold,
    NotoSansTamil_500Medium,
    NotoSansTamil_600SemiBold,
    NotoSansTamil_700Bold,
    Outfit_700Bold,
    Outfit_800ExtraBold,
    Figtree_400Regular,
    Figtree_600SemiBold,
    Figtree_700Bold,
  });

  const [fontTimedOut, setFontTimedOut] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setFontTimedOut(true), 4000);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      const sansStack =
        "'Manrope_500Medium', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
      document.documentElement.style.fontFamily = sansStack;
      if (document.body) {
        document.body.style.fontFamily = sansStack;
      }
    }
  }, []);

  useEffect(() => {
    if (fontsLoaded || fontError || fontTimedOut) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [fontsLoaded, fontError, fontTimedOut]);

  useEffect(() => {
    if (Platform.OS === 'web') return undefined;
    const sub = Notifications.addNotificationResponseReceivedListener((response) => {
      const route = resolveSafeNotificationRoute(
        response?.notification?.request?.content?.data?.actionRoute
      );
      router.push(route as any);
    });
    return () => {
      sub.remove();
    };
  }, [router]);

  if (!fontsLoaded && !fontError && !fontTimedOut) {
    return <View style={styles.loadingFallback} />;
  }

  return (
    <SafeAreaProvider>
      <LanguageProvider>
        <AuthProvider>
          <UnitsFormatProvider>
            <DataUsageProvider>
            <OnboardingProvider>
            <FarmProvider>
              <SyncProvider>
              <AddFarmProvider>
                <EditFarmProvider>
                  <FeedPlanFlowProvider>
                    <StatusBar style="light" />
            <Stack
              screenOptions={{
                headerShown: false,
                contentStyle: { backgroundColor: colors.forestBlack },
                animation: 'fade',
              }}
            >
              <Stack.Screen name="index" />
              <Stack.Screen name="language" />
              <Stack.Screen name="auth" />
              <Stack.Screen name="register" />
              <Stack.Screen name="post-auth" />
              <Stack.Screen name="home" />
              <Stack.Screen name="profile" />
              <Stack.Screen name="my-farm" />
              <Stack.Screen name="my-farms" />
              <Stack.Screen name="my-farms/review" />
              <Stack.Screen name="my-farms/edit" />
              <Stack.Screen name="tasks" />
              <Stack.Screen name="market" />
              <Stack.Screen name="livestock" />
              <Stack.Screen name="tools" />
              <Stack.Screen name="onboarding/personal-details" />
              <Stack.Screen name="onboarding/farming-experience" />
              <Stack.Screen name="onboarding/farm-location" />
              <Stack.Screen name="onboarding/map-picker" />
              <Stack.Screen name="onboarding/land-details" />
              <Stack.Screen name="onboarding/farming-preferences" />
              <Stack.Screen name="onboarding/water-resources" />
              <Stack.Screen name="onboarding/crop-preferences" />
              <Stack.Screen name="onboarding/livestock-details" />
            </Stack>
            <AppUpdateCoordinator />
                  </FeedPlanFlowProvider>
                </EditFarmProvider>
              </AddFarmProvider>
              </SyncProvider>
            </FarmProvider>
          </OnboardingProvider>
            </DataUsageProvider>
        </UnitsFormatProvider>
      </AuthProvider>
      </LanguageProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  loadingFallback: {
    flex: 1,
    backgroundColor: colors.forestBlack,
  },
});
