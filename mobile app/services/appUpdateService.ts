import * as Application from 'expo-application';
import Constants from 'expo-constants';
import * as Updates from 'expo-updates';
import { Linking, Platform } from 'react-native';
import { apiRequest } from './api/client';
import { isDeviceDefinitelyOffline } from './networkConnectivity';

export type UpdateKind = 'up_to_date' | 'ota_ready' | 'apk_optional' | 'apk_required';

export interface ReleaseNotes {
  en: string;
  ta: string;
}

export interface AppVersionMetadata {
  platform: 'android';
  releaseState: 'draft' | 'published' | 'withdrawn';
  isPublished: boolean;
  latestVersion: string;
  latestVersionCode: number;
  minimumSupportedVersionCode: number;
  updateType: 'none' | 'optional' | 'required';
  downloadUrl: string | null;
  sha256: string | null;
  releaseNotes: ReleaseNotes;
  publishedAt: string;
}

export interface InstalledAppInfo {
  appVersion: string;
  versionCode: number;
  runtimeVersion: string | null;
  channel: string | null;
  isExpoGo: boolean;
}

export interface OtaCheckResult {
  supported: boolean;
  available: boolean;
  readyToApply: boolean;
  reason?: string;
  error?: string;
}

export interface AppUpdateCheckResult {
  status: 'checked' | 'throttled' | 'offline' | 'unavailable' | 'error';
  kind: UpdateKind;
  installed: InstalledAppInfo;
  metadata?: AppVersionMetadata;
  ota?: OtaCheckResult;
  checkedAt: number;
  error?: string;
}

const DEFAULT_ALLOWED_REPO_PREFIX = '/mathank-074/crop-care-crew/releases/';
export const UPDATE_CHECK_THROTTLE_MS = 6 * 60 * 60 * 1000; // 6 hours

let lastCheckAt = 0;
let lastCheckResult: AppUpdateCheckResult | null = null;
let activeCheckPromise: Promise<AppUpdateCheckResult> | null = null;
let dismissedVersionCodeInSession: number | null = null;

export function getInstalledAppInfo(): InstalledAppInfo {
  const configVersion = Constants.expoConfig?.version ?? '1.0.0';
  const configVersionCode = Constants.expoConfig?.android?.versionCode ?? 1;

  const nativeVersion =
    Platform.OS === 'web' ? configVersion : Application.nativeApplicationVersion ?? configVersion;
  const rawBuild =
    Platform.OS === 'web'
      ? String(configVersionCode)
      : Application.nativeBuildVersion ?? String(configVersionCode);

  const parsedCode = Number.parseInt(String(rawBuild), 10);
  const versionCode = Number.isFinite(parsedCode) && parsedCode >= 1 ? parsedCode : 1;

  const isExpoGo =
    Constants.executionEnvironment === 'storeClient' || Constants.appOwnership === 'expo';

  let runtimeVersion: string | null = null;
  let channel: string | null = null;
  try {
    runtimeVersion = Updates.runtimeVersion ?? null;
    channel = Updates.channel ?? null;
  } catch {
    runtimeVersion = null;
    channel = null;
  }

  return {
    appVersion: nativeVersion,
    versionCode,
    runtimeVersion,
    channel,
    isExpoGo,
  };
}

export function isTrustedGitHubReleaseUrl(rawUrl: unknown): rawUrl is string {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return false;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    const pathname = parsed.pathname || '';

    if (host === 'github.com') {
      if (!pathname.toLowerCase().startsWith(DEFAULT_ALLOWED_REPO_PREFIX)) {
        return false;
      }
      if (pathname.toLowerCase().includes('/releases/download/')) {
        return pathname.toLowerCase().endsWith('.apk');
      }
      return true;
    }

    if (
      host === 'objects.githubusercontent.com' ||
      host === 'github-releases.githubusercontent.com'
    ) {
      return pathname.length > 1;
    }

    return false;
  } catch {
    return false;
  }
}

export function validateBackendReleaseMetadata(raw: unknown): AppVersionMetadata | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;

  if (obj.platform !== 'android') return null;
  const releaseState =
    obj.releaseState === 'draft' ||
    obj.releaseState === 'published' ||
    obj.releaseState === 'withdrawn'
      ? obj.releaseState
      : 'draft';
  const isPublished = releaseState === 'published' && obj.isPublished !== false;

  if (typeof obj.latestVersion !== 'string' || !/^\d+\.\d+\.\d+/.test(obj.latestVersion.trim())) {
    return null;
  }
  const latestCode = Number(obj.latestVersionCode);
  const minCode = Number(obj.minimumSupportedVersionCode);
  if (!Number.isInteger(latestCode) || latestCode < 1) return null;
  if (!Number.isInteger(minCode) || minCode < 1 || minCode > latestCode) return null;

  const updateType = obj.updateType;
  if (updateType !== 'none' && updateType !== 'optional' && updateType !== 'required') {
    return null;
  }

  const sha256Valid =
    typeof obj.sha256 === 'string' && /^[a-f0-9]{64}$/i.test(obj.sha256.trim());

  let cleanDownloadUrl: string | null = null;
  if (isPublished) {
    if (!isTrustedGitHubReleaseUrl(obj.downloadUrl) || !sha256Valid) {
      return null;
    }
    cleanDownloadUrl = obj.downloadUrl.trim();
  }

  const notes = obj.releaseNotes as Record<string, unknown> | undefined;
  if (
    !notes ||
    typeof notes.en !== 'string' ||
    !notes.en.trim() ||
    typeof notes.ta !== 'string' ||
    !notes.ta.trim()
  ) {
    return null;
  }

  return {
    platform: 'android',
    releaseState,
    isPublished,
    latestVersion: obj.latestVersion.trim(),
    latestVersionCode: latestCode,
    minimumSupportedVersionCode: minCode,
    updateType: isPublished ? updateType : 'none',
    downloadUrl: cleanDownloadUrl,
    sha256: isPublished && sha256Valid ? String(obj.sha256).trim().toLowerCase() : null,
    releaseNotes: {
      en: notes.en.trim(),
      ta: notes.ta.trim(),
    },
    publishedAt:
      typeof obj.publishedAt === 'string' ? obj.publishedAt : new Date().toISOString(),
  };
}

