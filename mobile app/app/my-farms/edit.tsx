import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  BackHandler,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth, useLanguage } from '../../hooks';
import { useFarm } from '../../context/FarmContext';
import { useEditFarm } from '../../context/EditFarmContext';
import { getUserFarmById } from '../../services/farmService';
import { CROP_CATALOGUE } from '../../data/cropCatalogue';
import { BackArrowIcon } from '../../components/profile/ProfileIcons';
import {
  DropletIcon,
  LocationPinIcon,
} from '../../components/home/HomeIcons';
import {
  CultivatedSproutIcon,
  TotalLandIcon,
} from '../../components/my-farm/MyFarmIcons';
import { SlidersIcon } from '../../components/profile/ProfileIcons';

const HERO_BG = require('../../assets/images/my-farm/my-farm-background.webp');

function EditSectionCard({
  icon,
  title,
  lines,
  editLabel,
  onEdit,
  isTamil,
}: {
  icon: React.ReactNode;
  title: string;
  lines: string[];
  editLabel: string;
  onEdit: () => void;
  isTamil: boolean;
}) {
  return (
    <View style={styles.sectionCard}>
      <View style={styles.sectionHeader}>
        <View style={styles.sectionIconBox}>{icon}</View>
        <Text style={[styles.sectionTitle, isTamil && styles.tamilBold]}>
          {title}
        </Text>
        <Pressable
          onPress={onEdit}
          style={styles.editPill}
          accessibilityRole="button"
        >
          <Text style={[styles.editPillText, isTamil && styles.tamilBold]}>
            {editLabel}
          </Text>
        </Pressable>
      </View>
      <View style={styles.sectionLines}>
        {lines.map((line, idx) => (
          <Text key={idx} style={[styles.sectionLine, isTamil && styles.tamilBody]}>
            {line}
          </Text>
        ))}
      </View>
    </View>
  );
}

