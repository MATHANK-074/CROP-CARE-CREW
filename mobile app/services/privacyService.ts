import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';
import { Linking, Platform } from 'react-native';
import type {
  AppPermissionItem,
  AppPermissionKey,
  AppPermissionStatus,
  DataExportPreferences,
  PrivacyDocSection,
  PrivacyPreferencesState,
} from '../types/privacy';

const PRIVACY_PREFS_KEY = 'krishiguard.privacy_preferences.v1';
const DATA_EXPORT_PREFS_KEY = 'krishiguard.data_export_prefs.v1';

export const DEFAULT_PRIVACY_PREFS: PrivacyPreferencesState = {
  essentialSyncTelemetry: true,
  optionalCrashReports: false,
  personalizedGuidance: true,
  marketLocationRelevance: true,
  localCacheEncryptionNoticeAck: true,
};

export const DEFAULT_EXPORT_PREFS: DataExportPreferences = {
  selectedScopes: {
    profile: true,
    farms: true,
    cropPlans: true,
    livestock: true,
    marketNotes: false,
    activityLogs: false,
  },
  format: 'json',
};

export const PRIVACY_POLICY_SECTIONS: PrivacyDocSection[] = [
  {
    id: 'draft-notice',
    headingEn: 'Prototype Draft Notice',
    headingTa: 'முன்மாதிரி வரைவு அறிவிப்பு',
    bodyEn:
      'This Privacy Policy is a prototype draft prepared for KrishiGuard frontend review. Final legal text, retention periods, and jurisdictional disclosures are pending project owner and legal review.',
    bodyTa:
      'இந்த தனியுரிமைக் கொள்கை KrishiGuard முன்மாதிரி ஆய்விற்காகத் தயாரிக்கப்பட்ட வரைவாகும். இறுதி சட்ட விதிகள் மற்றும் தரவு சேமிப்பு கால அளவு திட்ட உரிமையாளரின் ஒப்புதலுக்கு உட்பட்டது.',
  },
  {
    id: 'data-collected',
    headingEn: '1. Information You Provide',
    headingTa: '1. நீங்கள் வழங்கும் தகவல்கள்',
    bodyEn:
      'KrishiGuard stores the information you enter to deliver crop planning, livestock care, and market price matching: account details (name, email, optional phone), farm profiles (district, land area, crop selections), cattle and milk logs, and feed inventory records.',
    bodyTa:
      'பயிர் திட்டமிடல், கால்நடை பராமரிப்பு மற்றும் சந்தை விலை தகவல்களை வழங்க உங்கள் கணக்கு விவரங்கள், பண்ணை விவரங்கள், மாடு மற்றும் பால் பதிவுகள் சேமிக்கப்படுகின்றன.',
    highlightsEn: [
      'Account identity and authentication preferences',
      'Farm location metadata and crop/livestock activity logs',
      'Optional feedback drafts saved locally on your device',
    ],
    highlightsTa: [
      'கணக்கு அடையாளம் மற்றும் பாதுகாப்பு விருப்பங்கள்',
      'பண்ணை இருப்பிடம் மற்றும் பயிர்/கால்நடை பதிவுகள்',
      'சாதனத்தில் உள்ளூரில் சேமிக்கப்படும் கருத்து வரைவுகள்',
    ],
  },
  {
    id: 'offline-storage',
    headingEn: '2. Local Offline Storage & Synchronization',
    headingTa: '2. ஆஃப்லைன் சேமிப்பு மற்றும் ஒத்திசைவு',
    bodyEn:
      'To work reliably in low-connectivity rural areas, KrishiGuard caches farms, tasks, and published market rates locally on your device (SQLite on mobile, local storage on web) and synchronizes pending updates when internet access is available.',
    bodyTa:
      'இணைய வசதி குறைவான பகுதிகளிலும் செயல்பட உங்கள் பண்ணை, பணிகள் மற்றும் சந்தை தரவுகள் சாதனத்தில் சேமிக்கப்பட்டு இணையம் கிடைக்கும்போது ஒத்திசைக்கப்படுகின்றன.',
  },
  {
    id: 'permissions-use',
    headingEn: '3. Device Permissions',
    headingTa: '3. சாதன அனுமதிகள்',
    bodyEn:
      'Permissions are requested only when you use a feature that needs them: foreground location for farm boundary marking, camera/photo library for profile or crop photos, and notifications for care reminders.',
    bodyTa:
      'பண்ணை இருப்பிடம் குறிக்க இருப்பிட அனுமதியும், புகைப்படம் எடுக்க கேமரா அனுமதியும், நினைவூட்டல்களுக்கு அறிவிப்பு அனுமதியும் தேவைப்படும்போது மட்டுமே கேட்கப்படும்.',
  },
  {
    id: 'no-selling',
    headingEn: '4. Data Sharing Boundaries',
    headingTa: '4. தரவுப் பகிர்வு வரம்புகள்',
    bodyEn:
      'KrishiGuard does not sell farmer personal or farm operational data to third parties. Market rates are fetched from public AGMARKNET resources via the KrishiGuard backend without sending individual farmer identities.',
    bodyTa:
      'விவசாயிகளின் தனிப்பட்ட அல்லது பண்ணை தரவுகள் மூன்றாம் தரப்பினருக்கு விற்கப்படாது. AGMARKNET சந்தை விலைகள் தனிப்பட்ட அடையாளமின்றி பெறப்படுகின்றன.',
  },
];

