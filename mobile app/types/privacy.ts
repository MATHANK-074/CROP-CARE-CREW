export type PrivacyDocSection = {
  id: string;
  headingEn: string;
  headingTa: string;
  bodyEn: string;
  bodyTa: string;
  highlightsEn?: string[];
  highlightsTa?: string[];
};

export type AppPermissionKey = 'location' | 'notifications' | 'camera' | 'mediaLibrary';

export type AppPermissionStatus =
  | 'granted'
  | 'denied'
  | 'undetermined'
  | 'not_supported'
  | 'unavailable';

export interface AppPermissionItem {
  key: AppPermissionKey;
  titleEn: string;
  titleTa: string;
  purposeEn: string;
  purposeTa: string;
  status: AppPermissionStatus;
  canRequest: boolean;
}

export type ExportScopeKey =
  | 'profile'
  | 'farms'
  | 'cropPlans'
  | 'livestock'
  | 'marketNotes'
  | 'activityLogs';

export type ExportFormat = 'json' | 'csv' | 'pdf';

export interface DataExportPreferences {
  selectedScopes: Record<ExportScopeKey, boolean>;
  format: ExportFormat;
}

export interface PrivacyPreferencesState {
  essentialSyncTelemetry: boolean;
  optionalCrashReports: boolean;
  personalizedGuidance: boolean;
  marketLocationRelevance: boolean;
  localCacheEncryptionNoticeAck: boolean;
}

export type DeleteReasonKey =
  | 'not_useful'
  | 'privacy_concern'
  | 'switching_account'
  | 'too_complex'
  | 'other';
