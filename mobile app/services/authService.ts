import { isGoogleOAuthConfigured } from '../config/api';
import { apiRequest, type ApiResponse } from './api/client';
import { saveSecureSession } from './authSessionStorage';
import type {
  AuthResult,
  AuthSession,
  AuthUser,
  AuthUserLocation,
  LoginCredentials,
  OAuthRegisterPayload,
  OAuthSuggestedProfile,
  RegisterPayload,
} from '../types';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const INDIAN_MOBILE_PATTERN = /^[6-9]\d{9}$/;
const MIN_PASSWORD_LENGTH = 15;

function normalizeIndianPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits.slice(2);
  }
  return digits;
}

interface BackendAuthResponse {
  token?: string;
  refreshToken?: string;
  user?: {
    id?: string;
    _id?: string;
    name?: string;
    email?: string;
    phone?: string;
    profile_img?: string;
    preferred_language?: 'en' | 'ta';
    location?: AuthUserLocation;
    farmingExperience?: string;
    defaultFarmId?: string | null;
    createdAt?: string;
  };
  needsRegistration?: boolean;
  suggested?: OAuthSuggestedProfile;
}

function decodeJwtExpiryMs(token: string): number | undefined {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return undefined;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const decoded = typeof globalThis.atob === 'function' ? globalThis.atob(padded) : '';
    if (!decoded) return undefined;
    const payload = JSON.parse(decoded) as { exp?: number };
    return typeof payload.exp === 'number' ? payload.exp * 1000 : undefined;
  } catch {
    return undefined;
  }
}

function mapNetworkError(res: ApiResponse<unknown>): AuthResult<never> {
  if (res.errorKind === 'config') return { ok: false, errorCode: 'invalid_api_config' };
  if (res.errorKind === 'offline') return { ok: false, errorCode: 'device_offline' };
  if (res.errorKind === 'timeout') return { ok: false, errorCode: 'timeout' };
  if (res.errorKind === 'network') return { ok: false, errorCode: 'backend_unreachable' };
  if (res.errorKind === 'parse') return { ok: false, errorCode: 'invalid_server_response' };
  if (res.status >= 500) return { ok: false, errorCode: 'server_error' };
  if (res.status === 404) return { ok: false, errorCode: 'user_not_found' };
  if (res.status === 401) return { ok: false, errorCode: 'session_expired' };
  return { ok: false, errorCode: 'unknown' };
}

function toSession(payload?: BackendAuthResponse): AuthSession | null {
  const userId = payload?.user?.id || payload?.user?._id;
  if (!payload?.token || !userId || !payload?.user?.email) {
    return null;
  }
  return {
    token: payload.token,
    refreshToken: typeof payload.refreshToken === 'string' ? payload.refreshToken : undefined,
    user: {
      id: userId,
      name: payload.user.name || 'Farmer',
      email: payload.user.email,
      phone: payload.user.phone,
      profile_img: payload.user.profile_img,
      preferred_language: payload.user.preferred_language,
      location: payload.user.location,
      farmingExperience: payload.user.farmingExperience,
      defaultFarmId: payload.user.defaultFarmId ?? null,
      createdAt: payload.user.createdAt,
    },
    issuedAt: Date.now(),
    expiresAt: decodeJwtExpiryMs(payload.token),
  };
}

export function validateLoginInput(credentials: LoginCredentials): AuthResult<LoginCredentials> {
  const email = credentials.email.trim().toLowerCase();
  const password = credentials.password;

  if (!email || !password) {
    return { ok: false, errorCode: 'missing_fields' };
  }
  if (!EMAIL_PATTERN.test(email)) {
    return { ok: false, errorCode: 'invalid_email' };
  }
  return { ok: true, data: { email, password } };
}

export function validateRegisterInput(
  payload: RegisterPayload
): AuthResult<{ name: string; email: string; phone: string; password: string }> {
  const name = payload.name.trim();
  const email = payload.email.trim().toLowerCase();
  const normalizedPhone = normalizeIndianPhone(payload.phone.trim());
  const password = payload.password;
  const confirmPassword = payload.confirmPassword;

  if (!name || !email || !normalizedPhone || !password || !confirmPassword) {
    return { ok: false, errorCode: 'missing_fields' };
  }
  if (!EMAIL_PATTERN.test(email)) {
    return { ok: false, errorCode: 'invalid_email' };
  }
  if (!INDIAN_MOBILE_PATTERN.test(normalizedPhone)) {
    return { ok: false, errorCode: 'invalid_phone' };
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    return { ok: false, errorCode: 'password_too_short' };
  }
  if (password !== confirmPassword) {
    return { ok: false, errorCode: 'password_mismatch' };
  }
  return { ok: true, data: { name, email, phone: `+91${normalizedPhone}`, password } };
}

