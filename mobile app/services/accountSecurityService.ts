import { Platform } from 'react-native';
import { apiRequest } from './api/client';
import type { AuthSession, AuthUser } from '../types';
import type {
  AccountRecoveryMethod,
  AccountSecurityOverview,
  AccountSession,
  EmailVerificationState,
  MobileVerificationState,
  SecurityActivity,
  SecurityActivityCategory,
  SignInMethod,
  TwoStepVerificationStatus,
} from '../types/accountSecurity';

export const MIN_BACKEND_PASSWORD_LENGTH = 15;

export function maskPhoneNumber(phone?: string | null): string | null {
  const clean = String(phone || '').trim();
  if (!clean) return null;
  if (clean.length <= 4) return clean;
  const tail = clean.slice(-4);
  return `${'•'.repeat(Math.max(4, clean.length - 4))}${tail}`;
}

export function localizeSecurityError(
  code: string | undefined,
  fallbackMessage: string | undefined,
  isTamil: boolean
): string {
  switch (code) {
    case 'OTP_INVALID':
    case 'OTP_INVALID_FORMAT':
      return isTamil ? 'தவறான சரிபார்ப்புக் குறியீடு.' : 'Invalid verification code.';
    case 'OTP_EXPIRED':
      return isTamil ? 'சரிபார்ப்புக் குறியீடு காலாவதியாகிவிட்டது.' : 'Verification code expired.';
    case 'OTP_RESEND_COOLDOWN':
      return isTamil
        ? 'மற்றொரு குறியீட்டைக் கோருவதற்கு முன் சற்று காத்திருக்கவும்.'
        : 'Please wait before requesting another code.';
    case 'OTP_MAX_ATTEMPTS':
    case 'RATE_LIMITED':
      return isTamil
        ? 'அதிக முயற்சிகள். சற்று நேரம் கழித்து மீண்டும் முயற்சிக்கவும்.'
        : 'Too many verification attempts. Please try again later.';
    case 'INCORRECT_CURRENT_PASSWORD':
      return isTamil ? 'தற்போதைய கடவுச்சொல் தவறானது.' : 'Incorrect current password.';
    case 'PASSWORD_TOO_SHORT':
      return isTamil
        ? `கடவுச்சொல் குறைந்தது ${MIN_BACKEND_PASSWORD_LENGTH} எழுத்துகள் இருக்க வேண்டும்.`
        : `Password must be at least ${MIN_BACKEND_PASSWORD_LENGTH} characters.`;
    case 'PASSWORD_UNCHANGED':
      return isTamil
        ? 'புதிய கடவுச்சொல் தற்போதைய கடவுச்சொல்லிலிருந்து வேறுபட வேண்டும்.'
        : 'New password must differ from current password.';
    case 'PASSWORD_MISMATCH':
      return isTamil
        ? 'கடவுச்சொற்கள் பொருந்தவில்லை.'
        : 'Passwords do not match.';
    case 'RESET_TOKEN_INVALID':
      return isTamil
        ? 'கடவுச்சொல் மீட்பு அடையாளம் காலாவதியானது அல்லது தவறானது.'
        : 'Password reset session expired or invalid. Please request a new code.';
    case 'GOOGLE_ACCOUNT_RESET_UNSUPPORTED':
      return isTamil
        ? 'Google உள்நுழைவு கணக்குகளுக்கு கடவுச்சொல் மீட்பு ஆதரிக்கப்படவில்லை.'
        : 'Password reset is not supported for Google Sign-In accounts.';
    case 'device_offline':
      return isTamil
        ? 'இணைய இணைப்பு தேவை. இணைப்பைச் சரிபார்த்து மீண்டும் முயற்சிக்கவும்.'
        : 'Internet connection required. Check your connection and try again.';
    case 'EMAIL_SERVICE_UNAVAILABLE':
      return isTamil
        ? 'மின்னஞ்சல் சேவை தற்காலிகமாக கிடைக்கவில்லை.'
        : 'Email service temporarily unavailable.';
    case 'SESSION_REVOKED':
    case 'SESSION_EXPIRED':
    case 'TOKEN_INVALID':
    case 'UNAUTHORIZED':
      return isTamil
        ? 'அமர்வு காலாவதியானது. மீண்டும் உள்நுழையவும்.'
        : 'Session expired. Please sign in again.';
    default:
      return (
        fallbackMessage ||
        (isTamil ? 'செயலை முடிக்க முடியவில்லை. மீண்டும் முயற்சிக்கவும்.' : 'Unable to complete request.')
      );
  }
}

