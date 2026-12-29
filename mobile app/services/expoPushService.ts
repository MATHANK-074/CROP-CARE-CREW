import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import {
  registerNotificationDevice,
  unregisterNotificationDevice,
} from './notificationService';
import type { AuthSession } from '../types';

const INSTALLATION_ID_KEY = '@krishiguard/notification_installation_id_v1';

export const ALLOWED_NOTIFICATION_ROUTES = new Set([
  '/home',
  '/tasks',
  '/market',
  '/livestock',
  '/livestock/feed-inventory',
  '/livestock/milk-production',
  '/livestock/finances',
  '/livestock/health',
  '/livestock/notifications',
  '/my-farm/crops',
  '/my-farm/water',
  '/profile/notifications',
  '/notifications',
]);

export function configureForegroundNotificationHandler(): void {
  if (Platform.OS === 'web') return;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: true,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

export async function getOrCreateInstallationId(): Promise<string> {
  try {
    const existing = await AsyncStorage.getItem(INSTALLATION_ID_KEY);
    if (existing) return existing;
    const created = `inst_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    await AsyncStorage.setItem(INSTALLATION_ID_KEY, created);
    return created;
  } catch {
    return `inst_fallback_${Date.now()}`;
  }
}

export async function configureAndroidNotificationChannels(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync('krishiguard_default', {
    name: 'KrishiGuard Alerts',
    importance: Notifications.AndroidImportance.HIGH,
    sound: 'default',
    vibrationPattern: [0, 250, 250, 250],
  });
  await Notifications.setNotificationChannelAsync('krishiguard_silent', {
    name: 'KrishiGuard Silent',
    importance: Notifications.AndroidImportance.DEFAULT,
    sound: null,
    enableVibrate: false,
  });
}

export async function ensurePushPermissionAndRegister(session: AuthSession): Promise<{
  ok: boolean;
  reason?: 'web_unsupported' | 'simulator_unsupported' | 'permission_denied' | 'missing_project_id' | 'registration_failed';
}> {
  if (Platform.OS === 'web') {
    return { ok: false, reason: 'web_unsupported' };
  }
  if (!Device.isDevice) {
    return { ok: false, reason: 'simulator_unsupported' };
  }

  await configureAndroidNotificationChannels();

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;
  if (existingStatus !== 'granted') {
    const req = await Notifications.requestPermissionsAsync();
    finalStatus = req.status;
  }
  if (finalStatus !== 'granted') {
    return { ok: false, reason: 'permission_denied' };
  }

  const projectId =
    Constants.expoConfig?.extra?.eas?.projectId || Constants.easConfig?.projectId;
  if (!projectId) {
    return { ok: false, reason: 'missing_project_id' };
  }

  try {
    const tokenRes = await Notifications.getExpoPushTokenAsync({ projectId });
    const installationId = await getOrCreateInstallationId();
    const platform: 'android' | 'ios' | 'unknown' =
      Platform.OS === 'android' ? 'android' : Platform.OS === 'ios' ? 'ios' : 'unknown';
    const registered = await registerNotificationDevice(session, {
      installationId,
      expoPushToken: tokenRes.data,
      platform,
    });
    return registered ? { ok: true } : { ok: false, reason: 'registration_failed' };
  } catch {
    return { ok: false, reason: 'registration_failed' };
  }
}

export async function unregisterPushOnSignOut(session: AuthSession): Promise<void> {
  if (!session?.token || Platform.OS === 'web') return;
  const installationId = await getOrCreateInstallationId();
  await unregisterNotificationDevice(session, installationId).catch(() => {});
}

export function resolveSafeNotificationRoute(rawRoute: unknown): string {
  const s = String(rawRoute || '').trim();
  return ALLOWED_NOTIFICATION_ROUTES.has(s) ? s : '/notifications';
}
