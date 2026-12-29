import { apiRequest } from './api/client';
import type {
  AuthErrorCode,
  AuthSession,
  AuthUser,
  FarmPlotSummary,
} from '../types';
import type { OnboardingStepNumber } from '../types/onboarding';

export type OnboardingGateDestination =
  | '/home'
  | '/onboarding/personal-details'
  | '/onboarding/farming-experience'
  | '/onboarding/farm-location'
  | '/onboarding/land-details'
  | '/onboarding/farming-preferences'
  | '/onboarding/water-resources'
  | '/onboarding/crop-preferences'
  | '/onboarding/livestock-details';

export type OnboardingGateState = 'complete' | 'partial' | 'incomplete';

export interface OnboardingResolution {
  state: OnboardingGateState;
  destination: OnboardingGateDestination;
  resumeStep: OnboardingStepNumber;
  serverUser: AuthUser;
  hasExistingWebsiteFarm: boolean;
}

export interface GateFetchResult {
  ok: boolean;
  resolution?: OnboardingResolution;
  errorCode?: AuthErrorCode;
}

function hasValidLocation(user: AuthUser): boolean {
  const coords = user.location?.coordinates;
  if (!Array.isArray(coords) || coords.length !== 2) return false;
  const [lng, lat] = coords;
  return Number.isFinite(lng) && Number.isFinite(lat) && (lng !== 0 || lat !== 0);
}

function hasCompleteWebsiteFarm(farms: readonly FarmPlotSummary[]): boolean {
  return farms.some(
    (farm) =>
      farm.cultivationStatus !== 'archived' &&
      typeof farm.area === 'number' &&
      farm.area > 0 &&
      Boolean(farm.district?.trim())
  );
}

function hasAnyWebsiteFarm(farms: readonly FarmPlotSummary[]): boolean {
  return farms.some((farm) => farm.cultivationStatus !== 'archived');
}

/**
 * Pure deterministic resolver using server-side user profile and FarmPlot records.
 * Never relies on AsyncStorage flags, first launch, creation date, or auth provider.
 * Optional livestock details never block completion.
 */
export function evaluateOnboardingStatus(
  user: AuthUser,
  farms: readonly FarmPlotSummary[] = []
): OnboardingResolution {
  const hasCompleteFarm = hasCompleteWebsiteFarm(farms);
  const hasAnyFarm = hasAnyWebsiteFarm(farms);
  const hasLocation = hasValidLocation(user);
  const hasFarmSize = typeof user.farm_size === 'number' && user.farm_size > 0;
  const serverCompleted = user.onboarding?.completed === true;
  const serverCompletedSteps = Array.isArray(user.onboarding?.completedSteps)
    ? user.onboarding.completedSteps
    : [];

  // Case 3 & 4 — Profile already complete (mobile OR existing website user)
  if (serverCompleted || hasCompleteFarm || (hasFarmSize && hasLocation)) {
    return {
      state: 'complete',
      destination: '/home',
      resumeStep: 8,
      serverUser: user,
      hasExistingWebsiteFarm: hasAnyFarm,
    };
  }

  // Case 2 — Partially configured profile: resume earliest incomplete required stage
  const hasBasicPersonal = Boolean(user.name?.trim() && user.email?.trim());
  const step1Confirmed = serverCompletedSteps.includes(1);
  const hasPartialFarmData = hasAnyFarm || hasFarmSize || hasLocation;

  if (hasBasicPersonal && (step1Confirmed || hasPartialFarmData)) {
    const earliestStep = (
      typeof user.onboarding?.currentStep === 'number' &&
      user.onboarding.currentStep >= 2 &&
      user.onboarding.currentStep <= 8
        ? user.onboarding.currentStep
        : 2
    ) as OnboardingStepNumber;

    const destination: OnboardingGateDestination =
      earliestStep === 3
        ? '/onboarding/farm-location'
        : earliestStep === 4
        ? '/onboarding/land-details'
        : earliestStep === 5
        ? '/onboarding/farming-preferences'
        : earliestStep === 6
        ? '/onboarding/water-resources'
        : earliestStep === 7
        ? '/onboarding/crop-preferences'
        : earliestStep === 8
        ? '/onboarding/livestock-details'
        : '/onboarding/farming-experience';

    return {
      state: 'partial',
      destination,
      resumeStep: earliestStep,
      serverUser: user,
      hasExistingWebsiteFarm: hasAnyFarm,
    };
  }

  // Case 1 — Profile not yet configured
  return {
    state: 'incomplete',
    destination: '/onboarding/personal-details',
    resumeStep: 1,
    serverUser: user,
    hasExistingWebsiteFarm: false,
  };
}

/**
 * Fetches authoritative server state from existing Express endpoints:
 * - GET /api/auth/user/:id (Bearer JWT)
 * - GET /api/farms (Bearer JWT)
 *
 * On network failure or timeout, returns `{ ok: false, errorCode }` so callers
 * NEVER misclassify an existing completed profile as incomplete.
 */
export async function resolveServerOnboardingDestination(
  session: AuthSession
): Promise<GateFetchResult> {
  const [userRes, farmsRes] = await Promise.all([
    apiRequest<{ user?: AuthUser & { _id?: string } }>(
      `/api/auth/user/${encodeURIComponent(session.user.id)}`,
      { method: 'GET', token: session.token }
    ),
    apiRequest<{ success?: boolean; farms?: FarmPlotSummary[] }>(
      '/api/farms',
      { method: 'GET', token: session.token }
    ),
  ]);

  if (!userRes.ok) {
    if (userRes.status === 401) {
      return { ok: false, errorCode: 'session_expired' };
    }
    if (userRes.errorKind === 'timeout') {
      return { ok: false, errorCode: 'timeout' };
    }
    if (userRes.errorKind === 'network') {
      return { ok: false, errorCode: 'network_error' };
    }
    return { ok: false, errorCode: 'server_error' };
  }

  const rawUser = userRes.data?.user;
  const userId = rawUser?.id || rawUser?._id;
  if (!rawUser || !userId || !rawUser.email) {
    return { ok: false, errorCode: 'server_error' };
  }

  // If /api/farms specifically fails with network/5xx while user profile doesn't prove completion,
  // don't falsely assume the website user has zero farms.
  const preliminary = evaluateOnboardingStatus({ ...rawUser, id: userId }, []);
  if (!farmsRes.ok && preliminary.state !== 'complete') {
    if (farmsRes.errorKind === 'timeout') {
      return { ok: false, errorCode: 'timeout' };
    }
    if (farmsRes.errorKind === 'network') {
      return { ok: false, errorCode: 'network_error' };
    }
    if (farmsRes.status >= 500) {
      return { ok: false, errorCode: 'server_error' };
    }
  }

  const farms = farmsRes.ok && Array.isArray(farmsRes.data?.farms)
    ? farmsRes.data.farms
    : [];

  const normalizedUser: AuthUser = {
    id: userId,
    name: rawUser.name || session.user.name,
    email: rawUser.email,
    phone: rawUser.phone,
    profile_img: rawUser.profile_img,
    preferred_language: rawUser.preferred_language,
    location: rawUser.location,
    farm_size: rawUser.farm_size,
    soilType: rawUser.soilType,
    primaryCrop: rawUser.primaryCrop,
    farmingExperience: rawUser.farmingExperience,
    onboarding: rawUser.onboarding,
  };

  return {
    ok: true,
    resolution: evaluateOnboardingStatus(normalizedUser, farms),
  };
}
