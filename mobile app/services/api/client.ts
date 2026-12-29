import * as Network from 'expo-network';
import { Platform } from 'react-native';
import {
  API_BASE_URL,
  API_REQUEST_TIMEOUT_MS,
  API_URL_RESOLUTION,
  buildApiUrl,
} from '../../config/api';
import { getSafeNetworkState, isDeviceDefinitelyOffline } from '../networkConnectivity';
import {
  estimateSerializedBytes,
  recordNetworkTransfer,
  type NetworkClassType,
} from '../dataUsageTracker';

export interface ApiRequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  token?: string;
  timeoutMs?: number;
}

export type ApiErrorKind = 'http' | 'timeout' | 'network' | 'offline' | 'config' | 'parse';

export interface ApiResponse<T> {
  ok: boolean;
  status: number;
  data?: T;
  errorKind?: ApiErrorKind;
  message?: string;
}

function extractUserIdFromJwt(token?: string): string | null {
  if (!token) return null;
  try {
    const parts = token.split('.');
    if (parts.length < 2) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const json = JSON.parse(globalThis.atob(base64)) as { id?: string; sub?: string };
    return json?.id || json?.sub || null;
  } catch {
    return null;
  }
}

async function detectNetworkClass(): Promise<NetworkClassType> {
  try {
    const state = await Network.getNetworkStateAsync();
    if (state.type === Network.NetworkStateType.CELLULAR) return 'cellular';
    if (state.type === Network.NetworkStateType.WIFI) return 'wifi';
    if (state.isConnected) return 'other';
    return 'unknown';
  } catch {
    return 'unknown';
  }
}

/**
 * Shared HTTP client for the existing KrishiGuard Express API.
 * Never logs Authorization headers, tokens, or plaintext passwords.
 */
export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {}
): Promise<ApiResponse<T>> {
  const {
    method = 'GET',
    body,
    token,
    timeoutMs = API_REQUEST_TIMEOUT_MS,
  } = options;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  const headers: Record<string, string> = {
    Accept: 'application/json',
  };

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  if (!API_URL_RESOLUTION.isValidConfig || !API_BASE_URL) {
    if (typeof __DEV__ !== 'undefined' && __DEV__) {
      console.log(`[API] Platform: ${Platform.OS} | Error: INVALID_API_CONFIGURATION`);
    }
    return {
      ok: false,
      status: 0,
      errorKind: 'config',
      message: API_URL_RESOLUTION.reason || 'Invalid API base URL configuration.',
    };
  }

  const startedAt = Date.now();
  try {
    const normalizedPath = path.startsWith('/') ? path : `/${path}`;
    const targetUrl = buildApiUrl(API_BASE_URL, normalizedPath);
    if (typeof __DEV__ !== 'undefined' && __DEV__) {
      console.log(`[API] ${method} ${targetUrl} (source=${API_URL_RESOLUTION.source}, timeout=${timeoutMs}ms)`);
    }
    const response = await fetch(targetUrl, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });

    const durationMs = Date.now() - startedAt;
    if (typeof __DEV__ !== 'undefined' && __DEV__) {
      console.log(`[API] <- ${response.status} ${method} ${normalizedPath} (${durationMs}ms)`);
    }

    const contentType = response.headers.get('content-type') || '';
    let parsed: unknown = undefined;
    if (contentType.includes('application/json')) {
      try {
        parsed = await response.json();
      } catch {
        return {
          ok: false,
          status: response.status,
          errorKind: 'parse',
        };
      }
    }

    const userId = extractUserIdFromJwt(token);
    if (userId) {
      const headerLen = Number(response.headers.get('content-length'));
      const downloadBytes =
        Number.isFinite(headerLen) && headerLen >= 0
          ? headerLen
          : parsed !== undefined
            ? estimateSerializedBytes(parsed)
            : null;
      const uploadBytes = body !== undefined ? estimateSerializedBytes(body) : 0;
      void detectNetworkClass().then((networkType) =>
        recordNetworkTransfer({
          userId,
          path: normalizedPath,
          uploadBytes,
          downloadBytes,
          networkType,
        })
      );
    }

    if (!response.ok) {
      const msg =
        parsed && typeof parsed === 'object' && 'message' in parsed && typeof (parsed as { message?: unknown }).message === 'string'
          ? (parsed as { message: string }).message
          : undefined;
      return {
        ok: false,
        status: response.status,
        data: parsed as T,
        errorKind: 'http',
        message: msg,
      };
    }

    return {
      ok: true,
      status: response.status,
      data: parsed as T,
    };
  } catch (err: unknown) {
    const isAbort = Boolean(err && typeof err === 'object' && 'name' in err && err.name === 'AbortError');
    if (isAbort) {
      if (typeof __DEV__ !== 'undefined' && __DEV__) {
        console.log(`[API] <- TIMEOUT ${method} ${path} (${Date.now() - startedAt}ms)`);
      }
      return { ok: false, status: 0, errorKind: 'timeout' };
    }

    const netState = await getSafeNetworkState();
    const offline = isDeviceDefinitelyOffline(netState);
    if (typeof __DEV__ !== 'undefined' && __DEV__) {
      console.log(
        `[API] <- ${offline ? 'DEVICE_OFFLINE' : 'BACKEND_UNREACHABLE'} ${method} ${path} (net=${netState.type ?? 'unknown'}, duration=${Date.now() - startedAt}ms)`
      );
    }
    return { ok: false, status: 0, errorKind: offline ? 'offline' : 'network' };
  } finally {
    clearTimeout(timeoutId);
  }
}
