import Constants from 'expo-constants';
import { Platform } from 'react-native';
import type {
  AppFeatureOverviewItem,
  ContactSupportChannel,
  OpenSourceLicenseItem,
  ReleaseHighlightItem,
} from '../types/about';

export function getAboutAppMetadata() {
  const version = Constants.expoConfig?.version ?? '1.0.0';
  const name = Constants.expoConfig?.name ?? 'KrishiGuard';
  const slug = Constants.expoConfig?.slug ?? 'krishiguard-mobile';
  const sdkVersion = Constants.expoConfig?.sdkVersion ?? 'Expo SDK 54';

  return {
    name,
    version,
    slug,
    sdkVersion,
    platform: Platform.OS,
  };
}

export const APP_FEATURE_OVERVIEW: AppFeatureOverviewItem[] = [
  {
    id: 'feat-crop',
    titleEn: 'Deterministic Crop Care',
    titleTa: 'திட்டமிட்ட பயிர் பராமரிப்பு',
    descriptionEn:
      'Stage-based farming tasks for Turmeric, Tomato, Potato, Carrot, Garlic, and Onion with bilingual guidance.',
    descriptionTa:
      'மஞ்சள், தக்காளி, உருளைக்கிழங்கு, கேரட், பூண்டு மற்றும் வெங்காயத்திற்கான இருமொழி பயிர் பராமரிப்பு பணிகள்.',
    statusEn: 'Active',
    statusTa: 'செயலில்',
    iconName: 'leaf',
  },
  {
    id: 'feat-livestock',
    titleEn: 'Dairy Cattle & Feed Management',
    titleTa: 'பால் மாடு & தீவன மேலாண்மை',
    descriptionEn:
      '5-step cow registration, automatic daily care activities, milk yield tracking, feed inventory, and dairy finance.',
    descriptionTa:
      'மாடு பதிவு, தினசரி பராமரிப்பு, பால் உற்பத்தி, தீவன இருப்பு மற்றும் வரவு செலவு கணக்கு.',
    statusEn: 'Active',
    statusTa: 'செயலில்',
    iconName: 'cow',
  },
  {
    id: 'feat-market',
    titleEn: 'Market Intelligence (AGMARKNET)',
    titleTa: 'சந்தை விலை தகவல் (AGMARKNET)',
    descriptionEn:
      'District mandi rates with verified ₹/kg conversion, market comparison, and Selling Assistant.',
    descriptionTa:
      'மாவட்ட சந்தை விலைகள், சரிபார்க்கப்பட்ட ₹/kg மாற்றம், சந்தை ஒப்பீடு மற்றும் விற்பனை உதவியாளர்.',
    statusEn: 'Active',
    statusTa: 'செயலில்',
    iconName: 'chart',
  },
  {
    id: 'feat-offline',
    titleEn: 'Offline-First Synchronization',
    titleTa: 'ஆஃப்லைன் & ஒத்திசைவு',
    descriptionEn:
      'SQLite and local cache support so farm tasks, milk logs, and market prices stay available without internet.',
    descriptionTa:
      'இணையம் இல்லாதபோதும் பண்ணைப் பணிகள், பால் பதிவுகள் மற்றும் சந்தை விலைகளைப் பயன்படுத்தலாம்.',
    statusEn: 'Active',
    statusTa: 'செயலில்',
    iconName: 'cloud',
  },
  {
    id: 'feat-notifications',
    titleEn: 'Centralized Alerts & Preferences',
    titleTa: 'மையப்படுத்தப்பட்ட எச்சரிக்கைகள்',
    descriptionEn:
      'Notification Center, quiet hours, farm defaults, and unit preferences synced with your profile.',
    descriptionTa:
      'அறிவிப்பு மையம், அமைதி நேரம், பண்ணை மற்றும் அலகு விருப்பங்கள்.',
    statusEn: 'Active',
    statusTa: 'செயலில்',
    iconName: 'bell',
  },
  {
    id: 'feat-security',
    titleEn: 'Account Security & Email OTP',
    titleTa: 'கணக்கு பாதுகாப்பு & OTP',
    descriptionEn:
      'Password management, Gmail SMTP email verification, and active session protection.',
    descriptionTa:
      'கடவுச்சொல் மேலாண்மை, மின்னஞ்சல் OTP சரிபார்ப்பு மற்றும் சாதனப் பாதுகாப்பு.',
    statusEn: 'Active',
    statusTa: 'செயலில்',
    iconName: 'shield',
  },
];

