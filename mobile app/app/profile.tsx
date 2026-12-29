import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import Constants from 'expo-constants';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth, useLanguage } from '../hooks';
import { useFarm } from '../context/FarmContext';
import { useFarmWeather } from '../hooks/useFarmWeather';
import { useOnboarding } from '../context/OnboardingContext';
import { updateUserPersonalDetails } from '../services/profileService';
import { unregisterPushOnSignOut } from '../services/expoPushService';
import { resolveProfileImageUrl } from '../services/profilePhotoService';
import { reverseGeocodeWithMapTiler } from '../services/location/geocodingService';
import { FarmSelectorModal } from '../components/home/FarmSelectorModal';
import { ProfilePhotoModal } from '../components/profile/ProfilePhotoModal';
import { UpdateAvailableModal } from '../components/UpdateAvailableModal';
import {
  applyReadyOtaUpdate,
  checkForAppUpdates,
  getInstalledAppInfo,
  openTrustedReleaseDownload,
  type AppUpdateCheckResult,
} from '../services/appUpdateService';
import { BellIcon, CheckCircleIcon } from '../components/home/HomeIcons';
import {
  FarmerProfileCard,
  FeatureTileCard,
  PreferenceTile,
  ProfileHeader,
  ProfileSummaryCards,
  SettingsGroupCard,
  SettingsRow,
  SettingsSection,
  SignOutButton,
} from '../components/profile/ProfileComponents';
import {
  CloudSyncIcon,
  DatabaseStorageIcon,
  FarmFieldIcon,
  FeedbackMessageIcon,
  GlobeLanguageIcon,
  HelpCircleIcon,
  InfoCircleIcon,
  LockPrivacyIcon,
  MicVoiceIcon,
  ShieldSecurityIcon,
  SlidersIcon,
  UnitsRulerIcon,
  WifiUsageIcon,
} from '../components/profile/ProfileIcons';

interface InfoModalState {
  title: string;
  body: string[];
}

function formatExperienceLabel(
  raw: string | undefined,
  t: ReturnType<typeof useLanguage>['t']
): string {
  const normalized = (raw || '').trim().toLowerCase();
  switch (normalized) {
    case 'new_to_farming':
    case 'new':
      return t.profile.expNew;
    case 'less_than_5_years':
    case 'beginner':
      return t.profile.expBeginner;
    case 'five_to_ten_years':
    case 'experienced':
      return t.profile.expExperienced;
    case 'more_than_ten_years':
    case 'senior':
      return t.profile.expSenior;
    default:
      return t.profile.notAvailable;
  }
}

function deriveTimestampFromObjectId(id: string | undefined): Date | null {
  if (!id || !/^[a-fA-F0-9]{24}$/.test(id)) return null;
  const seconds = parseInt(id.slice(0, 8), 16);
  if (!Number.isFinite(seconds) || seconds <= 0) return null;
  const date = new Date(seconds * 1000);
  return Number.isNaN(date.getTime()) ? null : date;
}

function formatMemberSince(
  iso: string | undefined,
  userId: string | undefined,
  language: 'en' | 'ta',
  fallback: string
): string {
  const parsed = iso ? new Date(iso) : deriveTimestampFromObjectId(userId);
  if (!parsed || Number.isNaN(parsed.getTime())) return fallback;
  try {
    return parsed.toLocaleDateString(language === 'ta' ? 'ta-IN' : 'en-IN', {
      month: language === 'ta' ? 'long' : 'short',
      year: 'numeric',
    });
  } catch {
    return fallback;
  }
}