export function getEmailVerificationStatus(user?: AuthUser | null): EmailVerificationState {
  const email = user?.email ? user.email.trim() : null;
  if (!email) {
    return { email: null, status: 'unavailable' };
  }
  const verified = (user as { emailVerified?: boolean } | null | undefined)?.emailVerified;
  if (verified === true) return { email, status: 'verified' };
  if (verified === false) return { email, status: 'not_verified' };
  return { email, status: 'unavailable' };
}

export function getMobileVerificationStatus(user?: AuthUser | null): MobileVerificationState {
  const phone = user?.phone ? user.phone.trim() : null;
  if (!phone) {
    return {
      phone: null,
      maskedPhone: null,
      hasPhone: false,
      status: 'unavailable',
    };
  }
  return {
    phone,
    maskedPhone: maskPhoneNumber(phone),
    hasPhone: true,
    status: 'unavailable',
  };
}

export function getConnectedSignInMethods(user?: AuthUser | null): SignInMethod[] {
  const email = user?.email ? user.email.trim() : null;
  return [
    {
      id: 'email_password',
      status: email ? 'connected' : 'unavailable',
      identifier: email,
      canConnect: false,
      canDisconnect: false,
    },
  ];
}

export function getTwoStepVerificationStatus(): TwoStepVerificationStatus {
  return {
    status: 'unavailable',
    supportedMethods: [
      { id: 'authenticator', available: false },
      { id: 'email_otp', available: false },
      { id: 'sms_otp', available: false },
    ],
  };
}

export function getActiveSessions(session?: AuthSession | null): {
  sessionsAvailable: boolean;
  currentSession: AccountSession | null;
  otherSessions: AccountSession[];
} {
  if (!session?.token || !session.user?.id) {
    return {
      sessionsAvailable: false,
      currentSession: null,
      otherSessions: [],
    };
  }

  return {
    sessionsAvailable: false,
    currentSession: {
      id: 'current-device',
      deviceName: Platform.OS === 'web' ? 'Web Browser' : 'This Mobile Device',
      platform: Platform.OS,
      clientName: 'KrishiGuard',
      lastActiveAt: session.issuedAt ? new Date(session.issuedAt).toISOString() : null,
      isCurrent: true,
      status: 'active',
      location: null,
    },
    otherSessions: [],
  };
}

export function getSecurityActivity(): {
  available: boolean;
  items: SecurityActivity[];
} {
  return {
    available: false,
    items: [],
  };
}

export function getAccountRecoveryMethods(user?: AuthUser | null): AccountRecoveryMethod[] {
  const email = user?.email ? user.email.trim() : null;
  return [
    {
      id: 'recovery_email',
      label: email || '',
      status: email ? 'available' : 'not_configured',
    },
    {
      id: 'recovery_mobile',
      label: '',
      status: 'unavailable',
    },
    {
      id: 'recovery_codes',
      label: '',
      status: 'unavailable',
    },
  ];
}

export function getAccountSecurityOverview(
  session?: AuthSession | null
): AccountSecurityOverview {
  const user = session?.user;
  const emailVerification = getEmailVerificationStatus(user);
  const mobileVerification = getMobileVerificationStatus(user);
  const methods = getConnectedSignInMethods(user);
  const connectedCount = methods.filter((m) => m.status === 'connected').length;

  return {
    protectionStatus: !user
      ? 'unavailable'
      : emailVerification.status === 'verified'
        ? 'protected'
        : 'verification_required',
    emailVerification,
    mobileVerification,
    connectedMethodsCount: user ? connectedCount : null,
    twoStepStatus: 'unavailable',
    activeSessionsCount: null,
    hasLocalPassword: user?.email ? true : null,
  };
}