export default function EditFarmDetailsScreen() {
  const router = useRouter();
  const { farmId } = useLocalSearchParams<{ farmId?: string }>();
  const insets = useSafeAreaInsets();
  const { session, isAuthenticated, isHydrating } = useAuth();
  const { farms } = useFarm();
  const {
    draft,
    hasUnsavedChanges,
    hasRestoredDraft,
    pendingConflicts,
    beginEditFarm,
    discardEditDraft,
    reloadLatestFromServer,
    resolveFieldConflict,
    saveEditChanges,
  } = useEditFarm();
  const { language, t } = useLanguage();
  const isTamil = language === 'ta';

  const [isLoadingFarm, setIsLoadingFarm] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [isConflict, setIsConflict] = useState(false);
  const [unsavedModalVisible, setUnsavedModalVisible] = useState(false);
  const initializedFarmIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!isHydrating && !isAuthenticated) {
      router.replace('/auth');
    }
  }, [isHydrating, isAuthenticated, router]);

  useEffect(() => {
    if (!isAuthenticated || !farmId) {
      setIsLoadingFarm(false);
      return;
    }
    if (initializedFarmIdRef.current === farmId && draft?.farmId === farmId) {
      setIsLoadingFarm(false);
      return;
    }

    let active = true;
    setIsLoadingFarm(true);

    const localFarm = farms.find((f) => f.farmId === farmId);
    if (localFarm) {
      initializedFarmIdRef.current = farmId;
      beginEditFarm(localFarm).finally(() => {
        if (active) setIsLoadingFarm(false);
      });
    } else if (session) {
      getUserFarmById(session, farmId)
        .then(async (res) => {
          if (!active) return;
          if (res.ok && res.data) {
            initializedFarmIdRef.current = farmId;
            await beginEditFarm(res.data);
          }
        })
        .finally(() => {
          if (active) setIsLoadingFarm(false);
        });
    } else {
      setIsLoadingFarm(false);
    }

    return () => {
      active = false;
    };
  }, [beginEditFarm, draft?.farmId, farmId, farms, isAuthenticated, session]);

  const navigateBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/my-farms');
    }
  }, [router]);

  const handleBackPress = useCallback(() => {
    if (!hasUnsavedChanges) {
      navigateBack();
      return;
    }
    setUnsavedModalVisible(true);
  }, [hasUnsavedChanges, navigateBack]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!hasUnsavedChanges) return false;
      setUnsavedModalVisible(true);
      return true;
    });
    return () => sub.remove();
  }, [hasUnsavedChanges]);

  const handleSaveChanges = async (closeModal = false) => {
    if (isSaving || !hasUnsavedChanges) return;
    setErrorMsg(null);
    setInfoMsg(null);
    setIsConflict(false);
    setIsSaving(true);

    const res = await saveEditChanges();
    setIsSaving(false);

    if (!res.ok) {
      if (closeModal) setUnsavedModalVisible(false);
      if (res.errorType === 'offline') {
        setErrorMsg(t.editFarm.networkRequired);
      } else if (res.errorType === 'allocation_conflict') {
        setErrorMsg(t.editFarm.allocationConflict);
      } else if (res.errorType === 'archived_farm') {
        setErrorMsg(t.editFarm.archivedConflict);
      } else if (res.errorType === 'conflict') {
        setIsConflict(true);
        setErrorMsg(t.editFarm.editConflict);
      } else if (res.errorType === 'invalid_area') {
        setErrorMsg(t.onboarding.landDetailsInvalidAreaError);
      } else {
        setErrorMsg(t.editFarm.saveError);
      }
      return;
    }

    if (closeModal) setUnsavedModalVisible(false);
    Alert.alert(
      t.editFarm.title,
      res.pendingSync ? t.editFarm.offlineSaved : t.editFarm.successToast
    );
    navigateBack();
  };

  const handleReloadLatest = async () => {
    setIsLoadingFarm(true);
    setErrorMsg(null);
    setInfoMsg(null);
    setIsConflict(false);
    const result = await reloadLatestFromServer();
    setIsLoadingFarm(false);
    if (!result.ok) {
      setErrorMsg(t.editFarm.saveError);
      return;
    }
    if (result.conflicts.length === 0 && (result.autoMergedCount > 0 || hasUnsavedChanges)) {
      setInfoMsg(t.editFarm.mergedNotice);
    }
  };

  if (isHydrating || !isAuthenticated || isLoadingFarm) {
    return (
      <View style={styles.center}>
        <StatusBar style="dark" />
        <ActivityIndicator size="large" color="#164521" />
      </View>
    );
  }

  if (!draft || !farmId) {
    return (
      <View style={styles.center}>
        <StatusBar style="dark" />
        <Text style={[styles.emptyTitle, isTamil && styles.tamilBold]}>
          {t.myFarm.emptyTitle}
        </Text>
        <Pressable style={styles.primaryBtn} onPress={() => router.back()}>
          <Text style={[styles.primaryBtnText, isTamil && styles.tamilBold]}>
            {t.common.back}
          </Text>
        </Pressable>
      </View>
    );
  }

  const ed = draft.editable;
  const locationText = ed.farmLocation.selectedLocation
    ? ed.farmLocation.selectedLocation.displayLabel
    : t.addFarm.notAdded;

  const landAreaText = ed.landDetails.areaInput.trim()
    ? `${ed.landDetails.areaInput.trim()} ${ed.landDetails.areaUnit}`
    : t.myFarm.notRecorded;

  const ownershipText = ed.landDetails.ownership
    ? ed.landDetails.ownership.replace(/_/g, ' ')
    : t.addFarm.notAdded;

  const methodText = ed.farmingPreferences.farmingMethod
    ? ed.farmingPreferences.farmingMethod.replace(/_/g, ' ')
    : t.addFarm.notAdded;

  const patternText =
    ed.farmingPreferences.cultivationPatterns.length > 0
      ? ed.farmingPreferences.cultivationPatterns
          .map((p) => p.replace(/_/g, ' '))
          .join(', ')
      : t.addFarm.notAdded;

  const waterSourcesText =
    ed.waterResources.waterSources.length > 0
      ? ed.waterResources.waterSources.map((w) => w.replace(/_/g, ' ')).join(', ')
      : t.addFarm.notAdded;

  const irrigationText =
    ed.waterResources.irrigationMethods.length > 0
      ? ed.waterResources.irrigationMethods.map((m) => m.replace(/_/g, ' ')).join(', ')
      : t.addFarm.notAdded;

  const cropsText =
    ed.cropPreferences.preferredCropIds.length > 0
      ? ed.cropPreferences.preferredCropIds
          .map((id) => {
            const match = CROP_CATALOGUE.find((c) => c.cropId === id);
            return match ? (isTamil ? match.tamilName : match.englishName) : id;
          })
          .join(', ')
      : ed.cropPreferences.needsCropSuggestions
      ? t.onboarding.cpNeedSuggestions
      : t.addFarm.notAdded;

  const livestockText =
    ed.livestockDetails.ownershipStatus === 'no_livestock'
      ? isTamil
        ? 'கால்நடைகள் இல்லை'
        : 'No livestock'
      : ed.livestockDetails.selectedTypes.length > 0
      ? ed.livestockDetails.selectedTypes.join(', ')
      : t.addFarm.notAdded;

  const makeEditRoute = (path: string) =>
    `${path}?mode=edit&farmId=${encodeURIComponent(farmId)}&returnTo=farm-edit` as any;

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom, 20) + 28 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.hero, { paddingTop: Math.max(insets.top, 12) + 8 }]}>
          <Image source={HERO_BG} style={styles.heroBg} contentFit="cover" />
          <LinearGradient
            colors={['rgba(255,255,255,0.9)', 'rgba(255,255,255,0.55)', '#FFFFFF']}
            locations={[0, 0.58, 1]}
            style={styles.heroBg}
          />
          <View style={styles.headerRow}>
            <Pressable
              onPress={handleBackPress}
              style={styles.backBtn}
              accessibilityRole="button"
              accessibilityLabel={t.common.back}
            >
              <BackArrowIcon size={20} color="#142A10" />
            </Pressable>
            <View style={styles.headerTextCol}>
              <Text style={[styles.title, isTamil && styles.tamilBold]}>
                {t.editFarm.title}
              </Text>
              <Text style={[styles.subtitle, isTamil && styles.tamilBody]}>
                {`${ed.farmLocation.farmName} · ${locationText}`}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.body}>
          {hasRestoredDraft ? (
            <View style={styles.noticeBanner}>
              <Text style={[styles.noticeText, isTamil && styles.tamilBody]}>
                {t.editFarm.resumeDraftBanner}
              </Text>
            </View>
          ) : null}

          <EditSectionCard
            icon={<LocationPinIcon size={18} color="#164521" />}
            title={t.addFarm.sectionFarmLocation}
            lines={[ed.farmLocation.farmName || t.addFarm.notAdded, locationText]}
            editLabel={t.addFarm.editSection}
            onEdit={() => router.push(makeEditRoute('/onboarding/farm-location'))}
            isTamil={isTamil}
          />

          <EditSectionCard
            icon={<TotalLandIcon size={18} color="#164521" />}
            title={t.addFarm.sectionLandDetails}
            lines={[landAreaText, ownershipText]}
            editLabel={t.addFarm.editSection}
            onEdit={() => router.push(makeEditRoute('/onboarding/land-details'))}
            isTamil={isTamil}
          />

          <EditSectionCard
            icon={<SlidersIcon size={18} color="#164521" />}
            title={t.addFarm.sectionFarmingMethod}
            lines={[
              `${t.addFarm.sectionFarmingMethod}: ${methodText}`,
              `${t.addFarm.sectionCultivationPattern}: ${patternText}`,
            ]}
            editLabel={t.addFarm.editSection}
            onEdit={() =>
              router.push(makeEditRoute('/onboarding/farming-preferences'))
            }
            isTamil={isTamil}
          />

          <EditSectionCard
            icon={<DropletIcon size={18} color="#2563EB" />}
            title={t.addFarm.sectionWaterSources}
            lines={[
              `${t.addFarm.sectionWaterSources}: ${waterSourcesText}`,
              `${t.addFarm.sectionIrrigation}: ${irrigationText}`,
            ]}
            editLabel={t.addFarm.editSection}
            onEdit={() => router.push(makeEditRoute('/onboarding/water-resources'))}
            isTamil={isTamil}
          />

          <EditSectionCard
            icon={<CultivatedSproutIcon size={18} color="#164521" />}
            title={t.addFarm.sectionCrops}
            lines={[cropsText]}
            editLabel={t.addFarm.editSection}
            onEdit={() => router.push(makeEditRoute('/onboarding/crop-preferences'))}
            isTamil={isTamil}
          />

          <EditSectionCard
            icon={<CultivatedSproutIcon size={18} color="#164521" />}
            title={t.addFarm.sectionLivestock}
            lines={[livestockText]}
            editLabel={t.addFarm.editSection}
            onEdit={() =>
              router.push(makeEditRoute('/onboarding/livestock-details'))
            }
            isTamil={isTamil}
          />

          {infoMsg ? (
            <View style={styles.noticeBanner}>
              <Text style={[styles.noticeText, isTamil && styles.tamilBody]}>
                {infoMsg}
              </Text>
            </View>
          ) : null}

          {pendingConflicts.length > 0 ? (
            <View style={styles.conflictBox}>
              <Text style={[styles.conflictTitle, isTamil && styles.tamilBold]}>
                {t.editFarm.conflictReviewTitle}
              </Text>
              {pendingConflicts.map((conflict) => (
                <View key={conflict.key} style={styles.conflictItem}>
                  <Text style={[styles.conflictSectionLabel, isTamil && styles.tamilBold]}>
                    {conflict.section}
                  </Text>
                  <Text style={[styles.conflictValueText, isTamil && styles.tamilBody]}>
                    {t.editFarm.keepMine}: {conflict.localSummary}
                  </Text>
                  <Text style={[styles.conflictValueText, isTamil && styles.tamilBody]}>
                    {t.editFarm.useLatest}: {conflict.serverSummary}
                  </Text>
                  <View style={styles.conflictBtnRow}>
                    <Pressable
                      style={styles.conflictMineBtn}
                      onPress={() => resolveFieldConflict(conflict.section, 'local')}
                    >
                      <Text style={[styles.conflictMineText, isTamil && styles.tamilBold]}>
                        {t.editFarm.keepMine}
                      </Text>
                    </Pressable>
                    <Pressable
                      style={styles.conflictServerBtn}
                      onPress={() => resolveFieldConflict(conflict.section, 'server')}
                    >
                      <Text style={[styles.conflictServerText, isTamil && styles.tamilBold]}>
                        {t.editFarm.useLatest}
                      </Text>
                    </Pressable>
                  </View>
                </View>
              ))}
            </View>
          ) : null}

          {errorMsg ? (
            <View style={styles.errorBox}>
              <Text style={[styles.errorText, isTamil && styles.tamilBody]}>
                {errorMsg}
              </Text>
              {isConflict ? (
                <Pressable style={styles.reloadBtn} onPress={handleReloadLatest}>
                  <Text style={[styles.reloadBtnText, isTamil && styles.tamilBold]}>
                    {t.editFarm.reloadFarm}
                  </Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}

          <Pressable
            style={[
              styles.primaryBtn,
              (!hasUnsavedChanges || isSaving || pendingConflicts.length > 0) &&
                styles.primaryBtnDisabled,
            ]}
            onPress={() => handleSaveChanges(false)}
            disabled={!hasUnsavedChanges || isSaving || pendingConflicts.length > 0}
          >
            {isSaving ? (
              <View style={styles.busyRow}>
                <ActivityIndicator size="small" color="#FFFFFF" />
                <Text style={[styles.primaryBtnText, isTamil && styles.tamilBold]}>
                  {t.editFarm.savingChanges}
                </Text>
              </View>
            ) : (
              <Text style={[styles.primaryBtnText, isTamil && styles.tamilBold]}>
                {t.editFarm.saveChanges}
              </Text>
            )}
          </Pressable>

          <Pressable
            style={styles.cancelBtn}
            onPress={handleBackPress}
            disabled={isSaving}
          >
            <Text style={[styles.cancelBtnText, isTamil && styles.tamilBold]}>
              {t.profile.editProfileCancel}
            </Text>
          </Pressable>
        </View>
      </ScrollView>

      <Modal
        visible={unsavedModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setUnsavedModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={[styles.modalTitle, isTamil && styles.tamilBold]}>
              {t.editFarm.unsavedTitle}
            </Text>
            <Text style={[styles.modalSub, isTamil && styles.tamilBody]}>
              {t.editFarm.unsavedMessage}
            </Text>

            <Pressable
              style={styles.modalPrimaryBtn}
              disabled={isSaving}
              onPress={() => handleSaveChanges(true)}
            >
              <Text style={[styles.modalPrimaryText, isTamil && styles.tamilBold]}>
                {isTamil ? 'மாற்றங்களைச் சேமித்து வெளியேறு' : 'Save Changes & Exit'}
              </Text>
            </Pressable>

            <Pressable
              style={styles.modalSecondaryBtn}
              disabled={isSaving}
              onPress={() => {
                setUnsavedModalVisible(false);
                navigateBack();
              }}
            >
              <Text style={[styles.modalSecondaryText, isTamil && styles.tamilBold]}>
                {t.editFarm.saveDraftExit}
              </Text>
            </Pressable>

            <Pressable
              style={styles.modalDangerBtn}
              disabled={isSaving}
              onPress={async () => {
                await discardEditDraft();
                setUnsavedModalVisible(false);
                navigateBack();
              }}
            >
              <Text style={[styles.modalDangerText, isTamil && styles.tamilBold]}>
                {t.editFarm.discardChanges}
              </Text>
            </Pressable>

            <Pressable
              style={styles.modalCancelBtn}
              disabled={isSaving}
              onPress={() => setUnsavedModalVisible(false)}
            >
              <Text style={[styles.modalCancelText, isTamil && styles.tamilBold]}>
                {t.editFarm.continueEditing}
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF' },
  center: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 14,
  },
  emptyTitle: { fontFamily: 'Sora_700Bold', fontSize: 17, color: '#142A10' },
  scroll: { flex: 1, backgroundColor: '#FFFFFF' },
  scrollContent: { backgroundColor: '#FFFFFF' },
  hero: { paddingHorizontal: 16, paddingBottom: 22, position: 'relative' },
  heroBg: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  headerRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.94)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTextCol: { flex: 1, minWidth: 0, gap: 2 },
  title: { fontFamily: 'Sora_800ExtraBold', fontSize: 24, color: '#142A10' },
  subtitle: { fontFamily: 'Manrope_500Medium', fontSize: 13.5, color: '#536052' },
  body: { paddingHorizontal: 16, gap: 12 },
  noticeBanner: {
    backgroundColor: '#EDF6E5',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  noticeText: { fontFamily: 'Manrope_600SemiBold', fontSize: 12.5, color: '#164521' },
  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#DCE8D6',
    padding: 14,
    gap: 8,
  },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  sectionIconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#EDF6E5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: {
    fontFamily: 'Sora_700Bold',
    fontSize: 14.5,
    color: '#142A10',
    flex: 1,
    minWidth: 0,
  },
  editPill: {
    backgroundColor: '#EDF6E5',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
    minHeight: 34,
    justifyContent: 'center',
  },
  editPillText: { fontFamily: 'Manrope_700Bold', fontSize: 12, color: '#164521' },
  sectionLines: { gap: 2, paddingLeft: 44 },
  sectionLine: { fontFamily: 'Manrope_500Medium', fontSize: 13, color: '#536052' },
  errorBox: { backgroundColor: '#FFF0F0', borderRadius: 14, padding: 12, gap: 8 },
  errorText: { fontFamily: 'Manrope_600SemiBold', fontSize: 13, color: '#C62828' },
  reloadBtn: {
    alignSelf: 'flex-start',
    backgroundColor: '#164521',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  reloadBtnText: { fontFamily: 'Manrope_700Bold', fontSize: 12.5, color: '#FFFFFF' },
  primaryBtn: {
    backgroundColor: '#164521',
    borderRadius: 999,
    minHeight: 54,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    marginTop: 4,
  },
  primaryBtnDisabled: { opacity: 0.48 },
  primaryBtnText: { fontFamily: 'Manrope_700Bold', fontSize: 15.5, color: '#FFFFFF' },
  busyRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cancelBtn: {
    backgroundColor: '#EDF6E5',
    borderRadius: 999,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: { fontFamily: 'Manrope_700Bold', fontSize: 14.5, color: '#164521' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(10, 24, 12, 0.48)',
    justifyContent: 'center',
    padding: 22,
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 18,
    gap: 10,
  },
  modalTitle: { fontFamily: 'Sora_700Bold', fontSize: 17, color: '#142A10' },
  modalSub: { fontFamily: 'Manrope_500Medium', fontSize: 13.5, color: '#536052', marginBottom: 4 },
  modalPrimaryBtn: {
    backgroundColor: '#164521',
    borderRadius: 999,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  modalPrimaryText: { fontFamily: 'Manrope_700Bold', fontSize: 14, color: '#FFFFFF' },
  modalSecondaryBtn: {
    backgroundColor: '#EDF6E5',
    borderRadius: 999,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  modalSecondaryText: { fontFamily: 'Manrope_700Bold', fontSize: 14, color: '#164521' },
  modalDangerBtn: {
    backgroundColor: '#FDECEA',
    borderRadius: 999,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  modalDangerText: { fontFamily: 'Manrope_700Bold', fontSize: 14, color: '#9B2C2C' },
  modalCancelBtn: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCancelText: { fontFamily: 'Manrope_600SemiBold', fontSize: 13.5, color: '#536052' },
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
  tamilBody: { fontFamily: 'NotoSansTamil_500Medium' },
  conflictBox: {
    backgroundColor: '#FFFBEB',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#FDE68A',
    gap: 10,
  },
  conflictTitle: { fontFamily: 'Sora_700Bold', fontSize: 14, color: '#92400E' },
  conflictItem: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: '#FCD34D',
    gap: 6,
  },
  conflictSectionLabel: { fontFamily: 'Manrope_700Bold', fontSize: 12.5, color: '#142A10' },
  conflictValueText: { fontFamily: 'Manrope_500Medium', fontSize: 12, color: '#536052' },
  conflictBtnRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
  conflictMineBtn: {
    flex: 1,
    backgroundColor: '#164521',
    borderRadius: 999,
    minHeight: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  conflictMineText: { fontFamily: 'Manrope_700Bold', fontSize: 12, color: '#FFFFFF' },
  conflictServerBtn: {
    flex: 1,
    backgroundColor: '#EDF6E5',
    borderRadius: 999,
    minHeight: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  conflictServerText: { fontFamily: 'Manrope_700Bold', fontSize: 12, color: '#164521' },
});