export async function checkAndFetchOtaUpdate(
  installed: InstalledAppInfo = getInstalledAppInfo()
): Promise<OtaCheckResult> {
  if (Platform.OS === 'web' || __DEV__ || installed.isExpoGo || !Updates.isEnabled) {
    return {
      supported: false,
      available: false,
      readyToApply: false,
      reason: 'ota_unavailable_in_runtime',
    };
  }

  try {
    const check = await Updates.checkForUpdateAsync();
    if (!check.isAvailable) {
      return {
        supported: true,
        available: false,
        readyToApply: false,
      };
    }

    const fetchResult = await Updates.fetchUpdateAsync();
    return {
      supported: true,
      available: true,
      readyToApply: Boolean(fetchResult.isNew),
    };
  } catch (err) {
    return {
      supported: true,
      available: false,
      readyToApply: false,
      error: err instanceof Error ? err.message : 'OTA update check failed',
    };
  }
}

export async function applyReadyOtaUpdate(): Promise<boolean> {
  try {
    if (Platform.OS === 'web' || __DEV__ || !Updates.isEnabled) return false;
    await Updates.reloadAsync();
    return true;
  } catch {
    return false;
  }
}

export async function openTrustedReleaseDownload(url: string): Promise<boolean> {
  if (!isTrustedGitHubReleaseUrl(url)) {
    return false;
  }
  try {
    const supported = await Linking.canOpenURL(url);
    if (!supported) return false;
    await Linking.openURL(url);
    return true;
  } catch {
    return false;
  }
}

export function dismissOptionalUpdateForSession(versionCode: number): void {
  dismissedVersionCodeInSession = versionCode;
}

export function isOptionalUpdateDismissedInSession(versionCode: number): boolean {
  return dismissedVersionCodeInSession === versionCode;
}

export function resetAppUpdateSessionState(): void {
  lastCheckAt = 0;
  lastCheckResult = null;
  activeCheckPromise = null;
  dismissedVersionCodeInSession = null;
}

export async function checkForAppUpdates(options?: {
  force?: boolean;
  now?: number;
}): Promise<AppUpdateCheckResult> {
  const force = Boolean(options?.force);
  const now = options?.now ?? Date.now();
  const installed = getInstalledAppInfo();

  if (!force && lastCheckResult && now - lastCheckAt < UPDATE_CHECK_THROTTLE_MS) {
    return {
      ...lastCheckResult,
      status: 'throttled',
    };
  }

  if (activeCheckPromise) {
    return activeCheckPromise;
  }

  activeCheckPromise = (async (): Promise<AppUpdateCheckResult> => {
    try {
      const offline = await isDeviceDefinitelyOffline();
      if (offline) {
        return {
          status: 'offline',
          kind: 'up_to_date',
          installed,
          checkedAt: now,
        };
      }

      const response = await apiRequest<Record<string, unknown>>(
        `/api/app/version?platform=android&versionCode=${installed.versionCode}`,
        { method: 'GET', timeoutMs: 8000 }
      );

      if (!response.ok || !response.data) {
        return {
          status: response.status >= 500 || response.errorKind === 'network' || response.errorKind === 'timeout'
            ? 'unavailable'
            : 'error',
          kind: 'up_to_date',
          installed,
          checkedAt: now,
          error: response.message || 'Unable to reach update server',
        };
      }

      const metadata = validateBackendReleaseMetadata(response.data);
      if (!metadata) {
        return {
          status: 'error',
          kind: 'up_to_date',
          installed,
          checkedAt: now,
          error: 'Invalid or untrusted release metadata',
        };
      }

      let kind: UpdateKind = 'up_to_date';
      let ota: OtaCheckResult | undefined;

      if (metadata.isPublished && metadata.downloadUrl) {
        if (installed.versionCode < metadata.minimumSupportedVersionCode) {
          kind = 'apk_required';
        } else if (installed.versionCode < metadata.latestVersionCode) {
          kind = metadata.updateType === 'required' ? 'apk_required' : 'apk_optional';
        } else {
          ota = await checkAndFetchOtaUpdate(installed);
          if (ota.readyToApply) {
            kind = 'ota_ready';
          }
        }
      } else {
        ota = await checkAndFetchOtaUpdate(installed);
        if (ota.readyToApply) {
          kind = 'ota_ready';
        }
      }

      const result: AppUpdateCheckResult = {
        status: 'checked',
        kind,
        installed,
        metadata,
        ota,
        checkedAt: now,
      };
      lastCheckAt = now;
      lastCheckResult = result;
      return result;
    } catch (err) {
      return {
        status: 'error',
        kind: 'up_to_date',
        installed,
        checkedAt: now,
        error: err instanceof Error ? err.message : 'Update check failed',
      };
    } finally {
      activeCheckPromise = null;
    }
  })();

  return activeCheckPromise;
}