interface BackendOverviewPayload {
  email?: string | null;
  emailVerificationStatus?: 'verified' | 'not_verified';
  emailVerifiedAt?: string | null;
  mobileNumber?: string | null;
  mobileVerificationStatus?: 'unavailable';
  connectedSignInMethods?: SignInMethod[];
  twoStepVerificationStatus?: 'unavailable';
  activeSessionCount?: number;
  passwordChangedAt?: string | null;
  recentSecurityActivity?: Array<{
    id: string;
    eventType: string;
    deviceName?: string | null;
    status?: 'success' | 'warning' | 'info';
    createdAt?: string | null;
  }>;
  recoveryAvailability?: {
    email: boolean;
    emailVerified: boolean;
    mobile: boolean;
    recoveryCodes: boolean;
  };
}

export async function fetchAccountSecurityOverview(
  session: AuthSession
): Promise<AccountSecurityOverview | null> {
  const res = await apiRequest<BackendOverviewPayload>('/api/profile/account-security', {
    method: 'GET',
    token: session.token,
  });
  if (!res.ok || !res.data) return null;
  const d = res.data;
  const email = d.email || session.user.email || null;
  const emailStatus =
    d.emailVerificationStatus === 'verified'
      ? 'verified'
      : d.emailVerificationStatus === 'not_verified'
        ? 'not_verified'
        : 'unavailable';

  return {
    protectionStatus: emailStatus === 'verified' ? 'protected' : 'verification_required',
    emailVerification: { email, status: emailStatus },
    mobileVerification: {
      phone: d.mobileNumber || null,
      maskedPhone: maskPhoneNumber(d.mobileNumber),
      hasPhone: Boolean(d.mobileNumber),
      status: 'unavailable',
    },
    connectedMethodsCount: Array.isArray(d.connectedSignInMethods)
      ? d.connectedSignInMethods.filter((m) => m.status === 'connected').length
      : 1,
    twoStepStatus: 'unavailable',
    activeSessionsCount: typeof d.activeSessionCount === 'number' ? d.activeSessionCount : null,
    hasLocalPassword: true,
  };
}

export async function requestEmailVerificationOTP(session: AuthSession) {
  return apiRequest<{ ok: boolean; expiryMinutes?: number; resendCooldownSeconds?: number; code?: string }>(
    '/api/profile/account-security/email/request-otp',
    { method: 'POST', token: session.token, body: {} }
  );
}

export async function verifyEmailOTP(session: AuthSession, otp: string) {
  return apiRequest<{ ok: boolean; emailVerified?: boolean; emailVerifiedAt?: string; code?: string }>(
    '/api/profile/account-security/email/verify-otp',
    { method: 'POST', token: session.token, body: { otp } }
  );
}

export async function requestPasswordResetOTP(email: string) {
  const res = await apiRequest<{
    ok?: boolean;
    message?: string;
    code?: string;
    retryAfterSeconds?: number;
  }>('/api/auth/forgot-password', { method: 'POST', body: { email } });
  return {
    ok: res.ok,
    code: res.errorKind === 'offline' ? 'device_offline' : res.data?.code || res.errorKind,
    retryAfterSeconds: res.data?.retryAfterSeconds,
    message: res.message || res.data?.message,
  };
}

export async function requestAuthenticatedPasswordResetOTP(session: AuthSession) {
  const res = await apiRequest<{
    ok?: boolean;
    maskedEmail?: string;
    resendCooldownSeconds?: number;
    message?: string;
    code?: string;
    retryAfterSeconds?: number;
  }>('/api/auth/forgot-password/session', {
    method: 'POST',
    token: session.token,
    body: {},
  });
  return {
    ok: res.ok,
    maskedEmail: res.data?.maskedEmail,
    resendCooldownSeconds: res.data?.resendCooldownSeconds,
    code: res.errorKind === 'offline' ? 'device_offline' : res.data?.code || res.errorKind,
    retryAfterSeconds: res.data?.retryAfterSeconds,
    message: res.message || res.data?.message,
  };
}

export async function verifyPasswordResetOTP(email: string, otp: string) {
  const res = await apiRequest<{
    ok?: boolean;
    resetToken?: string;
    expiresInMinutes?: number;
    code?: string;
    message?: string;
  }>('/api/auth/verify-reset-otp', { method: 'POST', body: { email, otp } });
  return {
    ok: res.ok,
    resetToken: res.data?.resetToken,
    expiresInMinutes: res.data?.expiresInMinutes,
    code: res.errorKind === 'offline' ? 'device_offline' : res.data?.code || res.errorKind,
    message: res.message || res.data?.message,
  };
}

