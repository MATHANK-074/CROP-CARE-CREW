import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth, useLanguage } from '../hooks';
import { useFarm } from '../context/FarmContext';
import { useUnitsFormat } from '../context/UnitsFormatContext';
import { useAddFarm } from '../context/AddFarmContext';
import { toStandardizedAcres } from '../services/location/landAreaService';
import { resolveProfileImageUrl } from '../services/profilePhotoService';
import { FarmCoverPhotoModal } from '../components/my-farms/FarmCoverPhotoModal';
import {
  FarmListCard,
  MyFarmsHeroHeader,
  MyFarmsSummaryRow,
} from '../components/my-farms/MyFarmsComponents';
import type { FarmRecord } from '../types/location';

function formatFarmLocation(
  farm: FarmRecord,
  isTamil: boolean,
  t: ReturnType<typeof useLanguage>['t']
): string {
  const admin = farm.administrativeLocation;
  const village = isTamil
    ? admin?.villageNameTa || admin?.villageName || farm.village || admin?.unlistedLocality
    : farm.village || admin?.villageName || admin?.unlistedLocality;
  const taluk = isTamil
    ? admin?.talukNameTa || admin?.talukName || farm.taluk
    : farm.taluk || admin?.talukName;
  const district = isTamil
    ? admin?.districtNameTa || admin?.districtName || farm.district
    : farm.district || admin?.districtName;

  const primary = village || taluk || '';
  const parts = Array.from(
    new Set([primary, district].map((p) => (p || '').trim()).filter(Boolean))
  );

  if (parts.length > 0) return parts.join(', ');
  if (typeof farm.latitude === 'number' && typeof farm.longitude === 'number') {
    return t.home.locationAdded;
  }
  return t.myFarm.locationNotAdded;
}

function formatFarmArea(
  farm: FarmRecord,
  t: ReturnType<typeof useLanguage>['t'],
  formatLandArea: (canonicalAcres: number) => string
): string {
  const hasRaw = typeof farm.area === 'number' && Number.isFinite(farm.area) && farm.area > 0;
  const hasStd =
    typeof farm.standardizedAreaAcres === 'number' &&
    Number.isFinite(farm.standardizedAreaAcres) &&
    farm.standardizedAreaAcres > 0;

  if (!hasRaw && !hasStd) return t.myFarms.areaNotRecorded;

  const canonicalAcres = hasStd
    ? farm.standardizedAreaAcres!
    : toStandardizedAcres(farm.area!, (farm.areaUnit || 'acres') as 'acres' | 'cents' | 'hectares');
  if (canonicalAcres > 0) {
    return formatLandArea(canonicalAcres);
  }

  const value = hasRaw ? farm.area! : farm.standardizedAreaAcres!;
  const unit = hasRaw ? farm.areaUnit || 'acres' : 'acres';
  const numStr = Number.isInteger(value) ? String(value) : value.toFixed(2);
  const unitStr =
    unit === 'cents'
      ? t.myFarm.unitCents
      : unit === 'hectares'
      ? t.myFarm.unitHectares
      : t.myFarm.unitAcres;

  return `${numStr} ${unitStr}`;
}

function formatOwnership(
  ownership: FarmRecord['landOwnership'],
  t: ReturnType<typeof useLanguage>['t']
): string {
  switch (ownership) {
    case 'own_land':
      return t.myFarms.ownershipOwn;
    case 'leased_land':
      return t.myFarms.ownershipLeased;
    case 'own_and_leased':
      return t.myFarms.ownershipOwnLeased;
    case 'planning_to_farm':
      return t.myFarms.ownershipPlanning;
    default:
      return t.myFarms.ownershipNotSet;
  }
}