export const TERMS_CONDITIONS_SECTIONS: PrivacyDocSection[] = [
  {
    id: 'terms-draft',
    headingEn: 'Prototype Draft Notice',
    headingTa: 'முன்மாதிரி வரைவு அறிவிப்பு',
    bodyEn:
      'These Terms & Conditions are a prototype draft for UI preview and are pending formal legal review before public production release.',
    bodyTa:
      'இந்த விதிமுறைகள் மற்றும் நிபந்தனைகள் UI முன்னோட்டத்திற்கான வரைவாகும்; பொது வெளியீட்டிற்கு முன் சட்ட ஆய்வுக்கு உட்படுத்தப்படும்.',
  },
  {
    id: 'advisory-scope',
    headingEn: '1. Agricultural Guidance Disclaimer',
    headingTa: '1. வேளாண் ஆலோசனை பொறுப்புத் துறப்பு',
    bodyEn:
      'KrishiGuard provides deterministic crop task schedules, cattle care reminders, and public mandi reference rates as decision-support aids. KrishiGuard does not issue automatic chemical pesticide or veterinary prescriptions.',
    bodyTa:
      'KrishiGuard வழங்கும் பயிர் அட்டவணைகள், கால்நடை பராமரிப்பு மற்றும் சந்தை விலைகள் வழிகாட்டுதலாக மட்டுமே செயல்படும். தானியங்கி ரசாயன மருந்து பரிந்துரைகள் வழங்கப்படாது.',
  },
  {
    id: 'market-rates',
    headingEn: '2. Market Price Reference Rates',
    headingTa: '2. சந்தை விலை குறிப்பு விவரம்',
    bodyEn:
      'Displayed mandi prices reflect published AGMARKNET observations and verified unit conversions (₹/kg from ₹/quintal). Actual mandi auction prices may vary by grade, moisture, and local demand.',
    bodyTa:
      'காட்டப்படும் சந்தை விலைகள் AGMARKNET பதிவுகளை அடிப்படையாகக் கொண்டவை. நேரடி சந்தை விலை தரம் மற்றும் தேவைக்கு ஏற்ப மாறுபடலாம்.',
  },
  {
    id: 'account-responsibility',
    headingEn: '3. Farmer Account Responsibilities',
    headingTa: '3. கணக்குப் பொறுப்புகள்',
    bodyEn:
      'Keep your password and email OTP codes confidential. Sync pending offline changes before switching devices or requesting account changes.',
    bodyTa:
      'உங்கள் கடவுச்சொல் மற்றும் OTP குறியீடுகளைப் பாதுகாப்பாக வைத்திருங்கள். சாதனம் மாற்றும் முன் நிலுவையில் உள்ள தரவுகளை ஒத்திசைக்கவும்.',
  },
];

