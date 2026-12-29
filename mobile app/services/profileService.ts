import { apiRequest } from './api/client';
import type { AuthErrorCode, AuthResult, AuthSession, AuthUser } from '../types';
import { isValidFarmingExperienceId, type FarmingExperienceId } from '../types/onboarding';

export interface PersonalDetailsUpdatePayload {
  name: string;
}

function mapErrorCode(status: number, errorKind?: string): AuthErrorCode {
  if (errorKind === 'timeout') return 'timeout';
  if (errorKind === 'network') return 'network_error';
  if (status === 401) return 'session_expired';
  if (status >= 500) return 'server_error';
  return 'unknown';
}

/**
 * Updates permitted farmer profile fields through the existing Express backend:
 * PUT /api/auth/user/:id (Bearer JWT required).
 *
 * NOTE: The existing User schema in server/models/User.js does not yet persist
 * `preferredName` or `onboarding` step progress. Those remain safely stored in
 * user-scoped local drafts until the minimal backend schema extension is approved.
 */
export async function updateUserPersonalDetails(
  session: AuthSession,
  payload: PersonalDetailsUpdatePayload
): Promise<AuthResult<AuthUser>> {
  const trimmedName = payload.name.trim();
  if (!trimmedName) {
    return { ok: false, errorCode: 'missing_fields' };
  }

  const res = await apiRequest<{ user?: AuthUser & { _id?: string } }>(
    `/api/auth/user/${encodeURIComponent(session.user.id)}`,
    {
      method: 'PUT',
      token: session.token,
      body: { name: trimmedName },
    }
  );

  if (!res.ok) {
    return { ok: false, errorCode: mapErrorCode(res.status, res.errorKind) };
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
      name: rawUser.name || trimmedName,
      email: rawUser.email,
      phone: rawUser.phone,
      profile_img: rawUser.profile_img,
      preferred_language: rawUser.preferred_language,
      location: rawUser.location,
    },
  };
}

/**
 * Saves farmer-level farming experience through the existing Express backend:
 * PUT /api/auth/user/:id (Bearer JWT required), reusing User.farmingExperience.
 * Stores stable identifiers rather than translated display labels.
 */
export async function updateUserFarmingExperience(
  session: AuthSession,
  farmingExperience: FarmingExperienceId
): Promise<AuthResult<AuthUser>> {
  if (!isValidFarmingExperienceId(farmingExperience)) {
    return { ok: false, errorCode: 'unknown' };
  }

  const res = await apiRequest<{ user?: AuthUser & { _id?: string } }>(
    `/api/auth/user/${encodeURIComponent(session.user.id)}`,
    {
      method: 'PUT',
      token: session.token,
      body: { farmingExperience },
    }
  );

  if (!res.ok) {
    return { ok: false, errorCode: mapErrorCode(res.status, res.errorKind) };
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
    },
  };
}

export interface OnboardingProgressPayload {
  completed?: boolean;
  currentStep: number;
  completedSteps: number[];
  skippedSteps: number[];
  activeFarmId?: string | null;
}

/**
 * Persists onboarding step progress and activeFarmId on the User document
 * so multi-device and reinstall resume works reliably.
 */
export async function updateUserOnboardingProgress(
  session: AuthSession,
  onboarding: OnboardingProgressPayload
): Promise<AuthResult<void>> {
  const res = await apiRequest<{ user?: AuthUser }>(
    `/api/auth/user/${encodeURIComponent(session.user.id)}`,
    {
      method: 'PUT',
      token: session.token,
      body: { onboarding },
    }
  );

  if (!res.ok) {
    return { ok: false, errorCode: mapErrorCode(res.status, res.errorKind) };
  }
  return { ok: true };
}