export default function MyFarmsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { session, isAuthenticated, isHydrating } = useAuth();
  const { language, t } = useLanguage();
  const { formatLandArea } = useUnitsFormat();
  const isTamil = language === 'ta';

  const {
    farms,
    archivedFarms,
    activeFarmId,
    defaultFarmId,
    isLoadingFarms,
    farmsError,
    isFromCache,
    selectFarm,
    setDefaultFarm,
    loadArchivedFarms,
    archiveFarm,
    restoreFarm,
    updateFarmInState,
    refreshFarms,
  } = useFarm();
  const {
    draft: addFarmDraft,
    hasUnfinishedDraft,
    startNewDraft,
    discardDraft,
  } = useAddFarm();

  const [menuFarm, setMenuFarm] = useState<FarmRecord | null>(null);
  const [coverModalFarm, setCoverModalFarm] = useState<FarmRecord | null>(null);
  const [showArchived, setShowArchived] = useState(false);

  useEffect(() => {
    if (isAuthenticated && showArchived) {
      loadArchivedFarms();
    }
  }, [isAuthenticated, loadArchivedFarms, showArchived]);

  const activeFarms = useMemo(
    () => farms.filter((f) => f.cultivationStatus !== 'archived'),
    [farms]
  );

  const summary = useMemo(() => {
    let totalAcres = 0;
    let countedFarms = 0;
    let missingAreaCount = 0;

    for (const farm of activeFarms) {
      if (
        typeof farm.standardizedAreaAcres === 'number' &&
        Number.isFinite(farm.standardizedAreaAcres) &&
        farm.standardizedAreaAcres > 0
      ) {
        totalAcres += farm.standardizedAreaAcres;
        countedFarms += 1;
      } else if (typeof farm.area === 'number' && Number.isFinite(farm.area) && farm.area > 0) {
        totalAcres += toStandardizedAcres(farm.area, farm.areaUnit || 'acres');
        countedFarms += 1;
      } else {
        missingAreaCount += 1;
      }
    }

    const totalLandValue =
      countedFarms === 0
        ? t.myFarm.notRecorded
        : `${totalAcres.toFixed(2)} ${t.myFarm.unitAcres}`;

    return {
      totalFarmsValue: String(activeFarms.length),
      totalLandValue,
      incompleteNote:
        missingAreaCount > 0 && countedFarms > 0
          ? t.myFarms.incompleteTotalNote
          : null,
    };
  }, [activeFarms, t]);

  if (isHydrating || !isAuthenticated) {
    return (
      <View style={styles.center}>
        <StatusBar style="dark" />
        <ActivityIndicator size="large" color="#164521" />
      </View>
    );
  }

  const handleAddFarm = async () => {
    await startNewDraft();
    router.push('/onboarding/farm-location?mode=add');
  };

  const handleResumeDraft = () => {
    const step = addFarmDraft?.currentStep || 1;
    const routes: Record<number, string> = {
      1: '/onboarding/farm-location?mode=add',
      2: '/onboarding/land-details?mode=add',
      3: '/onboarding/farming-preferences?mode=add',
      4: '/onboarding/water-resources?mode=add',
      5: '/onboarding/crop-preferences?mode=add',
      6: '/onboarding/livestock-details?mode=add',
      7: '/my-farms/review',
    };
    router.push((routes[step] || routes[1]) as any);
  };

  const handleEditFarm = (farm: FarmRecord) => {
    setMenuFarm(null);
    router.push(`/my-farms/edit?farmId=${encodeURIComponent(farm.farmId)}`);
  };

  const handleSetDefaultFarm = async (farm: FarmRecord) => {
    setMenuFarm(null);
    const res = await setDefaultFarm(farm.farmId);
    if (!res.ok) {
      Alert.alert(t.myFarms.title, t.myFarms.apiErrorNotice);
      return;
    }
    Alert.alert(
      t.myFarms.title,
      res.pendingSync ? t.home.syncPending : t.myFarms.defaultUpdatedToast
    );
  };

  const executeArchive = async (farm: FarmRecord) => {
    const res = await archiveFarm(farm.farmId);
    if (!res.ok) {
      Alert.alert(
        t.myFarms.title,
        res.errorType === 'active_cultivation'
          ? t.myFarms.archiveActiveCultivationError
          : res.errorType === 'offline'
          ? t.myFarms.archiveOfflineError
          : t.myFarms.apiErrorNotice
      );
      return;
    }
    Alert.alert(
      t.myFarms.title,
      res.pendingSync ? t.home.syncPending : t.myFarms.archiveSuccessToast
    );
  };

  const handleArchiveFarm = (farm: FarmRecord) => {
    setMenuFarm(null);
    if (Platform.OS === 'web') {
      executeArchive(farm);
      return;
    }
    Alert.alert(t.myFarms.archiveConfirmTitle, t.myFarms.archiveConfirmMessage, [
      { text: t.profile.editProfileCancel, style: 'cancel' },
      {
        text: t.myFarms.archiveAction,
        style: 'destructive',
        onPress: () => executeArchive(farm),
      },
    ]);
  };

  const handleRestoreFarm = async (farm: FarmRecord) => {
    const res = await restoreFarm(farm.farmId);
    if (!res.ok) {
      Alert.alert(t.myFarms.title, t.myFarms.apiErrorNotice);
      return;
    }
    Alert.alert(
      t.myFarms.title,
      res.pendingSync ? t.home.syncPending : t.myFarms.restoreSuccessToast
    );
  };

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
        <MyFarmsHeroHeader
          title={t.myFarms.title}
          subtitle={t.myFarms.subtitle}
          addFarmLabel={t.myFarms.addFarm}
          onBack={() => router.back()}
          onAddFarm={handleAddFarm}
          isTamil={isTamil}
        />

        <View style={styles.body}>
          {hasUnfinishedDraft ? (
            <View style={styles.resumeCard}>
              <Text style={[styles.resumeTitle, isTamil && styles.tamilBold]}>
                {t.addFarm.resumeBannerTitle}
              </Text>
              <View style={styles.resumeActions}>
                <Pressable style={styles.resumeBtn} onPress={handleResumeDraft}>
                  <Text style={[styles.resumeBtnText, isTamil && styles.tamilBold]}>
                    {t.addFarm.resumeButton}
                  </Text>
                </Pressable>
                <Pressable style={styles.discardSmallBtn} onPress={() => discardDraft()}>
                  <Text style={[styles.discardSmallText, isTamil && styles.tamilBold]}>
                    {t.addFarm.discardDraft}
                  </Text>
                </Pressable>
              </View>
            </View>
          ) : null}

          {isFromCache ? (
            <View style={styles.noticeBanner}>
              <Text style={[styles.noticeText, isTamil && styles.tamilBody]}>
                {t.myFarms.cachedBanner}
              </Text>
            </View>
          ) : null}

          {farmsError && activeFarms.length === 0 ? (
            <View style={styles.stateCard}>
              <Text style={[styles.stateTitle, isTamil && styles.tamilBold]}>
                {t.myFarms.apiErrorNotice}
              </Text>
              <Pressable
                style={styles.primaryPill}
                onPress={() => refreshFarms({ forceSync: true })}
              >
                <Text style={[styles.primaryPillText, isTamil && styles.tamilBold]}>
                  {t.myFarm.retryButton}
                </Text>
              </Pressable>
            </View>
          ) : isLoadingFarms && activeFarms.length === 0 ? (
            <View style={styles.stateCard}>
              <ActivityIndicator size="small" color="#164521" />
            </View>
          ) : activeFarms.length === 0 ? (
            <View style={styles.stateCard}>
              <Text style={[styles.stateTitle, isTamil && styles.tamilBold]}>
                {t.myFarm.emptyTitle}
              </Text>
              <Text style={[styles.stateSubtitle, isTamil && styles.tamilBody]}>
                {t.myFarm.emptySubtitle}
              </Text>
              <Pressable style={styles.primaryPill} onPress={handleAddFarm}>
                <Text style={[styles.primaryPillText, isTamil && styles.tamilBold]}>
                  {t.myFarm.addFirstFarmButton}
                </Text>
              </Pressable>
            </View>
          ) : (
            <>
              <MyFarmsSummaryRow
                totalFarmsLabel={t.myFarms.totalFarmsLabel}
                totalFarmsValue={summary.totalFarmsValue}
                totalLandLabel={t.myFarms.totalLandLabel}
                totalLandValue={summary.totalLandValue}
                incompleteNote={summary.incompleteNote}
                isTamil={isTamil}
              />

              <View style={styles.listCol}>
                {activeFarms.map((farm) => (
                  <FarmListCard
                    key={farm.farmId}
                    name={farm.name}
                    locationLabel={formatFarmLocation(farm, isTamil, t)}
                    areaLabel={formatFarmArea(farm, t, formatLandArea)}
                    ownershipLabel={formatOwnership(farm.landOwnership, t)}
                    coverImageUrl={resolveProfileImageUrl(farm.coverImage)}
                    isActive={farm.farmId === activeFarmId}
                    isDefault={farm.farmId === defaultFarmId}
                    activeBadgeLabel={t.myFarms.activeFarmBadge}
                    defaultBadgeLabel={t.myFarms.defaultFarmBadge}
                    viewFarmLabel={t.myFarms.viewFarm}
                    switchFarmLabel={t.myFarms.switchFarm}
                    onViewFarm={() => {
                      selectFarm(farm.farmId);
                      router.replace('/my-farm');
                    }}
                    onSwitchFarm={() => selectFarm(farm.farmId)}
                    onMorePress={() => setMenuFarm(farm)}
                    isTamil={isTamil}
                  />
                ))}
              </View>
            </>
          )}

          <View style={styles.archivedSection}>
            <Pressable
              style={styles.archivedToggle}
              onPress={() => setShowArchived((prev) => !prev)}
            >
              <Text style={[styles.archivedToggleText, isTamil && styles.tamilBold]}>
                {`${t.myFarms.archivedFarmsSection} (${archivedFarms.length})`}
              </Text>
            </Pressable>

            {showArchived ? (
              archivedFarms.length === 0 ? (
                <Text style={[styles.noArchivedText, isTamil && styles.tamilBody]}>
                  {t.myFarms.noArchivedFarms}
                </Text>
              ) : (
                <View style={styles.archivedList}>
                  {archivedFarms.map((farm) => (
                    <View key={farm.farmId} style={styles.archivedCard}>
                      <View style={styles.archivedInfo}>
                        <Text style={[styles.archivedName, isTamil && styles.tamilBold]}>
                          {farm.name}
                        </Text>
                        <Text style={[styles.archivedLoc, isTamil && styles.tamilBody]}>
                          {formatFarmLocation(farm, isTamil, t)}
                        </Text>
                      </View>
                      <Pressable
                        style={styles.restoreBtn}
                        onPress={() => handleRestoreFarm(farm)}
                      >
                        <Text style={[styles.restoreBtnText, isTamil && styles.tamilBold]}>
                          {t.myFarms.restoreAction}
                        </Text>
                      </Pressable>
                    </View>
                  ))}
                </View>
              )
            ) : null}
          </View>
        </View>
      </ScrollView>

      <Modal
        visible={Boolean(menuFarm)}
        transparent
        animationType="fade"
        onRequestClose={() => setMenuFarm(null)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setMenuFarm(null)}>
          <Pressable style={styles.modalSheet} onPress={() => {}}>
            <Text style={[styles.modalTitle, isTamil && styles.tamilBold]}>
              {menuFarm?.name || t.myFarms.menuTitle}
            </Text>

            {menuFarm ? (
              <Pressable
                style={styles.menuActionBtn}
                onPress={() => handleEditFarm(menuFarm)}
              >
                <Text style={[styles.menuActionText, isTamil && styles.tamilBold]}>
                  {t.myFarms.editDetails}
                </Text>
              </Pressable>
            ) : null}

            {menuFarm && menuFarm.farmId !== defaultFarmId ? (
              <Pressable
                style={styles.menuSecondaryBtn}
                onPress={() => handleSetDefaultFarm(menuFarm)}
              >
                <Text style={[styles.menuSecondaryText, isTamil && styles.tamilBold]}>
                  {t.myFarms.setDefaultAction}
                </Text>
              </Pressable>
            ) : null}

            {menuFarm ? (
              <Pressable
                style={styles.menuSecondaryBtn}
                onPress={() => {
                  const target = menuFarm;
                  setMenuFarm(null);
                  setCoverModalFarm(target);
                }}
              >
                <Text style={[styles.menuSecondaryText, isTamil && styles.tamilBold]}>
                  {t.myFarms.coverPhotoAction}
                </Text>
              </Pressable>
            ) : null}

            {menuFarm ? (
              <Pressable
                style={styles.menuArchiveBtn}
                onPress={() => handleArchiveFarm(menuFarm)}
              >
                <Text style={[styles.menuArchiveText, isTamil && styles.tamilBold]}>
                  {t.myFarms.archiveAction}
                </Text>
              </Pressable>
            ) : null}

            <Pressable style={styles.closeBtn} onPress={() => setMenuFarm(null)}>
              <Text style={[styles.closeBtnText, isTamil && styles.tamilBold]}>
                {t.profile.editProfileCancel}
              </Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>

      <FarmCoverPhotoModal
        visible={Boolean(coverModalFarm)}
        session={session}
        farm={coverModalFarm}
        onClose={() => setCoverModalFarm(null)}
        onCoverUpdated={async (updated) => {
          if (updated) {
            updateFarmInState(updated);
          }
          await refreshFarms();
        }}
      />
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
  },
  scroll: { flex: 1, backgroundColor: '#FFFFFF' },
  scrollContent: { flexGrow: 1, backgroundColor: '#FFFFFF' },
  body: { paddingHorizontal: 16, gap: 14 },
  listCol: { gap: 12 },
  noticeBanner: {
    backgroundColor: '#FEF4DC',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  noticeText: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 12.5,
    color: '#825B0C',
  },
  resumeCard: {
    backgroundColor: '#EDF6E5',
    borderRadius: 18,
    padding: 14,
    gap: 10,
  },
  resumeTitle: {
    fontFamily: 'Sora_700Bold',
    fontSize: 14.5,
    color: '#142A10',
  },
  resumeActions: {
    flexDirection: 'row',
    gap: 10,
  },
  resumeBtn: {
    backgroundColor: '#164521',
    borderRadius: 999,
    paddingHorizontal: 16,
    minHeight: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resumeBtnText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 13,
    color: '#FFFFFF',
  },
  discardSmallBtn: {
    backgroundColor: '#FFF0F0',
    borderRadius: 999,
    paddingHorizontal: 14,
    minHeight: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
  discardSmallText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 13,
    color: '#C62828',
  },
  stateCard: {
    backgroundColor: '#F6FAF3',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#DCE8D6',
    padding: 18,
    alignItems: 'center',
    gap: 10,
  },
  stateTitle: {
    fontFamily: 'Sora_700Bold',
    fontSize: 16,
    color: '#142A10',
    textAlign: 'center',
  },
  stateSubtitle: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 13.5,
    lineHeight: 19,
    color: '#536052',
    textAlign: 'center',
  },
  primaryPill: {
    backgroundColor: '#164521',
    borderRadius: 999,
    paddingHorizontal: 18,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryPillText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 14,
    color: '#FFFFFF',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(11, 38, 21, 0.45)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    gap: 12,
  },
  modalTitle: {
    fontFamily: 'Sora_700Bold',
    fontSize: 18,
    color: '#142A10',
  },
  menuActionBtn: {
    backgroundColor: '#164521',
    borderRadius: 14,
    minHeight: 50,
    paddingHorizontal: 16,
    justifyContent: 'center',
  },
  menuActionText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 15,
    color: '#FFFFFF',
  },
  menuSecondaryBtn: {
    backgroundColor: '#EDF6E5',
    borderWidth: 1,
    borderColor: '#C5D8BC',
    borderRadius: 14,
    minHeight: 50,
    paddingHorizontal: 16,
    justifyContent: 'center',
  },
  menuSecondaryText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 15,
    color: '#164521',
  },
  menuArchiveBtn: {
    backgroundColor: '#FFF0F0',
    borderRadius: 14,
    minHeight: 50,
    paddingHorizontal: 16,
    justifyContent: 'center',
  },
  menuArchiveText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 15,
    color: '#C62828',
  },
  archivedSection: {
    marginTop: 8,
    gap: 10,
  },
  archivedToggle: {
    backgroundColor: '#F6FAF3',
    borderRadius: 14,
    paddingHorizontal: 14,
    minHeight: 46,
    justifyContent: 'center',
  },
  archivedToggleText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 13.5,
    color: '#536052',
  },
  noArchivedText: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 13,
    color: '#536052',
    paddingHorizontal: 4,
  },
  archivedList: { gap: 10 },
  archivedCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#F6FAF3',
    borderRadius: 16,
    padding: 12,
  },
  archivedInfo: { flex: 1, minWidth: 0, gap: 2 },
  archivedName: { fontFamily: 'Sora_700Bold', fontSize: 14.5, color: '#142A10' },
  archivedLoc: { fontFamily: 'Manrope_500Medium', fontSize: 12.5, color: '#536052' },
  restoreBtn: {
    backgroundColor: '#164521',
    borderRadius: 999,
    paddingHorizontal: 14,
    minHeight: 40,
    justifyContent: 'center',
  },
  restoreBtnText: { fontFamily: 'Manrope_700Bold', fontSize: 12.5, color: '#FFFFFF' },
  upcomingGroup: {
    backgroundColor: '#F6FAF3',
    borderRadius: 14,
    padding: 14,
    gap: 6,
  },
  upcomingItem: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 13.5,
    color: '#6C7A6B',
  },
  upcomingHint: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 12,
    color: '#536052',
    marginTop: 4,
  },
  closeBtn: {
    backgroundColor: '#EDF6E5',
    borderRadius: 999,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtnText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 14.5,
    color: '#164521',
  },
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
  tamilBody: { fontFamily: 'NotoSansTamil_500Medium' },
});
