export {
  LANGUAGE_STORAGE_KEY,
  loadSavedLanguage,
  saveLanguage,
  type StorageResult,
} from './languageStorage';

export {
  clearSecureSession,
  defaultOfflineUnlockPolicy,
  isSessionExpired,
  loadSecureSession,
  saveSecureSession,
  type OfflineUnlockPolicy,
} from './authSessionStorage';

export {
  checkBackendHealth,
  completeOAuthRegistration,
  exchangeGoogleIdToken,
  initiateGoogleSignIn,
  loginWithEmailPassword,
  registerWithEmailPassword,
  validateLoginInput,
  validateRegisterInput,
  verifySessionWithServer,
} from './authService';

export { apiRequest, type ApiErrorKind, type ApiRequestOptions, type ApiResponse } from './api/client';

export {
  clearOnboardingDraft,
  loadOnboardingDraft,
  saveOnboardingDraft,
} from './onboardingStorage';

export {
  updateUserPersonalDetails,
  type PersonalDetailsUpdatePayload,
} from './profileService';

export {
  evaluateOnboardingStatus,
  resolveServerOnboardingDestination,
  type GateFetchResult,
  type OnboardingGateDestination,
  type OnboardingGateState,
  type OnboardingResolution,
} from './onboardingGateService';