export const RELEASE_HIGHLIGHTS: ReleaseHighlightItem[] = [
  {
    id: 'rel-profile-support',
    versionLabel: 'Current Prototype',
    stageLabelEn: 'Profile & Support Expansion',
    stageLabelTa: 'சுயவிவரம் & உதவி விரிவாக்கம்',
    titleEn: 'Privacy & Data, Help Center, Feedback, and About Modules',
    titleTa: 'தனியுரிமை, உதவி மையம், கருத்து மற்றும் பயன்பாடு பற்றி',
    bulletsEn: [
      'Added offline bilingual Help Center with 24 articles and 15 FAQs.',
      'Added live device permission inspector for Location, Notifications, Camera, and Photos.',
      'Added local Feedback draft composer and About KrishiGuard screens.',
    ],
    bulletsTa: [
      '24 கட்டுரைகள் மற்றும் 15 கேள்விகளுடன் ஆஃப்லைன் இருமொழி உதவி மையம் சேர்க்கப்பட்டது.',
      'சாதன அனுமதி சரிபார்ப்பு, கருத்து வரைவு மற்றும் பயன்பாடு பற்றிய திரைகள் சேர்க்கப்பட்டன.',
    ],
  },
  {
    id: 'rel-security-settings',
    versionLabel: 'Recent Milestone',
    stageLabelEn: 'Security & Offline Settings',
    stageLabelTa: 'பாதுகாப்பு & ஆஃப்லைன் அமைப்புகள்',
    titleEn: 'Account Security, Sync, Offline Storage, and Units & Format',
    titleTa: 'கணக்கு பாதுகாப்பு, ஒத்திசைவு, சேமிப்பு மற்றும் அலகுகள்',
    bulletsEn: [
      'Connected Account Security with Gmail SMTP email OTP verification.',
      'Added Farm Preferences, Notification Settings, Sync Settings, Offline Storage, and Data Usage.',
    ],
    bulletsTa: [
      'மின்னஞ்சல் OTP சரிபார்ப்புடன் கணக்கு பாதுகாப்பு இணைக்கப்பட்டது.',
      'பண்ணை, அறிவிப்பு, ஒத்திசைவு மற்றும் சேமிப்பு அமைப்புகள் சேர்க்கப்பட்டன.',
    ],
  },
  {
    id: 'rel-livestock-market',
    versionLabel: 'Core Modules',
    stageLabelEn: 'Livestock & Market Intelligence',
    stageLabelTa: 'கால்நடை & சந்தை தகவல்',
    titleEn: 'Dairy Care, Feed Inventory, Milk Production, and Market Prices',
    titleTa: 'பால் மாடு பராமரிப்பு, தீவன இருப்பு, பால் உற்பத்தி மற்றும் சந்தை விலைகள்',
    bulletsEn: [
      'Automatic daily cattle care tasks after 5-step cow registration.',
      'Feed Inventory (FI1–FI7), Milk Production, and Dairy Income & Expenses.',
      'AGMARKNET Tamil Nadu mandi rates with verified ₹/kg conversion.',
    ],
    bulletsTa: [
      'மாடு பதிவுக்குப் பிறகு தானியங்கி தினசரி பராமரிப்பு பணிகள்.',
      'தீவன இருப்பு, பால் உற்பத்தி மற்றும் பால் பண்ணை வரவு செலவு.',
      'AGMARKNET தமிழ்நாடு சந்தை விலைகள் ₹/kg வடிவில்.',
    ],
  },
];

