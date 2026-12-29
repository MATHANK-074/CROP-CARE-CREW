import { NativeModules, Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Device from 'expo-device';

export type ApiUrlSource =
  | 'env_override'
  | 'expo_web_location'
  | 'expo_metro_lan'
  | 'android_emulator'
  | 'ios_simulator'
  | 'missing_production_config';

export interface ApiResolutionContext {
  platformOs: string;
  isDev: boolean;
  isDevice: boolean | null;
  envApiUrl?: string;
  extraApiUrl?: string;
  metroHostUri?: string | null;
  webHostname?: string | null;
  webProtocol?: string | null;
}

export interface ApiResolutionResult {
  baseUrl: string;
  source: ApiUrlSource;
  isValidConfig: boolean;
  reason?: string;
}

const DEFAULT_BACKEND_PORT = 5001;

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '0.0.0.0', '::1']);

function isTunnelOrPublicMetroHost(host: string): boolean {
  const h = host.toLowerCase();
  return (
    h.endsWith('.exp.direct') ||
    h.endsWith('.expo.dev') ||
    h.endsWith('.ngrok.io') ||
    h.endsWith('.ngrok-free.app') ||
    h.endsWith('.loca.lt')
  );
}

/**
 * Normalizes a backend base URL:
 * - Trims whitespace and trailing slashes
 * - Strips trailing `/api` so callers appending `/api/...` never create `/api/api/...`
 */
export function normalizeApiBaseUrl(rawUrl: string): string {
  let cleaned = String(rawUrl || '').trim().replace(/\/+$/, '');
  if (cleaned.toLowerCase().endsWith('/api')) {
    cleaned = cleaned.slice(0, -4).replace(/\/+$/, '');
  }
  return cleaned;
}

/**
 * Builds a full endpoint URL without duplicate `/api/api` prefixes.
 */
export function buildApiUrl(baseUrl: string, path: string): string {
  const cleanBase = normalizeApiBaseUrl(baseUrl);
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${cleanBase}${normalizedPath}`;
}

export function extractHostFromUri(rawUri?: string | null): string | null {
  if (!rawUri || typeof rawUri !== 'string') return null;
  const trimmed = rawUri.trim();
  if (!trimmed) return null;

  try {
    const withScheme = trimmed.includes('://') ? trimmed : `http://${trimmed}`;
    const url = new URL(withScheme);
    return url.hostname || null;
  } catch {
    const withoutScheme = trimmed.replace(/^[a-z]+:\/\//i, '');
    const hostPort = withoutScheme.split('/')[0] || '';
    const host = hostPort.split(':')[0] || '';
    return host || null;
  }
}