export async function resetPasswordWithToken(
  resetToken: string,
  newPassword: string,
  confirmPassword?: string
) {
  const res = await apiRequest<{ ok?: boolean; code?: string; message?: string }>(
    '/api/auth/reset-password',
    {
      method: 'POST',
      body: {
        resetToken,
        newPassword,
        ...(confirmPassword !== undefined ? { confirmPassword } : {}),
      },
    }
  );
  return {
    ok: res.ok,
    code: res.errorKind === 'offline' ? 'device_offline' : res.data?.code || res.errorKind,
    message: res.message || res.data?.message,
  };
}

export async function changePasswordApi(
  session: AuthSession,
  currentPassword: string,
  newPassword: string
) {
  return apiRequest<{ ok?: boolean; token?: string; passwordChangedAt?: string; code?: string }>(
    '/api/profile/account-security/change-password',
    {
      method: 'POST',
      token: session.token,
      body: { currentPassword, newPassword },
    }
  );
}

export async function fetchConnectedSignInMethods(session: AuthSession) {
  const res = await apiRequest<{ methods?: SignInMethod[] }>(
    '/api/profile/account-security/sign-in-methods',
    { method: 'GET', token: session.token }
  );
  return res.ok && Array.isArray(res.data?.methods) ? res.data.methods : null;
}

export async function fetchActiveSessionsApi(session: AuthSession) {
  const res = await apiRequest<{ sessions?: AccountSession[] }>(
    '/api/profile/account-security/sessions',
    { method: 'GET', token: session.token }
  );
  return res.ok && Array.isArray(res.data?.sessions) ? res.data.sessions : null;
}

export async function revokeSessionApi(session: AuthSession, sessionId: string) {
  return apiRequest<{ ok?: boolean; revokedSessionId?: string }>(
    `/api/profile/account-security/sessions/${encodeURIComponent(sessionId)}`,
    { method: 'DELETE', token: session.token }
  );
}

export async function revokeOtherSessionsApi(session: AuthSession) {
  return apiRequest<{ ok?: boolean; revokedCount?: number }>(
    '/api/profile/account-security/sessions/revoke-others',
    { method: 'POST', token: session.token, body: {} }
  );
}

function mapEventTypeToCategory(eventType: string): SecurityActivityCategory {
  switch (eventType) {
    case 'LOGIN_SUCCESS':
      return 'sign_in_success';
    case 'LOGIN_FAILED':
      return 'sign_in_failed';
    case 'PASSWORD_CHANGED':
    case 'PASSWORD_RESET_COMPLETED':
      return 'password_changed';
    case 'EMAIL_VERIFIED':
      return 'email_verified';
    case 'SESSION_REVOKED':
    case 'ALL_OTHER_SESSIONS_REVOKED':
      return 'session_revoked';
    default:
      return 'sign_in_success';
  }
}

export async function fetchSecurityActivityApi(
  session: AuthSession,
  params: { page?: number; limit?: number; category?: string } = {}
): Promise<{ items: SecurityActivity[]; hasMore: boolean } | null> {
  const qs = new URLSearchParams();
  if (params.page) qs.set('page', String(params.page));
  if (params.limit) qs.set('limit', String(params.limit));
  if (params.category && params.category !== 'all') qs.set('category', params.category);

  const res = await apiRequest<{
    items?: Array<{
      id: string;
      eventType: string;
      deviceName?: string | null;
      status?: 'success' | 'warning' | 'info';
      createdAt?: string | null;
    }>;
    pagination?: { hasMore?: boolean };
  }>(`/api/profile/account-security/activity?${qs.toString()}`, {
    method: 'GET',
    token: session.token,
  });

  if (!res.ok || !Array.isArray(res.data?.items)) return null;
  return {
    items: res.data.items.map((item) => ({
      id: item.id,
      category: mapEventTypeToCategory(item.eventType),
      timestamp: item.createdAt || new Date().toISOString(),
      deviceLabel: item.deviceName || null,
      status: item.status || 'info',
    })),
    hasMore: Boolean(res.data.pagination?.hasMore),
  };
}