export async function loadPrivacyPreferences(): Promise<PrivacyPreferencesState> {
  try {
    const raw = await AsyncStorage.getItem(PRIVACY_PREFS_KEY);
    if (!raw) return DEFAULT_PRIVACY_PREFS;
    return { ...DEFAULT_PRIVACY_PREFS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_PRIVACY_PREFS;
  }
}

export async function savePrivacyPreferences(
  prefs: PrivacyPreferencesState
): Promise<PrivacyPreferencesState> {
  try {
    await AsyncStorage.setItem(PRIVACY_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Keep in-memory state if storage is unavailable
  }
  return prefs;
}

export async function loadDataExportPreferences(): Promise<DataExportPreferences> {
  try {
    const raw = await AsyncStorage.getItem(DATA_EXPORT_PREFS_KEY);
    if (!raw) return DEFAULT_EXPORT_PREFS;
    const parsed = JSON.parse(raw);
    return {
      selectedScopes: { ...DEFAULT_EXPORT_PREFS.selectedScopes, ...(parsed.selectedScopes ?? {}) },
      format: parsed.format === 'csv' || parsed.format === 'pdf' ? parsed.format : 'json',
    };
  } catch {
    return DEFAULT_EXPORT_PREFS;
  }
}

export async function saveDataExportPreferences(
  prefs: DataExportPreferences
): Promise<DataExportPreferences> {
  try {
    await AsyncStorage.setItem(DATA_EXPORT_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage failures
  }
  return prefs;
}

function mapExpoStatus(status?: string | null): AppPermissionStatus {
  if (status === 'granted') return 'granted';
  if (status === 'denied') return 'denied';
  if (status === 'undetermined') return 'undetermined';
  return 'unavailable';
}

export async function checkAllAppPermissions(): Promise<AppPermissionItem[]> {
  const isWeb = Platform.OS === 'web';

  let locationStatus: AppPermissionStatus = 'unavailable';
  try {
    const res = await Location.getForegroundPermissionsAsync();
    locationStatus = mapExpoStatus(res?.status);
  } catch {
    locationStatus = isWeb ? 'unavailable' : 'unavailable';
  }

  let notificationStatus: AppPermissionStatus = isWeb ? 'not_supported' : 'unavailable';
  if (!isWeb) {
    try {
      const res = await Notifications.getPermissionsAsync();
      notificationStatus = mapExpoStatus(res?.status);
    } catch {
      notificationStatus = 'unavailable';
    }
  }

  let cameraStatus: AppPermissionStatus = isWeb ? 'not_supported' : 'unavailable';
  if (!isWeb) {
    try {
      const res = await ImagePicker.getCameraPermissionsAsync();
      cameraStatus = mapExpoStatus(res?.status);
    } catch {
      cameraStatus = 'unavailable';
    }
  }

  let mediaStatus: AppPermissionStatus = isWeb ? 'not_supported' : 'unavailable';
  if (!isWeb) {
    try {
      const res = await ImagePicker.getMediaLibraryPermissionsAsync();
      mediaStatus = mapExpoStatus(res?.status);
    } catch {
      mediaStatus = 'unavailable';
    }
  }

  return [
    {
      key: 'location',
      titleEn: 'Location (Foreground)',
      titleTa: 'இருப்பிடம் (பயன்படுத்தும்போது)',
      purposeEn: 'Used only when you mark farm coordinates or check local weather.',
      purposeTa: 'பண்ணை இருப்பிடம் குறிக்க மற்றும் உள்ளூர் வானிலை பார்க்கப் பயன்படுகிறது.',
      status: locationStatus,
      canRequest: true,
    },
    {
      key: 'notifications',
      titleEn: 'Notifications',
      titleTa: 'அறிவிப்புகள்',
      purposeEn: 'Delivers crop care, cattle care, and low feed stock reminders.',
      purposeTa: 'பயிர், கால்நடை மற்றும் தீவன இருப்பு நினைவூட்டல்களை வழங்குகிறது.',
      status: notificationStatus,
      canRequest: !isWeb,
    },
    {
      key: 'camera',
      titleEn: 'Camera',
      titleTa: 'கேமரா',
      purposeEn: 'Captures profile photos or issue screenshots when you choose to take a photo.',
      purposeTa: 'சுயவிவரப் படம் அல்லது சிக்கல் படம் எடுக்க மட்டுமே பயன்படுகிறது.',
      status: cameraStatus,
      canRequest: !isWeb,
    },
    {
      key: 'mediaLibrary',
      titleEn: 'Photos & Media Library',
      titleTa: 'புகைப்படங்கள் & மீடியா',
      purposeEn: 'Lets you pick an existing image from your gallery for profile or feedback.',
      purposeTa: 'படத் தொகுப்பிலிருந்து படம் தேர்ந்தெடுக்கப் பயன்படுகிறது.',
      status: mediaStatus,
      canRequest: !isWeb,
    },
  ];
}

export async function requestSinglePermission(key: AppPermissionKey): Promise<AppPermissionStatus> {
  try {
    if (key === 'location') {
      const res = await Location.requestForegroundPermissionsAsync();
      return mapExpoStatus(res?.status);
    }
    if (Platform.OS === 'web') {
      return 'not_supported';
    }
    if (key === 'notifications') {
      const res = await Notifications.requestPermissionsAsync();
      return mapExpoStatus(res?.status);
    }
    if (key === 'camera') {
      const res = await ImagePicker.requestCameraPermissionsAsync();
      return mapExpoStatus(res?.status);
    }
    if (key === 'mediaLibrary') {
      const res = await ImagePicker.requestMediaLibraryPermissionsAsync();
      return mapExpoStatus(res?.status);
    }
  } catch {
    return 'unavailable';
  }
  return 'unavailable';
}

export async function openDeviceAppSettings(): Promise<boolean> {
  try {
    if (Platform.OS === 'web') return false;
    await Linking.openSettings();
    return true;
  } catch {
    return false;
  }
}
