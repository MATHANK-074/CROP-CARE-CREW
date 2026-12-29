import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import type { AuthSession } from '../types';

const SESSION_STORAGE_KEY = 'krishiguard.auth.session.v1';

/**
 * In-memory fallback for Web only, because expo-secure-store is native-only
 * (Android Keystore / iOS Keychain). Never write auth tokens to unencrypted localStorage.
 */
let webMemorySession: AuthSession | null = null;

/**
 * Modular contract prepared for future Phase offline unlock features
 * (PIN unlock, biometric unlock, reconnection sync policies).
 * Intentionally unimplemented in Phase 3 to avoid insecure offline auth bypasses.
 */
export interface OfflineUnlockPolicy {
  hasLocalUnlockEnrolled(): Promise<boolean>;
  requiresOnlineRevalidation(session: AuthSession): boolean;
}

export const defaultOfflineUnlockPolicy: OfflineUnlockPolicy = {
  async hasLocalUnlockEnrolled() {
    return false;
  },
  requiresOnlineRevalidation(session: AuthSession) {
    return isSessionExpired(session);
  },
};

export function isSessionExpired(session: AuthSession): boolean {
  if (!session.expiresAt) return false;
  return Date.now() >= session.expiresAt;
}

export async function saveSecureSession(session: AuthSession): Promise<boolean> {
  try {
    if (Platform.OS === 'web') {
      webMemorySession = session;
      return true;
    }
    await SecureStore.setItemAsync(SESSION_STORAGE_KEY, JSON.stringify(session), {
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    });
    return true;
  } catch {
    return false;
  }
}

export async function loadSecureSession(): Promise<AuthSession | null> {
  try {
    if (Platform.OS === 'web') {
      if (!webMemorySession) return null;
      if (isSessionExpired(webMemorySession) && !webMemorySession.refreshToken) {
        webMemorySession = null;
        return null;
      }
      return webMemorySession;
    }

    const raw = await SecureStore.getItemAsync(SESSION_STORAGE_KEY);
    if (!raw) return null;

    const parsed = JSON.parse(raw) as Partial<AuthSession>;
    if (!parsed?.token || !parsed?.user?.id || !parsed?.user?.email) {
      await clearSecureSession();
      return null;
    }

    const session: AuthSession = {
      token: parsed.token,
      refreshToken: typeof parsed.refreshToken === 'string' ? parsed.refreshToken : undefined,
      user: parsed.user,
      issuedAt: typeof parsed.issuedAt === 'number' ? parsed.issuedAt : Date.now(),
      expiresAt: typeof parsed.expiresAt === 'number' ? parsed.expiresAt : undefined,
    };

    if (isSessionExpired(session) && !session.refreshToken) {
      await clearSecureSession();
      return null;
    }

    return session;
  } catch {
    return null;
  }
}

export async function clearSecureSession(): Promise<void> {
  try {
    if (Platform.OS === 'web') {
      webMemorySession = null;
      return;
    }
    await SecureStore.deleteItemAsync(SESSION_STORAGE_KEY);
  } catch {
    // Ignore storage cleanup errors cleanly
  }
}