/**
 * POST /api/auth/login -> { email, password }
 * Note: Existing User schema does not support username login.
 */
export async function loginWithEmailPassword(
  credentials: LoginCredentials
): Promise<AuthResult<AuthSession>> {
  const validation = validateLoginInput(credentials);
  if (!validation.ok || !validation.data) {
    return { ok: false, errorCode: validation.errorCode ?? 'missing_fields' };
  }

  const res = await apiRequest<BackendAuthResponse>('/api/auth/login', {
    method: 'POST',
    body: validation.data,
  });

  if (!res.ok) {
    if (res.status === 400 || res.status === 401) {
      return { ok: false, errorCode: 'invalid_credentials' };
    }
    return mapNetworkError(res);
  }

  const session = toSession(res.data);
  if (!session) return { ok: false, errorCode: 'server_error' };

  await saveSecureSession(session);
  return { ok: true, data: session };
}

/**
 * POST /api/auth/register -> { name, email, password, phone }
 * Matches existing backend User schema requirements.
 */
export async function registerWithEmailPassword(
  payload: RegisterPayload
): Promise<AuthResult<AuthSession>> {
  const validation = validateRegisterInput(payload);
  if (!validation.ok || !validation.data) {
    return { ok: false, errorCode: validation.errorCode ?? 'missing_fields' };
  }

  const res = await apiRequest<BackendAuthResponse>('/api/auth/register', {
    method: 'POST',
    body: validation.data,
  });

  if (!res.ok) {
    if (res.status === 400 && res.message?.toLowerCase().includes('exists')) {
      return { ok: false, errorCode: 'user_exists' };
    }
    if (res.status === 400) {
      return { ok: false, errorCode: 'missing_fields' };
    }
    return mapNetworkError(res);
  }

  const session = toSession(res.data);
  if (!session) return { ok: false, errorCode: 'server_error' };

  await saveSecureSession(session);
  return { ok: true, data: session };
}

/**
 * Exchanges a verified native Google `id_token` with the existing backend:
 * POST /api/auth/google -> { id_token }
 * Returns `oauth_needs_registration` + `suggestedOAuthProfile` on HTTP 409.
 */
export async function exchangeGoogleIdToken(idToken: string): Promise<AuthResult<AuthSession>> {
  if (!idToken) return { ok: false, errorCode: 'oauth_cancelled' };

  const res = await apiRequest<BackendAuthResponse>('/api/auth/google', {
    method: 'POST',
    body: { id_token: idToken },
  });

  if (res.status === 409 && res.data?.needsRegistration && res.data?.suggested) {
    return {
      ok: false,
      errorCode: 'oauth_needs_registration',
      suggestedOAuthProfile: res.data.suggested,
    };
  }

  if (!res.ok) {
    if (res.status === 400 && res.message?.toLowerCase().includes('not configured')) {
      return { ok: false, errorCode: 'oauth_not_configured' };
    }
    return mapNetworkError(res);
  }

  const session = toSession(res.data);
  if (!session) return { ok: false, errorCode: 'server_error' };

  await saveSecureSession(session);
  return { ok: true, data: session };
}

/**
 * POST /api/auth/oauth/register -> completes new Google user creation
 * matching existing backend required fields (`name`, `email`, `phone`).
 */
export async function completeOAuthRegistration(
  payload: OAuthRegisterPayload
): Promise<AuthResult<AuthSession>> {
  const normalizedPhone = normalizeIndianPhone(payload.phone.trim());
  if (!payload.name.trim() || !payload.email.trim() || !normalizedPhone) {
    return { ok: false, errorCode: 'missing_fields' };
  }
  if (!INDIAN_MOBILE_PATTERN.test(normalizedPhone)) {
    return { ok: false, errorCode: 'invalid_phone' };
  }

  const res = await apiRequest<BackendAuthResponse>('/api/auth/oauth/register', {
    method: 'POST',
    body: {
      name: payload.name.trim(),
      email: payload.email.trim().toLowerCase(),
      phone: `+91${normalizedPhone}`,
      profile_img: payload.profile_img || '',
      ...(payload.location ? { location: payload.location } : {}),
    },
  });

  if (!res.ok) {
    if (res.status === 400 && res.message?.toLowerCase().includes('exists')) {
      return { ok: false, errorCode: 'user_exists' };
    }
    return mapNetworkError(res);
  }

  const session = toSession(res.data);
  if (!session) return { ok: false, errorCode: 'server_error' };

  await saveSecureSession(session);
  return { ok: true, data: session };
}

