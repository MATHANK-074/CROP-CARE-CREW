import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { useAuth, useLanguage } from '../../hooks';
import { useFarm } from '../../context/FarmContext';
import { ProfileHeader } from '../../components/profile/ProfileComponents';
import {
  fetchNotificationPreferences,
  updateNotificationPreferences,
  type NotificationPreferencesDto,
} from '../../services/notificationService';
import { ensurePushPermissionAndRegister } from '../../services/expoPushService';
import type { FarmRecord } from '../../types/location';

export type NotificationCategoryKey =
  | 'crop_disease'
  | 'weather'
  | 'tasks'
  | 'irrigation'
  | 'livestock'
  | 'feed_inventory'
  | 'dairy_finance'
  | 'market'
  | 'system_sync';

export type NotificationSoundOption = 'default' | 'silent';
export type NotificationLanguageOption = 'follow_app' | 'en' | 'ta';
export type FarmNotificationScope = 'all' | 'selected';

export interface NotificationSettingsDraft {
  enabled: boolean;
  categories: Record<NotificationCategoryKey, boolean>;
  pushEnabled: boolean;
  inAppEnabled: boolean;
  sound: NotificationSoundOption;
  vibration: boolean;
  quietHoursEnabled: boolean;
  quietHoursStart: string; // canonical HH:mm (24h)
  quietHoursEnd: string;   // canonical HH:mm (24h)
  notificationLanguage: NotificationLanguageOption;
  farmScope: FarmNotificationScope;
  selectedFarmIds: string[];
}

const DEFAULT_DRAFT: NotificationSettingsDraft = {
  enabled: true,
  categories: {
    crop_disease: true,
    weather: true,
    tasks: true,
    irrigation: true,
    livestock: true,
    feed_inventory: true,
    dairy_finance: true,
    market: true,
    system_sync: true,
  },
  pushEnabled: true,
  inAppEnabled: true,
  sound: 'default',
  vibration: true,
  quietHoursEnabled: false,
  quietHoursStart: '22:00',
  quietHoursEnd: '06:00',
  notificationLanguage: 'follow_app',
  farmScope: 'all',
  selectedFarmIds: [],
};

const TIME_SLOTS: string[] = [
  '20:00', '20:30', '21:00', '21:30', '22:00', '22:30', '23:00', '23:30',
  '00:00', '00:30', '01:00', '02:00', '03:00', '04:00', '05:00', '05:30',
  '06:00', '06:30', '07:00', '07:30', '08:00', '09:00', '12:00', '18:00',
];

