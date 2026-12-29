export type VerificationStatus =
  | 'verified'
  | 'not_verified'
  | 'pending'
  | 'unavailable';

export type SecurityProtectionStatus =
  | 'protected'
  | 'verification_required'
  | 'unavailable';

export interface EmailVerificationState {
  email: string | null;
  status: VerificationStatus;
}

export interface MobileVerificationState {
  phone: string | null;
  maskedPhone: string | null;
  hasPhone: boolean;
  status: VerificationStatus;
}

export type SignInMethodStatus =
  | 'connected'
  | 'not_connected'
  | 'not_supported'
  | 'unavailable';

export interface SignInMethod {
  id: 'email_password' | 'google' | 'mobile_otp';
  status: SignInMethodStatus;
  identifier: string | null;
  canConnect: boolean;
  canDisconnect: boolean;
}

export interface TwoStepVerificationStatus {
  status: 'enabled' | 'disabled' | 'unavailable';
  supportedMethods: Array<{
    id: 'authenticator' | 'email_otp' | 'sms_otp';
    available: boolean;
  }>;
}

export interface AccountSession {
  id: string;
  deviceName: string;
  platform: string;
  clientName: string;
  lastActiveAt: string | null;
  isCurrent: boolean;
  status: 'active' | 'unavailable';
  location: string | null;
}

export type SecurityActivityCategory =
  | 'sign_in_success'
  | 'sign_in_failed'
  | 'password_changed'
  | 'email_verified'
  | 'mobile_verified'
  | 'method_connected'
  | 'method_disconnected'
  | 'two_step_enabled'
  | 'two_step_disabled'
  | 'session_revoked';

export interface SecurityActivity {
  id: string;
  category: SecurityActivityCategory;
  timestamp: string;
  deviceLabel: string | null;
  status: 'success' | 'warning' | 'info';
}

export interface AccountRecoveryMethod {
  id: 'recovery_email' | 'recovery_mobile' | 'recovery_codes';
  label: string;
  status: 'available' | 'not_configured' | 'unavailable';
}

export interface SecurityActionState {
  loading: boolean;
  error: string | null;
  pendingBackendIntegration: boolean;
}

export interface AccountSecurityOverview {
  protectionStatus: SecurityProtectionStatus;
  emailVerification: EmailVerificationState;
  mobileVerification: MobileVerificationState;
  connectedMethodsCount: number | null;
  twoStepStatus: TwoStepVerificationStatus['status'];
  activeSessionsCount: number | null;
  hasLocalPassword: boolean | null;
}
