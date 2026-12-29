import Constants from 'expo-constants';
import { Platform, TurboModuleRegistry } from 'react-native';

export type AuthRuntimeKind = 'expo_go' | 'dev_build' | 'production_apk' | 'web';

export interface AuthRuntimeDetectionInput {
  platformOs?: string;
  executionEnvironment?: string | null;
  appOwnership?: string | null;
  isDev?: boolean;
  hasNativeGoogleModule?: boolean;
}

export interface AuthRuntimeCapabilities {
  runtimeKind: AuthRuntimeKind;
  isExpoGo: boolean;
  isWeb: boolean;
  nativeGoogleSignInAvailable: boolean;
  unsupportedMessage: string | null;
}

const EXPO_GO_UNSUPPORTED_MESSAGE =
  'Native Google Sign-In is unavailable in Expo Go. Use email login or an Android development/production build.';
const WEB_UNSUPPORTED_MESSAGE =
  'Native Google Sign-In is unavailable on Web.';
const MISSING_NATIVE_MODULE_MESSAGE =
  'Native Google Sign-In module (RNGoogleSignin) is not linked in this binary.';

export function hasRNGoogleSigninTurboModule(): boolean {
  if (Platform.OS === 'web') return false;
  try {
    return Boolean(TurboModuleRegistry?.get?.('RNGoogleSignin'));
  } catch {
    return false;
  }
}

export function detectAuthRuntimeCapabilities(
  input?: AuthRuntimeDetectionInput
): AuthRuntimeCapabilities {
  const platformOs = input?.platformOs ?? Platform.OS;
  const executionEnvironment =
    input?.executionEnvironment !== undefined
      ? input.executionEnvironment
      : Constants.executionEnvironment ?? null;
  const appOwnership =
    input?.appOwnership !== undefined ? input.appOwnership : Constants.appOwnership ?? null;
  const isDev = input?.isDev !== undefined ? input.isDev : typeof __DEV__ !== 'undefined' ? __DEV__ : false;

  if (platformOs === 'web') {
    return {
      runtimeKind: 'web',
      isExpoGo: false,
      isWeb: true,
      nativeGoogleSignInAvailable: false,
      unsupportedMessage: WEB_UNSUPPORTED_MESSAGE,
    };
  }

  const isExpoGo =
    executionEnvironment === 'storeClient' || appOwnership === 'expo';

  if (isExpoGo) {
    return {
      runtimeKind: 'expo_go',
      isExpoGo: true,
      isWeb: false,
      nativeGoogleSignInAvailable: false,
      unsupportedMessage: EXPO_GO_UNSUPPORTED_MESSAGE,
    };
  }

  const runtimeKind: AuthRuntimeKind = isDev ? 'dev_build' : 'production_apk';
  const hasNativeModule =
    input?.hasNativeGoogleModule !== undefined
      ? input.hasNativeGoogleModule
      : hasRNGoogleSigninTurboModule();

  if (!hasNativeModule) {
    return {
      runtimeKind,
      isExpoGo: false,
      isWeb: false,
      nativeGoogleSignInAvailable: false,
      unsupportedMessage: MISSING_NATIVE_MODULE_MESSAGE,
    };
  }

  return {
    runtimeKind,
    isExpoGo: false,
    isWeb: false,
    nativeGoogleSignInAvailable: true,
    unsupportedMessage: null,
  };
}