function formatTime12h(hhmm: string): string {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return hhmm;
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${period}`;
}

function normalizeIds(ids: string[]): string[] {
  return Array.from(new Set(ids.map((v) => String(v).trim()).filter(Boolean))).sort();
}

function areNotificationDraftsEqual(
  a: NotificationSettingsDraft,
  b: NotificationSettingsDraft
): boolean {
  if (
    a.enabled !== b.enabled ||
    a.pushEnabled !== b.pushEnabled ||
    a.inAppEnabled !== b.inAppEnabled ||
    a.sound !== b.sound ||
    a.vibration !== b.vibration ||
    a.quietHoursEnabled !== b.quietHoursEnabled ||
    a.quietHoursStart !== b.quietHoursStart ||
    a.quietHoursEnd !== b.quietHoursEnd ||
    a.notificationLanguage !== b.notificationLanguage ||
    a.farmScope !== b.farmScope
  ) {
    return false;
  }
  const keys = Object.keys(a.categories) as NotificationCategoryKey[];
  for (const k of keys) {
    if (a.categories[k] !== b.categories[k]) return false;
  }
  const aIds = normalizeIds(a.selectedFarmIds);
  const bIds = normalizeIds(b.selectedFarmIds);
  if (aIds.length !== bIds.length) return false;
  return aIds.every((id, idx) => id === bIds[idx]);
}

function formatFarmLocation(farm: FarmRecord, fallback: string): string {
  const parts = [
    farm.village || farm.administrativeLocation?.villageName,
    farm.taluk || farm.administrativeLocation?.talukName,
    farm.district || farm.administrativeLocation?.districtName,
  ]
    .map((v) => String(v || '').trim())
    .filter(Boolean);
  if (parts.length > 0) return Array.from(new Set(parts)).slice(0, 2).join(', ');
  return farm.state || fallback;
}

// Inline crisp SVG icons matching ProfileIcons style
function BellIcon({ size = 20, color = '#164521' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M18 8A6 6 0 0 0 6 8C6 15 3 17 3 17H21C21 17 18 15 18 8Z"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path d="M13.73 21A2 2 0 0 1 10.27 21" stroke={color} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

function SproutIcon({ size = 18, color = '#164521' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 21V11M12 11C12 7.5 15 5 19 5C19 9 16.5 11.5 12 11.5M12 13C12 9.5 9 7 5 7C5 11 7.5 13.5 12 13.5"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function CloudRainIcon({ size = 18, color = '#164521' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M18 14.5A3.5 3.5 0 0 0 17.5 7.5A5.5 5.5 0 0 0 6.8 6.5A4 4 0 0 0 6 14.5"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path d="M9 17V20M12 16V21M15 17V20" stroke={color} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

function CalendarCheckIcon({ size = 18, color = '#164521' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x={3} y={5} width={18} height={16} rx={2.5} stroke={color} strokeWidth={2} />
      <Path d="M8 3V7M16 3V7M3 10H21M9.5 15L11.5 17L15 13" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

function DropletIcon({ size = 18, color = '#164521' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 3C12 3 6 10.2 6 14.5C6 17.8 8.7 20.5 12 20.5C15.3 20.5 18 17.8 18 14.5C18 10.2 12 3 12 3Z"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function HeartPulseIcon({ size = 18, color = '#164521' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M19.5 12.572L12 20L4.5 12.572A5 5 0 0 1 12 6.006A5 5 0 0 1 19.5 12.572Z"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path d="M7.5 12H10L11.5 9.5L13 14.5L14.5 12H16.5" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

function WheatIcon({ size = 18, color = '#164521' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 21V3M12 7L16 4M12 11L16 8M12 15L16 12M12 7L8 4M12 11L8 8M12 15L8 12"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function CoinsIcon({ size = 18, color = '#164521' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx={10} cy={14} r={6} stroke={color} strokeWidth={2} />
      <Path d="M14.5 8.5A5.5 5.5 0 1 1 19.5 14" stroke={color} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

function TrendIcon({ size = 18, color = '#164521' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M3 17L9 11L13 15L21 7M16 7H21V12" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

function CloudSyncIcon({ size = 18, color = '#164521' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M17.5 18H7A4.5 4.5 0 0 1 6.3 9.1A5.5 5.5 0 0 1 17 8.5A3.5 3.5 0 0 1 17.5 18Z"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function VolumeIcon({ size = 18, color = '#164521' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M11 5L6 9H2V15H6L11 19V5Z" stroke={color} strokeWidth={2} strokeLinejoin="round" />
      <Path d="M15.5 8.5A5 5 0 0 1 15.5 15.5M18.5 6A8.5 8.5 0 0 1 18.5 18" stroke={color} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

function VibrationIcon({ size = 18, color = '#164521' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x={7} y={4} width={10} height={16} rx={2} stroke={color} strokeWidth={2} />
      <Path d="M3 8V16M21 8V16" stroke={color} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

function MoonIcon({ size = 18, color = '#164521' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M21 12.79A9 9 0 1 1 11.21 3A7 7 0 0 0 21 12.79Z"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function GlobeIcon({ size = 18, color = '#164521' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx={12} cy={12} r={9} stroke={color} strokeWidth={2} />
      <Path d="M3 12H21M12 3A14 14 0 0 1 12 21M12 3A14 14 0 0 0 12 21" stroke={color} strokeWidth={1.8} />
    </Svg>
  );
}

function ClockIcon({ size = 16, color = '#164521' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx={12} cy={12} r={9} stroke={color} strokeWidth={2} />
      <Path d="M12 7V12L15.5 14" stroke={color} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

function CheckIcon({ size = 16, color = '#FFFFFF' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M5 13L9 17L19 7" stroke={color} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

function ResetIcon({ size = 16, color = '#164521' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M3 12A9 9 0 1 0 6 5.3L3 8M3 3V8H8"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function ChevronRightSmall({ size = 15, color = '#142A10' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M9 6L15 12L9 18" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

function ChevronDownSmall({ size = 15, color = '#142A10' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M6 9L12 15L18 9" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

type ActiveModal =
  | 'sound'
  | 'language'
  | 'quietStart'
  | 'quietEnd'
  | 'farms'
  | null;

export default function NotificationSettingsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { session } = useAuth();
  const { t, language } = useLanguage();
  const isTamil = language === 'ta';
  const ns = t.notificationSettings;
  const { farms } = useFarm();

  const nonArchivedFarms = useMemo(
    () => farms.filter((f) => f.cultivationStatus !== 'archived'),
    [farms]
  );

  const [draft, setDraft] = useState<NotificationSettingsDraft>(DEFAULT_DRAFT);
  const [savedPreview, setSavedPreview] = useState<NotificationSettingsDraft>(DEFAULT_DRAFT);
  const [prefVersion, setPrefVersion] = useState<number>(1);
  const [loadingPrefs, setLoadingPrefs] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [pendingSyncCount, setPendingSyncCount] = useState<number>(0);
  const [activeModal, setActiveModal] = useState<ActiveModal>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [showResetModal, setShowResetModal] = useState(false);
  const [showUnsavedModal, setShowUnsavedModal] = useState(false);

  const isDirty = !areNotificationDraftsEqual(draft, savedPreview);
  const stackTimePills = width < 380;

  const mapServerToDraft = (p: NotificationPreferencesDto): NotificationSettingsDraft => ({
    enabled: p.enabled,
    categories: { ...DEFAULT_DRAFT.categories, ...p.categories },
    pushEnabled: p.pushEnabled,
    inAppEnabled: p.inAppEnabled,
    sound: p.sound,
    vibration: p.vibration,
    quietHoursEnabled: Boolean(p.quietHours?.enabled),
    quietHoursStart: p.quietHours?.startTime || '22:00',
    quietHoursEnd: p.quietHours?.endTime || '06:00',
    notificationLanguage:
      p.language === 'en' ? 'en' : p.language === 'ta' ? 'ta' : 'follow_app',
    farmScope: p.farmScope,
    selectedFarmIds: Array.isArray(p.selectedFarmIds) ? p.selectedFarmIds : [],
  });

  useEffect(() => {
    let cancelled = false;
    async function load() {
      if (!session) return;
      setLoadingPrefs(true);
      const res = await fetchNotificationPreferences(session);
      if (cancelled) return;
      setLoadingPrefs(false);
      setPendingSyncCount(res.pendingCount || 0);
      if (res.ok && res.preferences) {
        const mapped = mapServerToDraft(res.preferences);
        setPrefVersion(res.preferences.version || 1);
        setDraft(mapped);
        setSavedPreview(mapped);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [session]);

  useEffect(() => {
    if (!toastMessage) return undefined;
    const timer = setTimeout(() => setToastMessage(null), 3000);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  const categoryRows: Array<{
    key: NotificationCategoryKey;
    title: string;
    desc: string;
    icon: React.ReactNode;
  }> = useMemo(
    () => [
      { key: 'crop_disease', title: ns.catCropDiseaseTitle, desc: ns.catCropDiseaseDesc, icon: <SproutIcon /> },
      { key: 'weather', title: ns.catWeatherTitle, desc: ns.catWeatherDesc, icon: <CloudRainIcon /> },
      { key: 'tasks', title: ns.catTasksTitle, desc: ns.catTasksDesc, icon: <CalendarCheckIcon /> },
      { key: 'irrigation', title: ns.catIrrigationTitle, desc: ns.catIrrigationDesc, icon: <DropletIcon /> },
      { key: 'livestock', title: ns.catLivestockTitle, desc: ns.catLivestockDesc, icon: <HeartPulseIcon /> },
      { key: 'feed_inventory', title: ns.catFeedInventoryTitle, desc: ns.catFeedInventoryDesc, icon: <WheatIcon /> },
      { key: 'dairy_finance', title: ns.catDairyFinanceTitle, desc: ns.catDairyFinanceDesc, icon: <CoinsIcon /> },
      { key: 'market', title: ns.catMarketTitle, desc: ns.catMarketDesc, icon: <TrendIcon /> },
      { key: 'system_sync', title: ns.catSystemSyncTitle, desc: ns.catSystemSyncDesc, icon: <CloudSyncIcon /> },
    ],
    [ns]
  );

  const validateDraft = (candidate: NotificationSettingsDraft): string | null => {
    if (candidate.quietHoursEnabled && candidate.quietHoursStart === candidate.quietHoursEnd) {
      return ns.validationQuietHoursSame;
    }
    if (candidate.farmScope === 'selected') {
      const validIds = new Set(nonArchivedFarms.map((f) => f.farmId));
      const selectedValid = candidate.selectedFarmIds.filter((id) => validIds.has(id));
      if (selectedValid.length === 0) {
        return ns.validationSelectOneFarm;
      }
    }
    return null;
  };

  const handleSavePreview = async (navigateAfter = false) => {
    if (isSaving || !session) return;
    const err = validateDraft(draft);
    if (err) {
      setValidationError(err);
      return;
    }
    setValidationError(null);
    setIsSaving(true);

    const res = await updateNotificationPreferences(session, {
      enabled: draft.enabled,
      pushEnabled: draft.pushEnabled,
      inAppEnabled: draft.inAppEnabled,
      categories: draft.categories,
      sound: draft.sound,
      vibration: draft.vibration,
      quietHours: {
        enabled: draft.quietHoursEnabled,
        startTime: draft.quietHoursStart,
        endTime: draft.quietHoursEnd,
        timezone: 'Asia/Kolkata',
      },
      language:
        draft.notificationLanguage === 'follow_app' ? 'app' : draft.notificationLanguage,
      farmScope: draft.farmScope,
      selectedFarmIds: draft.selectedFarmIds,
      version: prefVersion,
    });
    setIsSaving(false);

    if (res.ok && res.offlineQueued) {
      setPendingSyncCount((c) => c + 1);
      setSavedPreview(draft);
      setToastMessage(
        isTamil
          ? 'விருப்பங்கள் இந்த சாதனத்தில் சேமிக்கப்பட்டன. ஒத்திசைவு நிலுவையில் உள்ளது.'
          : 'Preferences saved on this device. Sync pending.'
      );
      if (navigateAfter) {
        if (router.canGoBack()) router.back();
        else router.replace('/profile');
      }
      return;
    }

    if (res.ok && res.preferences) {
      const mapped = mapServerToDraft(res.preferences);
      setPrefVersion(res.preferences.version || prefVersion + 1);
      setDraft(mapped);
      setSavedPreview(mapped);
      if (draft.enabled && draft.pushEnabled) {
        void ensurePushPermissionAndRegister(session);
      }
      setToastMessage(
        isTamil ? 'அறிவிப்பு விருப்பங்கள் சேமிக்கப்பட்டன.' : 'Notification preferences saved.'
      );
      if (navigateAfter) {
        if (router.canGoBack()) router.back();
        else router.replace('/profile');
      }
      return;
    }

    if (res.errorCode === 'NOTIFICATION_PREFS_VERSION_CONFLICT' && res.latest) {
      setPrefVersion(res.latest.version || 1);
      setValidationError(
        isTamil
          ? 'வேறொரு சாதனத்தில் விருப்பங்கள் மாற்றப்பட்டுள்ளன. மீண்டும் முயற்சிக்கவும்.'
          : 'Preferences were updated elsewhere. Refresh and retry.'
      );
      return;
    }

    setValidationError(
      res.message || (isTamil ? 'விருப்பங்களைச் சேமிக்க முடியவில்லை.' : 'Could not save preferences.')
    );
  };

  const handleConfirmReset = () => {
    setDraft(DEFAULT_DRAFT);
    setValidationError(null);
    setShowResetModal(false);
  };

  const handleBack = () => {
    if (isDirty) {
      if (Platform.OS === 'web') {
        setShowUnsavedModal(true);
      } else {
        Alert.alert(ns.unsavedTitle, ns.unsavedDesc, [
          { text: ns.unsavedKeepEditing, style: 'cancel' },
          {
            text: ns.unsavedDiscard,
            style: 'destructive',
            onPress: () => {
              setDraft(savedPreview);
              if (router.canGoBack()) router.back();
              else router.replace('/profile');
            },
          },
          {
            text: ns.unsavedSavePreview,
            onPress: () => handleSavePreview(true),
          },
        ]);
      }
      return;
    }
    if (router.canGoBack()) router.back();
    else router.replace('/profile');
  };

  const controlsDisabled = !draft.enabled;

  const soundLabel = draft.sound === 'silent' ? ns.soundSilent : ns.soundDefault;
  const languageLabel =
    draft.notificationLanguage === 'en'
      ? ns.langEnglish
      : draft.notificationLanguage === 'ta'
        ? ns.langTamil
        : ns.langFollowApp;

  const validSelectedCount = useMemo(() => {
    const validIds = new Set(nonArchivedFarms.map((f) => f.farmId));
    return draft.selectedFarmIds.filter((id) => validIds.has(id)).length;
  }, [draft.selectedFarmIds, nonArchivedFarms]);

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom, 16) + (isDirty ? 28 : 12) },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <ProfileHeader
          title={ns.title}
          subtitle={ns.subtitle}
          onBack={handleBack}
          isTamil={isTamil}
        />

        <View style={styles.body}>
          {loadingPrefs && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <ActivityIndicator size="small" color="#164521" />
              <Text style={[styles.rowSubtitle, isTamil && styles.tamilBody]}>
                {isTamil ? 'விருப்பங்கள் ஏற்றப்படுகின்றன…' : 'Loading preferences…'}
              </Text>
            </View>
          )}

          {pendingSyncCount > 0 && (
            <View style={{ backgroundColor: '#FFFBEB', borderRadius: 12, borderWidth: 1, borderColor: '#FDE68A', padding: 10 }}>
              <Text style={{ fontFamily: 'Manrope_600SemiBold', fontSize: 12, color: '#92400E' }}>
                {isTamil
                  ? `ஒத்திசைவு நிலுவையில் உள்ள மாற்றங்கள்: ${pendingSyncCount}`
                  : `Pending offline preference sync: ${pendingSyncCount}`}
              </Text>
            </View>
          )}

          {/* Master Notification Control */}
          <View style={styles.masterCard}>
            <View style={styles.masterIconBox}>
              <BellIcon size={20} color="#164521" />
            </View>
            <View style={styles.masterTextCol}>
              <Text style={[styles.masterTitle, isTamil && styles.tamilBold]}>
                {ns.enableNotificationsTitle}
              </Text>
              <Text style={[styles.masterSubtitle, isTamil && styles.tamilBody]}>
                {ns.enableNotificationsDesc}
              </Text>
            </View>
            <Switch
              value={draft.enabled}
              onValueChange={(val) => {
                setDraft((prev) => ({ ...prev, enabled: val }));
                setValidationError(null);
              }}
              trackColor={{ false: '#3E5A38', true: '#7CC64B' }}
              thumbColor="#FFFFFF"
              accessibilityLabel={ns.enableNotificationsTitle}
            />
          </View>

          {/* Alert Categories */}
          <Text style={[styles.sectionHeading, isTamil && styles.tamilBold]}>
            {ns.alertCategoriesTitle}
          </Text>
          <View style={[styles.groupedCard, controlsDisabled && styles.disabledSection]}>
            {categoryRows.map((row, idx) => (
              <React.Fragment key={row.key}>
                <View style={styles.toggleRow}>
                  <View style={styles.iconCircle}>{row.icon}</View>
                  <View style={styles.rowTextCol}>
                    <Text style={[styles.rowTitle, isTamil && styles.tamilBold]}>{row.title}</Text>
                    <Text style={[styles.rowSubtitle, isTamil && styles.tamilBody]}>{row.desc}</Text>
                  </View>
                  <Switch
                    value={draft.categories[row.key]}
                    disabled={controlsDisabled}
                    onValueChange={(val) =>
                      setDraft((prev) => ({
                        ...prev,
                        categories: { ...prev.categories, [row.key]: val },
                      }))
                    }
                    trackColor={{ false: '#D1DDD0', true: '#7CC64B' }}
                    thumbColor={draft.categories[row.key] ? '#164521' : '#FFFFFF'}
                    accessibilityLabel={row.title}
                  />
                </View>
                {idx < categoryRows.length - 1 && <View style={styles.divider} />}
              </React.Fragment>
            ))}
          </View>

          {/* Notification Delivery */}
          <Text style={[styles.sectionHeading, isTamil && styles.tamilBold]}>
            {ns.deliveryTitle}
          </Text>
          <View style={[styles.groupedCard, controlsDisabled && styles.disabledSection]}>
            <View style={styles.toggleRow}>
              <View style={styles.iconCircle}>
                <BellIcon size={18} color="#164521" />
              </View>
              <View style={styles.rowTextCol}>
                <Text style={[styles.rowTitle, isTamil && styles.tamilBold]}>{ns.pushTitle}</Text>
                <Text style={[styles.rowSubtitle, isTamil && styles.tamilBody]}>{ns.pushDesc}</Text>
              </View>
              <Switch
                value={draft.pushEnabled}
                disabled={controlsDisabled}
                onValueChange={(val) => setDraft((prev) => ({ ...prev, pushEnabled: val }))}
                trackColor={{ false: '#D1DDD0', true: '#7CC64B' }}
                thumbColor={draft.pushEnabled ? '#164521' : '#FFFFFF'}
                accessibilityLabel={ns.pushTitle}
              />
            </View>
            <View style={styles.divider} />
            <View style={styles.toggleRow}>
              <View style={styles.iconCircle}>
                <CloudSyncIcon size={18} color="#164521" />
              </View>
              <View style={styles.rowTextCol}>
                <Text style={[styles.rowTitle, isTamil && styles.tamilBold]}>{ns.inAppTitle}</Text>
                <Text style={[styles.rowSubtitle, isTamil && styles.tamilBody]}>{ns.inAppDesc}</Text>
              </View>
              <Switch
                value={draft.inAppEnabled}
                disabled={controlsDisabled}
                onValueChange={(val) => setDraft((prev) => ({ ...prev, inAppEnabled: val }))}
                trackColor={{ false: '#D1DDD0', true: '#7CC64B' }}
                thumbColor={draft.inAppEnabled ? '#164521' : '#FFFFFF'}
                accessibilityLabel={ns.inAppTitle}
              />
            </View>
          </View>

          {/* Notification Preferences */}
          <Text style={[styles.sectionHeading, isTamil && styles.tamilBold]}>
            {ns.preferencesTitle}
          </Text>
          <View style={[styles.groupedCard, controlsDisabled && styles.disabledSection]}>
            <Pressable
              onPress={() => !controlsDisabled && setActiveModal('sound')}
              disabled={controlsDisabled}
              style={styles.toggleRow}
              accessibilityRole="button"
              accessibilityLabel={ns.soundTitle}
            >
              <View style={styles.iconCircle}>
                <VolumeIcon size={18} color="#164521" />
              </View>
              <View style={styles.rowTextCol}>
                <Text style={[styles.rowTitle, isTamil && styles.tamilBold]}>{ns.soundTitle}</Text>
                <Text style={[styles.rowSubtitle, isTamil && styles.tamilBody]}>{ns.soundDesc}</Text>
              </View>
              <View style={styles.inlineValueWrap}>
                <Text style={[styles.inlineValueText, isTamil && styles.tamilBody]}>{soundLabel}</Text>
                <ChevronRightSmall size={15} color="#142A10" />
              </View>
            </Pressable>

            <View style={styles.divider} />

            <View style={styles.toggleRow}>
              <View style={styles.iconCircle}>
                <VibrationIcon size={18} color="#164521" />
              </View>
              <View style={styles.rowTextCol}>
                <Text style={[styles.rowTitle, isTamil && styles.tamilBold]}>{ns.vibrationTitle}</Text>
                <Text style={[styles.rowSubtitle, isTamil && styles.tamilBody]}>{ns.vibrationDesc}</Text>
              </View>
              <Switch
                value={draft.vibration}
                disabled={controlsDisabled}
                onValueChange={(val) => setDraft((prev) => ({ ...prev, vibration: val }))}
                trackColor={{ false: '#D1DDD0', true: '#7CC64B' }}
                thumbColor={draft.vibration ? '#164521' : '#FFFFFF'}
                accessibilityLabel={ns.vibrationTitle}
              />
            </View>

            <View style={styles.divider} />

            <View style={styles.quietBlock}>
              <View style={styles.toggleRow}>
                <View style={styles.iconCircle}>
                  <MoonIcon size={18} color="#164521" />
                </View>
                <View style={styles.rowTextCol}>
                  <Text style={[styles.rowTitle, isTamil && styles.tamilBold]}>{ns.quietHoursTitle}</Text>
                  <Text style={[styles.rowSubtitle, isTamil && styles.tamilBody]}>{ns.quietHoursDesc}</Text>
                </View>
                <Switch
                  value={draft.quietHoursEnabled}
                  disabled={controlsDisabled}
                  onValueChange={(val) => {
                    setDraft((prev) => ({ ...prev, quietHoursEnabled: val }));
                    setValidationError(null);
                  }}
                  trackColor={{ false: '#D1DDD0', true: '#7CC64B' }}
                  thumbColor={draft.quietHoursEnabled ? '#164521' : '#FFFFFF'}
                  accessibilityLabel={ns.quietHoursTitle}
                />
              </View>

              {draft.quietHoursEnabled && (
                <View style={[styles.timeRow, stackTimePills && styles.timeRowStacked]}>
                  <Pressable
                    onPress={() => !controlsDisabled && setActiveModal('quietStart')}
                    disabled={controlsDisabled}
                    style={styles.timePill}
                    accessibilityRole="button"
                    accessibilityLabel={ns.startTimeLabel}
                  >
                    <ClockIcon size={16} color="#164521" />
                    <View style={styles.timeTextCol}>
                      <Text style={[styles.timeLabel, isTamil && styles.tamilBody]}>
                        {ns.startTimeLabel}
                      </Text>
                      <Text style={styles.timeValue}>{formatTime12h(draft.quietHoursStart)}</Text>
                    </View>
                    <ChevronDownSmall size={15} color="#142A10" />
                  </Pressable>

                  <Pressable
                    onPress={() => !controlsDisabled && setActiveModal('quietEnd')}
                    disabled={controlsDisabled}
                    style={styles.timePill}
                    accessibilityRole="button"
                    accessibilityLabel={ns.endTimeLabel}
                  >
                    <ClockIcon size={16} color="#164521" />
                    <View style={styles.timeTextCol}>
                      <Text style={[styles.timeLabel, isTamil && styles.tamilBody]}>
                        {ns.endTimeLabel}
                      </Text>
                      <Text style={styles.timeValue}>{formatTime12h(draft.quietHoursEnd)}</Text>
                    </View>
                    <ChevronDownSmall size={15} color="#142A10" />
                  </Pressable>
                </View>
              )}
            </View>

            <View style={styles.divider} />

            <Pressable
              onPress={() => !controlsDisabled && setActiveModal('language')}
              disabled={controlsDisabled}
              style={styles.toggleRow}
              accessibilityRole="button"
              accessibilityLabel={ns.languageTitle}
            >
              <View style={styles.iconCircle}>
                <GlobeIcon size={18} color="#164521" />
              </View>
              <View style={styles.rowTextCol}>
                <Text style={[styles.rowTitle, isTamil && styles.tamilBold]}>{ns.languageTitle}</Text>
                <Text style={[styles.rowSubtitle, isTamil && styles.tamilBody]}>{ns.languageDesc}</Text>
              </View>
              <View style={styles.inlineValueWrap}>
                <Text style={[styles.inlineValueText, isTamil && styles.tamilBody]} numberOfLines={1}>
                  {languageLabel}
                </Text>
                <ChevronRightSmall size={15} color="#142A10" />
              </View>
            </Pressable>
          </View>

          {/* Farm Notifications */}
          <Text style={[styles.sectionHeading, isTamil && styles.tamilBold]}>
            {ns.farmNotificationsTitle}
          </Text>
          <View style={[styles.card, controlsDisabled && styles.disabledSection]}>
            <View style={styles.scopeRow}>
              <Pressable
                onPress={() => {
                  if (controlsDisabled) return;
                  setDraft((prev) => ({ ...prev, farmScope: 'all' }));
                  setValidationError(null);
                }}
                disabled={controlsDisabled}
                style={[styles.scopeBtn, draft.farmScope === 'all' && styles.scopeBtnActive]}
              >
                <Text
                  style={[
                    styles.scopeBtnText,
                    draft.farmScope === 'all' && styles.scopeBtnTextActive,
                    isTamil && styles.tamilBold,
                  ]}
                >
                  {ns.scopeAllFarms}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  if (controlsDisabled) return;
                  setDraft((prev) => ({ ...prev, farmScope: 'selected' }));
                  setValidationError(null);
                  setActiveModal('farms');
                }}
                disabled={controlsDisabled}
                style={[styles.scopeBtn, draft.farmScope === 'selected' && styles.scopeBtnActive]}
              >
                <Text
                  style={[
                    styles.scopeBtnText,
                    draft.farmScope === 'selected' && styles.scopeBtnTextActive,
                    isTamil && styles.tamilBold,
                  ]}
                >
                  {ns.scopeSelectedFarms}
                </Text>
              </Pressable>
            </View>

            {draft.farmScope === 'selected' && (
              <Pressable
                onPress={() => !controlsDisabled && setActiveModal('farms')}
                disabled={controlsDisabled}
                style={styles.selectedFarmsPill}
              >
                <Text style={[styles.selectedFarmsText, isTamil && styles.tamilBody]}>
                  {nonArchivedFarms.length === 0
                    ? ns.noFarmsAvailable
                    : `${ns.selectedFarmsCount}: ${validSelectedCount}`}
                </Text>
                <ChevronRightSmall size={15} color="#142A10" />
              </Pressable>
            )}
          </View>

          {validationError && (
            <View style={styles.errorBanner}>
              <Text style={[styles.errorBannerText, isTamil && styles.tamilBody]}>
                {validationError}
              </Text>
            </View>
          )}

          {isDirty && (
            <>
              <Pressable
                onPress={() => {
                  void handleSavePreview(false);
                }}
                disabled={isSaving}
                style={[styles.saveButton, isSaving && { opacity: 0.6 }]}
                accessibilityRole="button"
                accessibilityLabel={ns.savePreferencesButton}
              >
                {isSaving ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <CheckIcon size={18} color="#FFFFFF" />
                )}
                <Text style={[styles.saveButtonText, isTamil && styles.tamilBold]}>
                  {ns.savePreferencesButton}
                </Text>
              </Pressable>

              <Pressable
                onPress={() => setShowResetModal(true)}
                style={styles.resetButton}
                accessibilityRole="button"
                accessibilityLabel={ns.resetToDefaultButton}
              >
                <ResetIcon size={16} color="#164521" />
                <Text style={[styles.resetButtonText, isTamil && styles.tamilBold]}>
                  {ns.resetToDefaultButton}
                </Text>
              </Pressable>
            </>
          )}
        </View>
      </ScrollView>

      {toastMessage && (
        <View
          pointerEvents="none"
          style={[styles.toastWrap, { bottom: Math.max(insets.bottom, 16) + 12 }]}
        >
          <View style={styles.toastCard}>
            <CheckIcon size={15} color="#A3D95C" />
            <Text style={[styles.toastText, isTamil && styles.tamilBody]}>{toastMessage}</Text>
          </View>
        </View>
      )}

      {/* Selection Sheet Modal (Sound, Language, Quiet Hours, Farms) */}
      <Modal
        visible={Boolean(activeModal)}
        transparent
        animationType="slide"
        onRequestClose={() => setActiveModal(null)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setActiveModal(null)}>
          <Pressable style={styles.sheetContainer} onPress={() => {}}>
            <View style={styles.sheetHandle} />
            <Text style={[styles.sheetTitle, isTamil && styles.tamilBold]}>
              {activeModal === 'sound'
                ? ns.soundTitle
                : activeModal === 'language'
                  ? ns.languageTitle
                  : activeModal === 'quietStart'
                    ? ns.startTimeLabel
                    : activeModal === 'quietEnd'
                      ? ns.endTimeLabel
                      : ns.farmModalTitle}
            </Text>

            <ScrollView style={styles.sheetList} showsVerticalScrollIndicator={false}>
              {activeModal === 'sound' &&
                (['default', 'silent'] as NotificationSoundOption[]).map((opt) => {
                  const sel = draft.sound === opt;
                  return (
                    <Pressable
                      key={opt}
                      onPress={() => {
                        setDraft((prev) => ({ ...prev, sound: opt }));
                        setActiveModal(null);
                      }}
                      style={[styles.optionRow, sel && styles.optionRowSelected]}
                    >
                      <Text style={[styles.optionLabel, sel && styles.optionLabelSelected, isTamil && styles.tamilBody]}>
                        {opt === 'default' ? ns.soundDefault : ns.soundSilent}
                      </Text>
                      {sel && (
                        <View style={styles.optionCheck}>
                          <CheckIcon size={14} color="#FFFFFF" />
                        </View>
                      )}
                    </Pressable>
                  );
                })}

              {activeModal === 'language' &&
                (['follow_app', 'en', 'ta'] as NotificationLanguageOption[]).map((opt) => {
                  const sel = draft.notificationLanguage === opt;
                  const lbl =
                    opt === 'follow_app'
                      ? ns.langFollowApp
                      : opt === 'en'
                        ? ns.langEnglish
                        : ns.langTamil;
                  return (
                    <Pressable
                      key={opt}
                      onPress={() => {
                        setDraft((prev) => ({ ...prev, notificationLanguage: opt }));
                        setActiveModal(null);
                      }}
                      style={[styles.optionRow, sel && styles.optionRowSelected]}
                    >
                      <Text style={[styles.optionLabel, sel && styles.optionLabelSelected, isTamil && styles.tamilBody]}>
                        {lbl}
                      </Text>
                      {sel && (
                        <View style={styles.optionCheck}>
                          <CheckIcon size={14} color="#FFFFFF" />
                        </View>
                      )}
                    </Pressable>
                  );
                })}

              {(activeModal === 'quietStart' || activeModal === 'quietEnd') &&
                TIME_SLOTS.map((slot) => {
                  const currentVal =
                    activeModal === 'quietStart' ? draft.quietHoursStart : draft.quietHoursEnd;
                  const sel = currentVal === slot;
                  return (
                    <Pressable
                      key={slot}
                      onPress={() => {
                        setDraft((prev) =>
                          activeModal === 'quietStart'
                            ? { ...prev, quietHoursStart: slot }
                            : { ...prev, quietHoursEnd: slot }
                        );
                        setValidationError(null);
                        setActiveModal(null);
                      }}
                      style={[styles.optionRow, sel && styles.optionRowSelected]}
                    >
                      <Text style={[styles.optionLabel, sel && styles.optionLabelSelected]}>
                        {formatTime12h(slot)}
                      </Text>
                      {sel && (
                        <View style={styles.optionCheck}>
                          <CheckIcon size={14} color="#FFFFFF" />
                        </View>
                      )}
                    </Pressable>
                  );
                })}

              {activeModal === 'farms' && (
                <>
                  {nonArchivedFarms.length === 0 ? (
                    <Text style={[styles.emptyFarmsText, isTamil && styles.tamilBody]}>
                      {ns.noFarmsAvailable}
                    </Text>
                  ) : (
                    nonArchivedFarms.map((farm) => {
                      const checked = draft.selectedFarmIds.includes(farm.farmId);
                      return (
                        <Pressable
                          key={farm.farmId}
                          onPress={() => {
                            setDraft((prev) => ({
                              ...prev,
                              selectedFarmIds: checked
                                ? prev.selectedFarmIds.filter((id) => id !== farm.farmId)
                                : [...prev.selectedFarmIds, farm.farmId],
                            }));
                            setValidationError(null);
                          }}
                          style={[styles.optionRow, checked && styles.optionRowSelected]}
                        >
                          <View style={styles.optionTextCol}>
                            <Text style={[styles.optionLabel, checked && styles.optionLabelSelected, isTamil && styles.tamilBody]}>
                              {farm.name}
                            </Text>
                            <Text style={[styles.optionSubLabel, isTamil && styles.tamilBody]}>
                              {formatFarmLocation(farm, t.profile.notAvailable)}
                            </Text>
                          </View>
                          <View style={[styles.checkboxBox, checked && styles.checkboxBoxChecked]}>
                            {checked && <CheckIcon size={13} color="#FFFFFF" />}
                          </View>
                        </Pressable>
                      );
                    })
                  )}
                  <Pressable onPress={() => setActiveModal(null)} style={styles.sheetDoneBtn}>
                    <Text style={[styles.sheetDoneText, isTamil && styles.tamilBold]}>
                      {ns.farmModalDone}
                    </Text>
                  </Pressable>
                </>
              )}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Reset Confirmation Modal */}
      <Modal
        visible={showResetModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowResetModal(false)}
      >
        <View style={styles.dialogBackdrop}>
          <View style={styles.dialogCard}>
            <Text style={[styles.dialogTitle, isTamil && styles.tamilBold]}>
              {ns.resetDialogTitle}
            </Text>
            <Text style={[styles.dialogDesc, isTamil && styles.tamilBody]}>
              {ns.resetDialogDesc}
            </Text>
            <View style={styles.dialogActions}>
              <Pressable onPress={() => setShowResetModal(false)} style={styles.dialogCancelBtn}>
                <Text style={[styles.dialogCancelText, isTamil && styles.tamilBold]}>
                  {ns.resetCancel}
                </Text>
              </Pressable>
              <Pressable onPress={handleConfirmReset} style={styles.dialogConfirmBtn}>
                <Text style={[styles.dialogConfirmText, isTamil && styles.tamilBold]}>
                  {ns.resetConfirm}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Unsaved Changes Modal */}
      <Modal
        visible={showUnsavedModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowUnsavedModal(false)}
      >
        <View style={styles.dialogBackdrop}>
          <View style={styles.dialogCard}>
            <Text style={[styles.dialogTitle, isTamil && styles.tamilBold]}>
              {ns.unsavedTitle}
            </Text>
            <Text style={[styles.dialogDesc, isTamil && styles.tamilBody]}>
              {ns.unsavedDesc}
            </Text>
            <View style={styles.dialogActions}>
              <Pressable onPress={() => setShowUnsavedModal(false)} style={styles.dialogCancelBtn}>
                <Text style={[styles.dialogCancelText, isTamil && styles.tamilBold]}>
                  {ns.unsavedKeepEditing}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  setShowUnsavedModal(false);
                  setDraft(savedPreview);
                  if (router.canGoBack()) router.back();
                  else router.replace('/profile');
                }}
                style={styles.dialogCancelBtn}
              >
                <Text style={[styles.dialogCancelText, isTamil && styles.tamilBold]}>
                  {ns.unsavedDiscard}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  setShowUnsavedModal(false);
                  void handleSavePreview(true);
                }}
                style={styles.dialogConfirmBtn}
              >
                <Text style={[styles.dialogConfirmText, isTamil && styles.tamilBold]}>
                  {ns.unsavedSavePreview}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    width: '100%',
    maxWidth: '100%',
    backgroundColor: '#F7FAF5',
    overflow: 'hidden',
  },
  scroll: {
    flex: 1,
    width: '100%',
  },
  scrollContent: {
    width: '100%',
    maxWidth: '100%',
  },
  body: {
    width: '100%',
    maxWidth: '100%',
    paddingHorizontal: 16,
    paddingTop: 10,
    gap: 14,
  },
  masterCard: {
    width: '100%',
    maxWidth: '100%',
    backgroundColor: '#142A10',
    borderRadius: 18,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  masterIconBox: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: '#EDF6E5',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  masterTextCol: {
    flex: 1,
    minWidth: 0,
  },
  masterTitle: {
    fontFamily: 'Sora_700Bold',
    fontSize: 15.5,
    color: '#FFFFFF',
  },
  masterSubtitle: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 12,
    color: '#D5E7CE',
    marginTop: 2,
    lineHeight: 17,
  },
  sectionHeading: {
    fontFamily: 'Sora_700Bold',
    fontSize: 14.5,
    color: '#142A10',
    marginTop: 2,
    marginBottom: -4,
    paddingHorizontal: 2,
  },
  groupedCard: {
    width: '100%',
    maxWidth: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#DCE8D8',
    paddingHorizontal: 14,
    paddingVertical: 4,
    overflow: 'hidden',
  },
  card: {
    width: '100%',
    maxWidth: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#DCE8D8',
    padding: 14,
    gap: 10,
    overflow: 'hidden',
  },
  disabledSection: {
    opacity: 0.52,
  },
  toggleRow: {
    minHeight: 58,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#EDF6E5',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  rowTextCol: {
    flex: 1,
    minWidth: 0,
  },
  rowTitle: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 14,
    color: '#142A10',
  },
  rowSubtitle: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 12,
    color: '#536052',
    marginTop: 2,
    lineHeight: 16.5,
  },
  divider: {
    height: 1,
    backgroundColor: '#ECF2E9',
  },
  inlineValueWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    maxWidth: 125,
    flexShrink: 0,
  },
  inlineValueText: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 13,
    color: '#164521',
    flexShrink: 1,
  },
  quietBlock: {
    paddingBottom: 6,
  },
  timeRow: {
    flexDirection: 'row',
    gap: 10,
    paddingBottom: 8,
  },
  timeRowStacked: {
    flexDirection: 'column',
  },
  timePill: {
    flex: 1,
    minHeight: 50,
    borderRadius: 12,
    backgroundColor: '#EDF6E5',
    borderWidth: 1,
    borderColor: '#D4E6CA',
    paddingHorizontal: 11,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  timeTextCol: {
    flex: 1,
    minWidth: 0,
  },
  timeLabel: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 11,
    color: '#536052',
  },
  timeValue: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 13.5,
    color: '#142A10',
  },
  scopeRow: {
    flexDirection: 'row',
    gap: 8,
  },
  scopeBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: 12,
    backgroundColor: '#EDF6E5',
    borderWidth: 1,
    borderColor: '#D4E6CA',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  scopeBtnActive: {
    backgroundColor: '#164521',
    borderColor: '#164521',
  },
  scopeBtnText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 13,
    color: '#142A10',
    textAlign: 'center',
  },
  scopeBtnTextActive: {
    color: '#FFFFFF',
  },
  selectedFarmsPill: {
    minHeight: 48,
    borderRadius: 12,
    backgroundColor: '#EDF6E5',
    borderWidth: 1,
    borderColor: '#D4E6CA',
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  selectedFarmsText: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 13,
    color: '#142A10',
  },
  errorBanner: {
    backgroundColor: '#FEF2F2',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#FECACA',
    padding: 12,
  },
  errorBannerText: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 12.5,
    color: '#991B1B',
  },
  saveButton: {
    minHeight: 52,
    borderRadius: 15,
    backgroundColor: '#164521',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 4,
  },
  saveButtonText: {
    fontFamily: 'Sora_700Bold',
    fontSize: 15,
    color: '#FFFFFF',
  },
  resetButton: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    alignSelf: 'center',
    paddingHorizontal: 16,
  },
  resetButtonText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 13.5,
    color: '#164521',
  },
  toastWrap: {
    position: 'absolute',
    left: 16,
    right: 16,
    alignItems: 'center',
  },
  toastCard: {
    backgroundColor: '#142A10',
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    shadowColor: '#0B2615',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 10,
    elevation: 5,
  },
  toastText: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 13,
    color: '#FFFFFF',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(20, 42, 16, 0.42)',
    justifyContent: 'flex-end',
  },
  sheetContainer: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 24,
    maxHeight: '70%',
  },
  sheetHandle: {
    width: 42,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#D4E0D0',
    alignSelf: 'center',
    marginBottom: 12,
  },
  sheetTitle: {
    fontFamily: 'Sora_700Bold',
    fontSize: 16,
    color: '#142A10',
    marginBottom: 10,
  },
  sheetList: {
    maxHeight: 360,
  },
  optionRow: {
    minHeight: 50,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 4,
  },
  optionRowSelected: {
    backgroundColor: '#EDF6E5',
  },
  optionTextCol: {
    flex: 1,
    minWidth: 0,
  },
  optionLabel: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 14,
    color: '#142A10',
  },
  optionLabelSelected: {
    fontFamily: 'Manrope_700Bold',
    color: '#164521',
  },
  optionSubLabel: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 12,
    color: '#536052',
    marginTop: 1,
  },
  optionCheck: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#164521',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxBox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: '#98B094',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxBoxChecked: {
    backgroundColor: '#164521',
    borderColor: '#164521',
  },
  emptyFarmsText: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 13.5,
    color: '#536052',
    textAlign: 'center',
    paddingVertical: 18,
  },
  sheetDoneBtn: {
    minHeight: 48,
    borderRadius: 12,
    backgroundColor: '#164521',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
  },
  sheetDoneText: {
    fontFamily: 'Sora_700Bold',
    fontSize: 14,
    color: '#FFFFFF',
  },
  dialogBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(20, 42, 16, 0.48)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  dialogCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    gap: 10,
  },
  dialogTitle: {
    fontFamily: 'Sora_700Bold',
    fontSize: 16,
    color: '#142A10',
  },
  dialogDesc: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 13.5,
    color: '#536052',
    lineHeight: 20,
  },
  dialogActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 8,
  },
  dialogCancelBtn: {
    minHeight: 48,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: '#EDF6E5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dialogCancelText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 13,
    color: '#142A10',
  },
  dialogConfirmBtn: {
    minHeight: 48,
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: '#164521',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dialogConfirmText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 13,
    color: '#FFFFFF',
  },
  tamilBold: {
    fontFamily: 'NotoSansTamil_700Bold',
  },
  tamilBody: {
    fontFamily: 'NotoSansTamil_500Medium',
  },
});
