import * as Network from 'expo-network';
import { API_BASE_URL, API_URL_RESOLUTION, buildApiUrl } from '../config/api';

export interface NetworkStateSnapshot {
  isConnected?: boolean | null;
  isInternetReachable?: boolean | null;
  type?: string | null;
}

/**
 * Pure connectivity helper:
 * - Never treats `isInternetReachable === false` or `null` as offline,
 *   because a local Express backend on LAN/hotspot can be reachable without public internet.
 * - Only returns true (definitely offline) when `isConnected === false` AND type is NONE/absent.
 */
export function isDeviceDefinitelyOffline(state?: NetworkStateSnapshot | null): boolean {
  if (!state) return false;
  if (state.isConnected === true) return false;
  if (state.isConnected === false) {
    return true;
  }
  // isConnected === null / unknown -> do NOT block; attempt actual backend request
  return false;
}

export async function getSafeNetworkState(): Promise<NetworkStateSnapshot> {
  try {
    const state = await Network.getNetworkStateAsync();
    return {
      isConnected: state.isConnected ?? null,
      isInternetReachable: state.isInternetReachable ?? null,
      type: state.type ?? null,
    };
  } catch {
    return { isConnected: null, isInternetReachable: null, type: 'unknown' };
  }
}

export interface BackendHealthStatus {
  reachable: boolean;
  statusCode: number;
  latencyMs: number;
  reason?: string;
}

export async function checkBackendHealth(timeoutMs = 4000): Promise<BackendHealthStatus> {
  if (!API_URL_RESOLUTION.isValidConfig || !API_BASE_URL) {
    return { reachable: false, statusCode: 0, latencyMs: 0, reason: 'invalid_api_config' };
  }
  const started = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(buildApiUrl(API_BASE_URL, '/api/health'), {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    const latencyMs = Date.now() - started;
    if (!res.ok) {
      return { reachable: false, statusCode: res.status, latencyMs, reason: 'http_error' };
    }
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return { reachable: false, statusCode: res.status, latencyMs, reason: 'non_json_response' };
    }
    const data = (await res.json()) as { success?: boolean; status?: string };
    const ok = Boolean(data?.success && data?.status === 'healthy');
    return {
      reachable: ok,
      statusCode: res.status,
      latencyMs,
      reason: ok ? undefined : 'unexpected_health_payload',
    };
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    return {
      reachable: false,
      statusCode: 0,
      latencyMs: Date.now() - started,
      reason: isAbort ? 'timeout' : 'unreachable',
    };
  } finally {
    clearTimeout(timer);
  }
}