// Verified directly against mobile app/package.json
export const OPEN_SOURCE_LICENSES: OpenSourceLicenseItem[] = [
  {
    name: 'expo',
    version: '~54.0.33',
    license: 'MIT',
    purposeEn: 'Cross-platform React Native framework and native module runtime.',
    purposeTa: 'மொபைல் மற்றும் வலை பயன்பாட்டிற்கான Expo கட்டமைப்பு.',
  },
  {
    name: 'expo-router',
    version: '~6.0.23',
    license: 'MIT',
    purposeEn: 'File-based navigation and routing for all KrishiGuard screens.',
    purposeTa: 'திரை வழிசெலுத்தல் மற்றும் ரூட்டிங் கட்டமைப்பு.',
  },
  {
    name: 'react',
    version: '19.1.0',
    license: 'MIT',
    purposeEn: 'Declarative component UI library.',
    purposeTa: 'பயனர் இடைமுக கூறு நூலகம்.',
  },
  {
    name: 'react-native',
    version: '0.81.5',
    license: 'MIT',
    purposeEn: 'Native mobile UI rendering engine.',
    purposeTa: 'மொபைல் UI ரெண்டரிங் இயந்திரம்.',
  },
  {
    name: 'expo-sqlite',
    version: '~16.0.10',
    license: 'MIT',
    purposeEn: 'Local relational database for offline farm, task, and market caches.',
    purposeTa: 'ஆஃப்லைன் பண்ணை மற்றும் சந்தை தரவிற்கான உள்ளூர் SQLite சேமிப்பு.',
  },
  {
    name: '@react-native-async-storage/async-storage',
    version: '2.2.0',
    license: 'MIT',
    purposeEn: 'Persistent key-value storage for settings, drafts, and local preferences.',
    purposeTa: 'அமைப்புகள் மற்றும் வரைவுகளைச் சேமிக்கும் உள்ளூர் சேமிப்பகம்.',
  },
  {
    name: 'expo-location',
    version: '~19.0.8',
    license: 'MIT',
    purposeEn: 'Foreground farm location selection for weather and district matching.',
    purposeTa: 'பண்ணை இருப்பிடம் குறிப்பதற்கான சேவை.',
  },
  {
    name: 'expo-notifications',
    version: '~0.32.16',
    license: 'MIT',
    purposeEn: 'Device notification permissions and local reminder support.',
    purposeTa: 'சாதன அறிவிப்பு அனுமதி மற்றும் நினைவூட்டல் சேவை.',
  },
  {
    name: 'expo-image-picker',
    version: '~17.0.10',
    license: 'MIT',
    purposeEn: 'Camera and photo gallery access for farmer profile and feedback attachments.',
    purposeTa: 'சுயவிவரம் மற்றும் கருத்துப் படங்களுக்கான கேமரா/படத்தொகுப்பு அணுகல்.',
  },
  {
    name: 'react-native-svg',
    version: '15.12.1',
    license: 'MIT',
    purposeEn: 'Crisp vector icons and charts across the application.',
    purposeTa: 'தெளிவான வெக்டர் சின்னங்கள் மற்றும் வரைபடங்கள்.',
  },
  {
    name: '@maplibre/maplibre-react-native',
    version: '^10.4.2',
    license: 'BSD-2-Clause',
    purposeEn: 'Interactive farm boundary mapping.',
    purposeTa: 'பண்ணை எல்லை வரைபடக் காட்சி.',
  },
  {
    name: 'axios',
    version: '^1.13.6',
    license: 'MIT',
    purposeEn: 'HTTP client for authenticated backend synchronization.',
    purposeTa: 'சேவையகத் தொடர்பு மற்றும் தரவு ஒத்திசைவு.',
  },
];

export const CONTACT_CHANNELS: ContactSupportChannel[] = [
  {
    id: 'help-center',
    titleEn: 'Browse Offline Help Center',
    titleTa: 'ஆஃப்லைன் உதவி மையத்தைப் பார்க்கவும்',
    detailEn: 'Search 24 farming guides and 15 FAQs without needing internet.',
    detailTa: 'இணையம் இல்லாமல் 24 வழிகாட்டிகள் மற்றும் 15 கேள்விகளைப் பார்க்கவும்.',
    statusEn: 'Available now',
    statusTa: 'தற்போது கிடைக்கிறது',
    actionType: 'route_help',
    targetRoute: '/profile/help-center',
  },
  {
    id: 'feedback-draft',
    titleEn: 'Draft Feedback or Issue Report',
    titleTa: 'கருத்து அல்லது சிக்கல் அறிக்கையை உருவாக்கவும்',
    detailEn: 'Prepare a report with optional screenshots and device summary.',
    detailTa: 'திரைப்படம் மற்றும் சாதன விவரத்துடன் கருத்து வரைவைச் சேமிக்கவும்.',
    statusEn: 'Saved locally',
    statusTa: 'உள்ளூரில் சேமிக்கப்படும்',
    actionType: 'route_feedback',
    targetRoute: '/profile/feedback',
  },
  {
    id: 'direct-support-pending',
    titleEn: 'Direct Support Email & Helpline',
    titleTa: 'நேரடி உதவி மின்னஞ்சல் & தொலைபேசி',
    detailEn:
      'Official support email, phone helpline, and office hours are not published yet in this prototype build.',
    detailTa:
      'அதிகாரப்பூர்வ உதவி மின்னஞ்சல் மற்றும் தொலைபேசி எண் இந்த முன்மாதிரி பதிப்பில் இன்னும் வெளியிடப்படவில்லை.',
    statusEn: 'Pending configuration',
    statusTa: 'அமைக்கப்பட உள்ளது',
    actionType: 'info_only',
  },
];