export function isValidPhysicalDeviceBackendUrl(rawUrl: string): boolean {
  const normalized = normalizeApiBaseUrl(rawUrl);
  if (!/^https?:\/\//i.test(normalized)) return false;
  const host = extractHostFromUri(normalized);
  if (!host) return false;
  if (LOOPBACK_HOSTS.has(host.toLowerCase())) return false;
  if (isTunnelOrPublicMetroHost(host)) return false;
  return true;
}

export function resolveApiBaseUrlForContext(ctx: ApiResolutionContext): ApiResolutionResult {
  const explicitRaw = ctx.envApiUrl || ctx.extraApiUrl || '';
  const explicit = normalizeApiBaseUrl(explicitRaw);

  // 1. Expo Web running locally in a browser
  if (ctx.platformOs === 'web') {
    if (explicit && /^https:\/\//i.test(explicit)) {
      return { baseUrl: explicit, source: 'env_override', isValidConfig: true };
    }
    const webHost = ctx.webHostname || 'localhost';
    const proto = ctx.webProtocol === 'https:' ? 'https:' : 'http:';
    if (LOOPBACK_HOSTS.has(webHost.toLowerCase()) || !explicit) {
      return {
        baseUrl: `${proto}//${webHost}:${DEFAULT_BACKEND_PORT}`,
        source: 'expo_web_location',
        isValidConfig: true,
      };
    }
    return { baseUrl: explicit, source: 'env_override', isValidConfig: true };
  }

  const isPhysicalDevice = ctx.isDevice !== false;

  // 2. Explicit EXPO_PUBLIC_API_URL / EXPO_PUBLIC_API_BASE_URL override
  if (explicit) {
    if (isPhysicalDevice && !isValidPhysicalDeviceBackendUrl(explicit)) {
      return {
        baseUrl: '',
        source: 'missing_production_config',
        isValidConfig: false,
        reason: `Configured URL "${explicit}" is not reachable from a physical mobile device.`,
      };
    }
    return { baseUrl: explicit, source: 'env_override', isValidConfig: true };
  }

  // 3. Development Metro LAN host discovery (Expo Go / Dev Client on physical Android or iOS)
  if (ctx.isDev && ctx.metroHostUri) {
    const metroHost = extractHostFromUri(ctx.metroHostUri);
    if (
      metroHost &&
      !LOOPBACK_HOSTS.has(metroHost.toLowerCase()) &&
      !isTunnelOrPublicMetroHost(metroHost)
    ) {
      return {
        baseUrl: `http://${metroHost}:${DEFAULT_BACKEND_PORT}`,
        source: 'expo_metro_lan',
        isValidConfig: true,
      };
    }
  }

  // 4. Emulator / Simulator fallbacks (only when NOT a physical device)
  if (ctx.isDev && ctx.isDevice === false) {
    if (ctx.platformOs === 'android') {
      return {
        baseUrl: `http://10.0.2.2:${DEFAULT_BACKEND_PORT}`,
        source: 'android_emulator',
        isValidConfig: true,
      };
    }
    if (ctx.platformOs === 'ios') {
      return {
        baseUrl: `http://localhost:${DEFAULT_BACKEND_PORT}`,
        source: 'ios_simulator',
        isValidConfig: true,
      };
    }
  }

  // 5. Fallback when Device.isDevice is unknown/null in dev vs production standalone
  if (ctx.isDev && ctx.platformOs === 'android' && ctx.isDevice == null) {
    return {
      baseUrl: `http://10.0.2.2:${DEFAULT_BACKEND_PORT}`,
      source: 'android_emulator',
      isValidConfig: true,
      reason: 'Metro LAN host unavailable; falling back to Android emulator host.',
    };
  }

  return {
    baseUrl: '',
    source: 'missing_production_config',
    isValidConfig: false,
    reason: 'EXPO_PUBLIC_API_URL is required for physical devices when Metro LAN host is unavailable.',
  };
}

function getRuntimeMetroHostUri(): string | null {
  const manifest2Host = (Constants.manifest2 as { extra?: { expoGo?: { debuggerHost?: string } } } | null)
    ?.extra?.expoGo?.debuggerHost;
  const expoGoHost = (Constants as unknown as { expoGoConfig?: { debuggerHost?: string } })
    ?.expoGoConfig?.debuggerHost;
  const expoCfgHost = Constants.expoConfig?.hostUri;
  const scriptUrl = (NativeModules as { SourceCode?: { scriptURL?: string } })?.SourceCode?.scriptURL;

  return expoCfgHost || expoGoHost || manifest2Host || scriptUrl || null;
}

export const API_URL_RESOLUTION: ApiResolutionResult = resolveApiBaseUrlForContext({
  platformOs: Platform.OS,
  isDev: typeof __DEV__ !== 'undefined' ? __DEV__ : process.env.NODE_ENV !== 'production',
  isDevice: Platform.OS === 'web' ? false : Device.isDevice,
  envApiUrl: process.env.EXPO_PUBLIC_API_URL || process.env.EXPO_PUBLIC_API_BASE_URL,
  extraApiUrl:
    typeof Constants.expoConfig?.extra?.apiBaseUrl === 'string'
      ? Constants.expoConfig.extra.apiBaseUrl
      : undefined,
  metroHostUri: Platform.OS === 'web' ? null : getRuntimeMetroHostUri(),
  webHostname:
    Platform.OS === 'web' && typeof window !== 'undefined' ? window.location?.hostname : null,
  webProtocol:
    Platform.OS === 'web' && typeof window !== 'undefined' ? window.location?.protocol : null,
});

export const API_BASE_URL = API_URL_RESOLUTION.baseUrl;

export const API_REQUEST_TIMEOUT_MS = 12_000;

if (typeof __DEV__ !== 'undefined' && __DEV__) {
  console.log(`[API] Platform: ${Platform.OS}`);
  console.log('[API] Environment: Development');
  console.log(`[API] Host source: ${API_URL_RESOLUTION.source}`);
  console.log(`[API] Backend: ${API_BASE_URL || '(unconfigured)'}`);
}

export const GOOGLE_OAUTH_CONFIG = {
  webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID || '',
  androidClientId: process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID || '',
  iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID || '',
} as const;

export function isGoogleOAuthConfigured(): boolean {
  return Boolean(
    GOOGLE_OAUTH_CONFIG.webClientId ||
      GOOGLE_OAUTH_CONFIG.androidClientId ||
      GOOGLE_OAUTH_CONFIG.iosClientId
  );
}