export default function ProfileSettingsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { session, isAuthenticated, isHydrating, refreshProfile, signOut } = useAuth();
  const { language, persistLanguage, t } = useLanguage();
  const { farms, activeFarm, activeFarmId, selectFarm } = useFarmWeather();
  const { defaultFarmId } = useFarm();
  const { draft } = useOnboarding();

  const isTamil = language === 'ta';
  const useTwoColTiles = width >= 320;
  const useTwoColFarmCards = width >= 360;

  const [editModalVisible, setEditModalVisible] = useState(false);
  const [editName, setEditName] = useState('');
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [signOutModalVisible, setSignOutModalVisible] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  const [languageModalVisible, setLanguageModalVisible] = useState(false);
  const [farmModalVisible, setFarmModalVisible] = useState(false);
  const [photoModalVisible, setPhotoModalVisible] = useState(false);
  const [infoModal, setInfoModal] = useState<InfoModalState | null>(null);
  const [reverseGeocodedPlace, setReverseGeocodedPlace] = useState<string | null>(null);
  const [isCheckingUpdate, setIsCheckingUpdate] = useState(false);
  const [updateCheckResult, setUpdateCheckResult] = useState<AppUpdateCheckResult | null>(null);
  const [updateModalVisible, setUpdateModalVisible] = useState(false);
  const [isApplyingUpdate, setIsApplyingUpdate] = useState(false);
  const [updateModalError, setUpdateModalError] = useState<string | null>(null);

  const installedInfo = useMemo(() => getInstalledAppInfo(), []);

  const handleManualUpdateCheck = async () => {
    if (isCheckingUpdate) return;
    setIsCheckingUpdate(true);
    setUpdateModalError(null);
    try {
      const res = await checkForAppUpdates({ force: true });
      setUpdateCheckResult(res);
      if (
        res.status === 'checked' &&
        (res.kind === 'apk_required' || res.kind === 'apk_optional' || res.kind === 'ota_ready')
      ) {
        setUpdateModalVisible(true);
      }
    } finally {
      setIsCheckingUpdate(false);
    }
  };

  const handleProfileUpdateNow = async () => {
    if (!updateCheckResult) return;
    setUpdateModalError(null);
    setIsApplyingUpdate(true);
    try {
      if (updateCheckResult.kind === 'ota_ready') {
        const applied = await applyReadyOtaUpdate();
        if (!applied) setUpdateModalError(t.profile.updateOpenFailed);
        return;
      }
      if (updateCheckResult.metadata?.downloadUrl) {
        const opened = await openTrustedReleaseDownload(updateCheckResult.metadata.downloadUrl);
        if (!opened) {
          setUpdateModalError(t.profile.updateOpenFailed);
        } else if (updateCheckResult.kind === 'apk_optional') {
          setUpdateModalVisible(false);
        }
      }
    } finally {
      setIsApplyingUpdate(false);
    }
  };

  const appUpdatesSubtitle = useMemo(() => {
    if (isCheckingUpdate) return t.profile.appUpdatesChecking;
    if (!updateCheckResult) {
      return `${t.profile.aboutVersionLabel} ${installedInfo.appVersion} (${installedInfo.versionCode})`;
    }
    if (updateCheckResult.status === 'offline') return t.profile.appUpdatesOfflineDesc;
    if (updateCheckResult.status === 'unavailable' || updateCheckResult.status === 'error') {
      return t.profile.appUpdatesUnavailableDesc;
    }
    if (updateCheckResult.kind === 'ota_ready') return t.profile.appUpdatesOtaReadyStatus;
    if (updateCheckResult.kind === 'apk_optional' || updateCheckResult.kind === 'apk_required') {
      return `${t.profile.appUpdatesAvailableDesc} (v${updateCheckResult.metadata?.latestVersion ?? ''})`;
    }
    return `${t.profile.appUpdatesUpToDate} · v${installedInfo.appVersion}`;
  }, [isCheckingUpdate, updateCheckResult, installedInfo, t]);

  useEffect(() => {
    if (!isHydrating && !isAuthenticated) {
      router.replace('/auth');
    }
  }, [isHydrating, isAuthenticated, router]);

  const appVersion = Constants.expoConfig?.version || '1.0.0';

  const farmerName = (session?.user?.name || 'Farmer').trim();
  const farmerPhone = session?.user?.phone?.trim() || t.profile.phoneNotAdded;
  const farmerEmail = session?.user?.email || '';
  const avatarUri = resolveProfileImageUrl(session?.user?.profile_img);

  const experienceValue = formatExperienceLabel(
    draft?.farmingExperience || session?.user?.farmingExperience || undefined,
    t
  );
  const memberSinceValue = formatMemberSince(
    session?.user?.createdAt,
    session?.user?.id,
    language,
    t.profile.notAvailable
  );

  const directFarmLocationLabel = useMemo(() => {
    if (!activeFarm) return null;
    const admin = activeFarm.administrativeLocation;
    const village = isTamil
      ? admin?.villageNameTa || admin?.villageName || activeFarm.village || admin?.unlistedLocality
      : activeFarm.village || admin?.villageName || admin?.unlistedLocality;
    const taluk = isTamil
      ? admin?.talukNameTa || admin?.talukName || activeFarm.taluk
      : activeFarm.taluk || admin?.talukName;
    const district = isTamil
      ? admin?.districtNameTa || admin?.districtName || activeFarm.district
      : activeFarm.district || admin?.districtName;

    const primaryPart = village || taluk || '';
    const parts = Array.from(
      new Set([primaryPart, district].map((p) => (p || '').trim()).filter(Boolean))
    );
    return parts.length > 0 ? parts.join(', ') : null;
  }, [activeFarm, isTamil]);

  useEffect(() => {
    setReverseGeocodedPlace(null);
    if (
      !activeFarm ||
      directFarmLocationLabel ||
      typeof activeFarm.latitude !== 'number' ||
      typeof activeFarm.longitude !== 'number'
    ) {
      return;
    }

    const controller = new AbortController();
    reverseGeocodeWithMapTiler(
      activeFarm.latitude,
      activeFarm.longitude,
      controller.signal
    ).then((label) => {
      if (!controller.signal.aborted && label) {
        setReverseGeocodedPlace(label);
      }
    });

    return () => {
      controller.abort();
    };
  }, [activeFarm, directFarmLocationLabel]);

  const primaryFarmSummary = useMemo(() => {
    if (!activeFarm) {
      return {
        label: t.profile.primaryFarmLabel,
        value: t.profile.notAvailable,
        subValue: undefined,
      };
    }
    return {
      label:
        activeFarm.farmId === defaultFarmId
          ? t.profile.primaryFarmLabel
          : t.profile.activeFarmLabel,
      value: activeFarm.name,
      subValue:
        directFarmLocationLabel ||
        reverseGeocodedPlace ||
        t.home.locationNotAdded,
    };
  }, [activeFarm, defaultFarmId, directFarmLocationLabel, reverseGeocodedPlace, t]);

  const handleOpenEditProfile = () => {
    setEditName(farmerName);
    setEditError(null);
    setEditModalVisible(true);
  };

  const handleSaveProfile = async () => {
    if (!session) return;
    const trimmed = editName.trim();
    if (!trimmed) {
      setEditError(t.profile.editProfileError);
      return;
    }

    setIsSavingProfile(true);
    setEditError(null);
    try {
      const res = await updateUserPersonalDetails(session, { name: trimmed });
      if (!res.ok) {
        setEditError(t.profile.editProfileError);
        return;
      }
      await refreshProfile();
      setEditModalVisible(false);
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleEditPhoto = () => {
    setPhotoModalVisible(true);
  };

  const handleOpenFarmPreferences = () => {
    router.push('/profile/farm-preferences' as any);
  };

  const openPreparedDestination = (title: string, items: string[]) => {
    setInfoModal({
      title,
      body: [t.profile.futureSettingPrefix, ...items],
    });
  };

  const handleSignOutPress = () => {
    setSignOutModalVisible(true);
  };

  const handleConfirmSignOut = async () => {
    if (isSigningOut) return;
    setIsSigningOut(true);
    try {
      if (session) {
        await unregisterPushOnSignOut(session).catch(() => {});
      }
      await signOut();
      setSignOutModalVisible(false);
      router.replace('/auth');
    } finally {
      setIsSigningOut(false);
    }
  };

  if (isHydrating || !isAuthenticated) {
    return (
      <View style={styles.loadingScreen}>
        <StatusBar style="dark" />
        <ActivityIndicator size="large" color="#164521" />
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom, 20) + 24 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <ProfileHeader
          title={t.profile.screenTitle}
          subtitle={t.profile.screenSubtitle}
          onBack={() => {
            if (router.canGoBack()) router.back();
            else router.replace('/home');
          }}
          isTamil={isTamil}
        />

        <View style={styles.body}>
          <FarmerProfileCard
            name={farmerName}
            identityLabel={t.profile.farmerIdentityLabel}
            phone={farmerPhone}
            email={farmerEmail}
            avatarUri={avatarUri}
            editButtonLabel={t.profile.editProfileButton}
            onEditPhoto={handleEditPhoto}
            onEditProfile={handleOpenEditProfile}
            isTamil={isTamil}
          />

          <ProfileSummaryCards
            isTamil={isTamil}
            items={[
              {
                icon: 'experience',
                label: t.profile.expLabel,
                value: experienceValue,
              },
              {
                icon: 'member',
                label: t.profile.memberSinceLabel,
                value: memberSinceValue,
              },
              {
                icon: 'farm',
                label: primaryFarmSummary.label,
                value: primaryFarmSummary.value,
                subValue: primaryFarmSummary.subValue,
              },
            ]}
          />

          <View style={[styles.gridRow, !useTwoColFarmCards && styles.stackCol]}>
            <FeatureTileCard
              icon={<FarmFieldIcon size={20} color="#164521" />}
              title={t.profile.manageFarmsTitle}
              subtitle={t.profile.manageFarmsDesc}
              onPress={() => router.push('/my-farms')}
              isTamil={isTamil}
            />
            <FeatureTileCard
              icon={<SlidersIcon size={20} color="#164521" />}
              title={t.profile.farmPrefsTitle}
              subtitle={t.profile.farmPrefsDesc}
              onPress={handleOpenFarmPreferences}
              isTamil={isTamil}
            />
          </View>

          <SettingsSection title={t.profile.sectionAppPrefs} isTamil={isTamil}>
            <View style={[styles.gridRow, !useTwoColTiles && styles.stackCol]}>
              <PreferenceTile
                icon={<GlobeLanguageIcon size={21} color="#164521" />}
                title={t.profile.appLanguageTitle}
                subtitle={isTamil ? t.profile.languageTamil : t.profile.languageEnglish}
                onPress={() => setLanguageModalVisible(true)}
                isTamil={isTamil}
              />
              <PreferenceTile
                icon={<BellIcon size={21} color="#164521" />}
                title={t.profile.notificationsTitle}
                subtitle={t.profile.futureSettingBadge}
                onPress={() => router.push('/profile/notifications' as any)}
                isTamil={isTamil}
              />
            </View>
            <View style={[styles.gridRow, !useTwoColTiles && styles.stackCol]}>
              <PreferenceTile
                icon={<MicVoiceIcon size={21} color="#164521" />}
                title={t.profile.voiceAssistantTitle}
                subtitle={t.profile.futureSettingBadge}
                onPress={() =>
                  openPreparedDestination(t.profile.voiceAssistantTitle, [
                    '• Preferred voice language',
                    '• Speech input preferences',
                    '• Voice response preferences',
                  ])
                }
                isTamil={isTamil}
              />
              <PreferenceTile
                icon={<UnitsRulerIcon size={21} color="#164521" />}
                title={t.profile.unitsFormatTitle}
                subtitle={t.profile.futureSettingBadge}
                onPress={() => router.push('/profile/units-format' as any)}
                isTamil={isTamil}
              />
            </View>
          </SettingsSection>

          <SettingsSection title={t.profile.sectionDataConnectivity} isTamil={isTamil}>
            <SettingsGroupCard>
              <SettingsRow
                icon={<CloudSyncIcon size={20} color="#164521" />}
                title={t.profile.syncSettingsTitle}
                subtitle={t.profile.syncSettingsDesc}
                onPress={() => router.push('/profile/sync-settings' as any)}
                isTamil={isTamil}
              />
              <SettingsRow
                icon={<DatabaseStorageIcon size={20} color="#164521" />}
                title={t.profile.offlineStorageTitle}
                subtitle={t.profile.offlineStorageDesc}
                onPress={() => router.push('/profile/offline-storage' as any)}
                isTamil={isTamil}
              />
              <SettingsRow
                icon={<WifiUsageIcon size={20} color="#164521" />}
                title={t.profile.dataUsageTitle}
                subtitle={t.profile.dataUsageDesc}
                showDivider={false}
                onPress={() => router.push('/profile/data-usage' as any)}
                isTamil={isTamil}
              />
            </SettingsGroupCard>
          </SettingsSection>

          <SettingsSection title={t.profile.sectionAccountSecurity} isTamil={isTamil}>
            <SettingsGroupCard>
              <SettingsRow
                icon={<ShieldSecurityIcon size={20} color="#164521" />}
                title={t.profile.accountSecurityTitle}
                subtitle={t.profile.accountSecurityDesc}
                onPress={() => router.push('/profile/account-security' as any)}
                isTamil={isTamil}
              />
              <SettingsRow
                icon={<LockPrivacyIcon size={20} color="#164521" />}
                title={t.profile.privacyDataTitle}
                subtitle={t.profile.privacyDataDesc}
                showDivider={false}
                onPress={() => router.push('/profile/privacy-data')}
                isTamil={isTamil}
              />
            </SettingsGroupCard>
          </SettingsSection>

          <SettingsSection title={t.profile.sectionAppUpdates} isTamil={isTamil}>
            <SettingsGroupCard>
              <SettingsRow
                icon={<CloudSyncIcon size={20} color="#164521" />}
                title={t.profile.appUpdatesTitle}
                subtitle={appUpdatesSubtitle}
                showDivider={false}
                onPress={() => void handleManualUpdateCheck()}
                isTamil={isTamil}
              />
            </SettingsGroupCard>
          </SettingsSection>

          <SettingsSection title={t.profile.sectionHelpSupport} isTamil={isTamil}>
            <SettingsGroupCard>
              <SettingsRow
                icon={<HelpCircleIcon size={20} color="#164521" />}
                title={t.profile.helpCenterTitle}
                subtitle={t.profile.helpCenterDesc}
                onPress={() => router.push('/profile/help-center')}
                isTamil={isTamil}
              />
              <SettingsRow
                icon={<FeedbackMessageIcon size={20} color="#164521" />}
                title={t.profile.feedbackTitle}
                subtitle={t.profile.feedbackDesc}
                onPress={() => router.push('/profile/feedback')}
                isTamil={isTamil}
              />
              <SettingsRow
                icon={<InfoCircleIcon size={20} color="#164521" />}
                title={t.profile.aboutTitle}
                subtitle={`${t.profile.aboutVersionLabel} ${appVersion}`}
                showDivider={false}
                onPress={() => router.push('/profile/about')}
                isTamil={isTamil}
              />
            </SettingsGroupCard>
          </SettingsSection>

          <SignOutButton
            label={t.profile.signOutButton}
            onPress={handleSignOutPress}
            isTamil={isTamil}
          />
        </View>
      </ScrollView>

      {/* Sign Out Confirmation Modal (cross-platform for Web + Native) */}
      <UpdateAvailableModal
        visible={updateModalVisible}
        kind={updateCheckResult?.kind ?? 'up_to_date'}
        metadata={updateCheckResult?.metadata}
        currentVersion={installedInfo.appVersion}
        isApplying={isApplyingUpdate}
        errorMessage={updateModalError}
        onUpdateNow={() => void handleProfileUpdateNow()}
        onRemindLater={() => setUpdateModalVisible(false)}
        onRetry={() => void handleProfileUpdateNow()}
      />
      <Modal
        visible={signOutModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!isSigningOut) setSignOutModalVisible(false);
        }}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => {
            if (!isSigningOut) setSignOutModalVisible(false);
          }}
        >
          <Pressable style={styles.modalCard} onPress={() => {}}>
            <Text style={[styles.modalTitle, isTamil && styles.tamilBold]}>
              {t.profile.signOutConfirmTitle}
            </Text>
            <Text style={[styles.modalBodyText, isTamil && styles.tamilBody]}>
              {t.profile.signOutConfirmMessage}
            </Text>
            <View style={styles.modalActions}>
              <Pressable
                style={styles.cancelBtn}
                onPress={() => setSignOutModalVisible(false)}
                disabled={isSigningOut}
              >
                <Text style={[styles.cancelBtnText, isTamil && styles.tamilBold]}>
                  {t.profile.editProfileCancel}
                </Text>
              </Pressable>
              <Pressable
                style={styles.dangerBtn}
                onPress={handleConfirmSignOut}
                disabled={isSigningOut}
              >
                {isSigningOut ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={[styles.saveBtnText, isTamil && styles.tamilBold]}>
                    {t.profile.signOutConfirmAction}
                  </Text>
                )}
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Edit Profile Name Modal */}
      <Modal
        visible={editModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setEditModalVisible(false)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setEditModalVisible(false)}
        >
          <Pressable style={styles.modalCard} onPress={() => {}}>
            <Text style={[styles.modalTitle, isTamil && styles.tamilBold]}>
              {t.profile.editProfileTitle}
            </Text>
            <Text style={[styles.inputLabel, isTamil && styles.tamilSemiBold]}>
              {t.profile.editProfileNameLabel}
            </Text>
            <TextInput
              value={editName}
              onChangeText={setEditName}
              style={styles.textInput}
              placeholder={t.onboarding.fullNamePlaceholder}
              placeholderTextColor="#8B9889"
            />
            {editError ? <Text style={styles.errorText}>{editError}</Text> : null}
            <View style={styles.modalActions}>
              <Pressable
                style={styles.cancelBtn}
                onPress={() => setEditModalVisible(false)}
              >
                <Text style={[styles.cancelBtnText, isTamil && styles.tamilBold]}>
                  {t.profile.editProfileCancel}
                </Text>
              </Pressable>
              <Pressable
                style={styles.saveBtn}
                onPress={handleSaveProfile}
                disabled={isSavingProfile}
              >
                {isSavingProfile ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={[styles.saveBtnText, isTamil && styles.tamilBold]}>
                    {t.profile.editProfileSave}
                  </Text>
                )}
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* App Language Modal */}
      <Modal
        visible={languageModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setLanguageModalVisible(false)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setLanguageModalVisible(false)}
        >
          <Pressable style={styles.modalCard} onPress={() => {}}>
            <Text style={[styles.modalTitle, isTamil && styles.tamilBold]}>
              {t.profile.languageModalTitle}
            </Text>
            <Pressable
              style={[styles.langOption, language === 'en' && styles.langOptionActive]}
              onPress={async () => {
                await persistLanguage('en');
                setLanguageModalVisible(false);
              }}
            >
              <Text style={styles.langOptionText}>{t.profile.languageEnglish}</Text>
              {language === 'en' ? <CheckCircleIcon size={20} color="#164521" /> : null}
            </Pressable>
            <Pressable
              style={[styles.langOption, language === 'ta' && styles.langOptionActive]}
              onPress={async () => {
                await persistLanguage('ta');
                setLanguageModalVisible(false);
              }}
            >
              <Text style={[styles.langOptionText, styles.tamilBold]}>
                {t.profile.languageTamil}
              </Text>
              {language === 'ta' ? <CheckCircleIcon size={20} color="#164521" /> : null}
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Info / Prepared Destination Modal */}
      <Modal
        visible={Boolean(infoModal)}
        transparent
        animationType="fade"
        onRequestClose={() => setInfoModal(null)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setInfoModal(null)}>
          <Pressable style={styles.modalCard} onPress={() => {}}>
            <Text style={[styles.modalTitle, isTamil && styles.tamilBold]}>
              {infoModal?.title || ''}
            </Text>
            <View style={styles.modalBodyList}>
              {infoModal?.body.map((line, i) => (
                <Text key={i} style={[styles.modalBodyText, isTamil && styles.tamilBody]}>
                  {line}
                </Text>
              ))}
            </View>
            <Pressable style={styles.saveBtn} onPress={() => setInfoModal(null)}>
              <Text style={[styles.saveBtnText, isTamil && styles.tamilBold]}>
                {t.home.aiPlaceholderClose}
              </Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>

      <FarmSelectorModal
        visible={farmModalVisible}
        farms={farms}
        activeFarmId={activeFarmId}
        onSelectFarm={selectFarm}
        onAddFarm={() => router.push('/onboarding/farm-location')}
        onClose={() => setFarmModalVisible(false)}
      />

      <ProfilePhotoModal
        visible={photoModalVisible}
        session={session}
        farmerName={farmerName}
        currentPhotoUri={avatarUri}
        onClose={() => setPhotoModalVisible(false)}
        onPhotoUpdated={refreshProfile}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  loadingScreen: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  scrollContent: {
    backgroundColor: '#FFFFFF',
  },
  body: {
    paddingHorizontal: 16,
    gap: 16,
  },
  gridRow: {
    flexDirection: 'row',
    gap: 10,
  },
  stackCol: {
    flexDirection: 'column',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(11, 38, 21, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#D8E4D2',
    padding: 20,
    gap: 12,
  },
  modalTitle: {
    fontFamily: 'Sora_700Bold',
    fontSize: 18,
    color: '#142A10',
  },
  modalBodyList: {
    gap: 6,
  },
  modalBodyText: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 13.5,
    lineHeight: 20,
    color: '#536052',
  },
  inputLabel: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 13,
    color: '#536052',
  },
  textInput: {
    borderWidth: 1,
    borderColor: '#D8E4D2',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 15,
    color: '#142A10',
    backgroundColor: '#F9FCF7',
  },
  errorText: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 12.5,
    color: '#C62828',
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 4,
  },
  cancelBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: '#EDF6E5',
  },
  cancelBtnText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 13.5,
    color: '#164521',
  },
  saveBtn: {
    alignSelf: 'flex-end',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: '#164521',
  },
  saveBtnText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 13.5,
    color: '#FFFFFF',
  },
  langOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 13,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#D8E4D2',
  },
  langOptionActive: {
    backgroundColor: '#EDF6E5',
    borderColor: '#164521',
  },
  langOptionText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 15,
    color: '#142A10',
  },
  tamilBold: {
    fontFamily: 'NotoSansTamil_700Bold',
  },
  tamilSemiBold: {
    fontFamily: 'NotoSansTamil_600SemiBold',
  },
  tamilBody: {
    fontFamily: 'NotoSansTamil_500Medium',
  },
  dangerBtn: {
    flex: 1,
    minHeight: 46,
    borderRadius: 14,
    backgroundColor: '#C53030',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