let inFlightRefreshPromise: Promise<AuthResult<AuthSession>> | null = null;

/**
 * Returns true when the access JWT is expired or within 15 minutes of expiry.
 */
export function shouldRefreshAccessToken(session: AuthSession): boolean {
  if (!session.refreshToken) return false;
  if (!session.expiresAt) return false;
  const REFRESH_WINDOW_MS = 15 * 60 * 1000;
  return Date.now() >= session.expiresAt - REFRESH_WINDOW_MS;
}

/**
 * Silently rotates the refresh token and issues a fresh access JWT via POST /api/auth/refresh.
 * Uses a single-flight lock to prevent concurrent refresh requests from triggering token-reuse revocation.
 */
export async function refreshAuthSession(
  session: AuthSession
): Promise<AuthResult<AuthSession>> {
  if (!session.refreshToken) {
    return { ok: false, errorCode: 'session_expired' };
  }
  if (inFlightRefreshPromise) {
    return inFlightRefreshPromise;
  }

  inFlightRefreshPromise = (async () => {
    try {
      const res = await apiRequest<BackendAuthResponse>('/api/auth/refresh', {
        method: 'POST',
        body: { refreshToken: session.refreshToken },
      });

      if (!res.ok) {
        return mapNetworkError(res);
      }

      const next = toSession(res.data);
      if (!next) {
        return { ok: false, errorCode: 'server_error' };
      }

      const merged: AuthSession = {
        ...next,
        refreshToken: next.refreshToken || session.refreshToken,
      };
      await saveSecureSession(merged);
      return { ok: true, data: merged };
    } finally {
      inFlightRefreshPromise = null;
    }
  })();

  return inFlightRefreshPromise;
}

/**
 * Best-effort server session revocation on explicit logout.
 */
export async function logoutSessionWithServer(session: AuthSession | null): Promise<void> {
  if (!session?.token) return;
  try {
    await apiRequest('/api/auth/logout', {
      method: 'POST',
      token: session.token,
      body: {},
    });
  } catch {
    // Local session still clears cleanly even if device is offline during logout
  }
}

/**
 * Validates the stored JWT against GET /api/auth/user/:id and refreshes user profile.
 * Caller MUST NOT wipe valid stored credentials on `network_error` or `timeout`.
 */
export async function verifySessionWithServer(
  session: AuthSession
): Promise<AuthResult<AuthUser>> {
  const res = await apiRequest<{ user?: AuthUser & { _id?: string } }>(
    `/api/auth/user/${encodeURIComponent(session.user.id)}`,
    { method: 'GET', token: session.token }
  );

  if (!res.ok) {
    return mapNetworkError(res);
  }

  const rawUser = res.data?.user;
  const userId = rawUser?.id || rawUser?._id;
  if (!rawUser || !userId || !rawUser.email) {
    return { ok: false, errorCode: 'server_error' };
  }

  return {
    ok: true,
    data: {
      id: userId,
      name: rawUser.name || session.user.name,
      email: rawUser.email,
      phone: rawUser.phone,
      profile_img: rawUser.profile_img,
      preferred_language: rawUser.preferred_language,
      location: rawUser.location,
      farmingExperience: rawUser.farmingExperience,
      defaultFarmId: rawUser.defaultFarmId ?? null,
      createdAt: rawUser.createdAt,
    },
  };
}

/**
 * GET /api/health-check -> verifies backend reachability from mobile.
 */
export async function checkBackendHealth(): Promise<boolean> {
  const res = await apiRequest<{ status?: string }>('/api/health-check', {
    method: 'GET',
    timeoutMs: 5000,
  });
  return res.ok && res.data?.status === 'ok';
}

/**
 * Native Google Sign-In trigger wired to @react-native-google-signin/google-signin.
 * Dynamically delegates to avoid circular dependency with googleAuthService.
 */
export async function initiateGoogleSignIn(): Promise<AuthResult<AuthSession>> {
  if (!isGoogleOAuthConfigured()) {
    return { ok: false, errorCode: 'oauth_not_configured' };
  }
  const { performNativeGoogleSignIn } = await import('./auth/googleAuthService');
  return performNativeGoogleSignIn();
}
