export type SupportedLanguage = 'en' | 'ta';

export interface AuthUserLocation {
  type: 'Point';
  coordinates: [number, number];
}

export interface ServerOnboardingState {
  completed?: boolean;
  currentStep?: number;
  completedSteps?: number[];
}

export interface FarmPlotSummary {
  farmId?: string;
  name?: string;
  district?: string;
  area?: number;
  soilType?: string;
  irrigationSource?: string;
  cultivationStatus?: string;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  phone?: string;
  profile_img?: string;
  preferred_language?: SupportedLanguage;
  location?: AuthUserLocation;
  farm_size?: number;
  soilType?: string;
  primaryCrop?: string;
  farmingExperience?: string;
  defaultFarmId?: string | null;
  createdAt?: string;
  onboarding?: ServerOnboardingState;
}

export interface AuthSession {
  token: string;
  refreshToken?: string;
  user: AuthUser;
  issuedAt: number;
  /** Unix timestamp in milliseconds, decoded from JWT `exp` when available. */
  expiresAt?: number;
}

export type AuthStatus =
  | 'initializing'
  | 'unauthenticated'
  | 'authenticating'
  | 'authenticated'
  | 'session_expired'
  | 'network_unavailable'
  | 'error';

export type AuthErrorCode =
  | 'missing_fields'
  | 'invalid_email'
  | 'invalid_credentials'
  | 'password_too_short'
  | 'password_mismatch'
  | 'invalid_phone'
  | 'user_exists'
  | 'user_not_found'
  | 'device_offline'
  | 'backend_unreachable'
  | 'invalid_api_config'
  | 'invalid_server_response'
  | 'network_error'
  | 'timeout'
  | 'server_error'
  | 'session_expired'
  | 'oauth_not_configured'
  | 'oauth_cancelled'
  | 'oauth_needs_registration'
  | 'password_recovery_unavailable'
  | 'unknown';

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface RegisterPayload {
  name: string;
  email: string;
  phone: string;
  password: string;
  confirmPassword: string;
}

export interface OAuthSuggestedProfile {
  name: string;
  email: string;
  profile_img?: string;
}

export interface OAuthRegisterPayload {
  name: string;
  email: string;
  phone: string;
  profile_img?: string;
  location?: AuthUserLocation;
}

export interface AuthResult<T = AuthSession> {
  ok: boolean;
  data?: T;
  errorCode?: AuthErrorCode;
  suggestedOAuthProfile?: OAuthSuggestedProfile;
}
