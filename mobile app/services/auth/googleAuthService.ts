import { GOOGLE_OAUTH_CONFIG } from '../../config/api';
import { exchangeGoogleIdToken } from '../authService';
import type { AuthResult, AuthSession } from '../../types';
import {
  detectAuthRuntimeCapabilities,
  type AuthRuntimeCapabilities,
} from './authCapabilities';

let configured = false;

type GoogleSigninModule = typeof import('@react-native-google-signin/google-signin');

export interface NativeGoogleSignOutResult {
  attempted: boolean;
  skipped: boolean;
  reason: string;
}

export function getGoogleAuthCapabilities(): AuthRuntimeCapabilities {
  return detectAuthRuntimeCapabilities();
}

function loadGoogleSigninModule(
  capabilities: AuthRuntimeCapabilities = getGoogleAuthCapabilities()
): GoogleSigninModule | null {
  if (!capabilities.nativeGoogleSignInAvailable) {
    return null;
  }
  try {
    // Only require native module after verifying runtime is NOT Expo Go / Web and TurboModule exists.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('@react-native-google-signin/google-signin') as GoogleSigninModule;
  } catch {
    return null;
  }
}

export function configureNativeGoogleSignIn(): boolean {
  if (configured) return true;
  if (!GOOGLE_OAUTH_CONFIG.webClientId) return false;

  const caps = getGoogleAuthCapabilities();
  const mod = loadGoogleSigninModule(caps);
  if (!mod?.GoogleSignin) return false;

  try {
    mod.GoogleSignin.configure({
      webClientId: GOOGLE_OAUTH_CONFIG.webClientId,
      iosClientId: GOOGLE_OAUTH_CONFIG.iosClientId || undefined,
      offlineAccess: false,
    });
    configured = true;
    return true;
  } catch {
    return false;
  }
}

/**
 * Performs native Google Sign-In via @react-native-google-signin/google-signin
 * (requires Expo Development Build / standalone APK — safely skipped inside Expo Go & Web).
 */
export async function performNativeGoogleSignIn(): Promise<AuthResult<AuthSession>> {
  const caps = getGoogleAuthCapabilities();
  if (!caps.nativeGoogleSignInAvailable) {
    return {
      ok: false,
      errorCode: 'oauth_not_configured',
    };
  }

  if (!GOOGLE_OAUTH_CONFIG.webClientId) {
    return { ok: false, errorCode: 'oauth_not_configured' };
  }

  const mod = loadGoogleSigninModule(caps);
  if (!mod?.GoogleSignin) {
    return {
      ok: false,
      errorCode: 'oauth_not_configured',
    };
  }

  if (!configureNativeGoogleSignIn()) {
    return { ok: false, errorCode: 'oauth_not_configured' };
  }

  try {
    await mod.GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    const response = await mod.GoogleSignin.signIn();

    if (mod.isCancelledResponse(response)) {
      return { ok: false, errorCode: 'oauth_cancelled' };
    }

    if (!mod.isSuccessResponse(response)) {
      return { ok: false, errorCode: 'unknown' };
    }

    const idToken = response.data?.idToken;
    if (!idToken) {
      return { ok: false, errorCode: 'oauth_not_configured' };
    }

    return await exchangeGoogleIdToken(idToken);
  } catch (error: unknown) {
    if (mod.isErrorWithCode(error)) {
      if (error.code === mod.statusCodes.SIGN_IN_CANCELLED) {
        return { ok: false, errorCode: 'oauth_cancelled' };
      }
      if (error.code === mod.statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
        return { ok: false, errorCode: 'oauth_not_configured' };
      }
      if (String(error.code) === '7') {
        return { ok: false, errorCode: 'network_error' };
      }
    }
    return { ok: false, errorCode: 'unknown' };
  }
}

export async function signOutNativeGoogle(): Promise<NativeGoogleSignOutResult> {
  const caps = getGoogleAuthCapabilities();
  if (!caps.nativeGoogleSignInAvailable) {
    return {
      attempted: false,
      skipped: true,
      reason: `skipped_${caps.runtimeKind}`,
    };
  }

  const mod = loadGoogleSigninModule(caps);
  if (!mod?.GoogleSignin) {
    return {
      attempted: false,
      skipped: true,
      reason: 'module_unavailable',
    };
  }

  try {
    if (mod.GoogleSignin.hasPreviousSignIn()) {
      await mod.GoogleSignin.signOut();
    }
    return {
      attempted: true,
      skipped: false,
      reason: 'signed_out',
    };
  } catch {
    return {
      attempted: true,
      skipped: false,
      reason: 'provider_error_ignored',
    };
  }
}
