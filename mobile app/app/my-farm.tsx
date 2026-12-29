import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useAuth, useLanguage } from '../hooks';
import { useFarmWeather } from '../hooks/useFarmWeather';
import { reverseGeocodeWithMapTiler } from '../services/location/geocodingService';
import {
  fetchCultivations,
  type CultivationCycle,
} from '../services/farmModulesService';
import { FarmSelectorModal } from '../components/home/FarmSelectorModal';
import { KrishiBottomNav } from '../components/navigation/KrishiBottomNav';
import {
  MyFarmHeroHeader,
  MyFarmSelectorCard,
} from '../components/my-farm/MyFarmComponents';
import {
  AllFarmsShortcutRow,
  FarmManagementGrid,
  type ManagementRouteKey,
} from '../components/my-farm/MyPlotsAndManagement';
import { MyCropsSection } from '../components/my-farm/MyCropsSection';

export default function MyFarmScreen() {
  const router = useRouter();
  const { session, isAuthenticated, isHydrating } = useAuth();
  const { language, t } = useLanguage();
  const isTamil = language === 'ta';

  const {
    farms,
    activeFarm,
    activeFarmId,
    selectFarm,
    isOnline,
    isLoadingFarms,
    refreshWeather,
  } = useFarmWeather();

  const [farmModalVisible, setFarmModalVisible] = useState(false);
  const [reverseGeocodedPlace, setReverseGeocodedPlace] = useState<string | null>(null);
  const [activeCycles, setActiveCycles] = useState<CultivationCycle[]>([]);

  useEffect(() => {
    if (!isHydrating && !isAuthenticated) {
      router.replace('/auth');
    }
  }, [isHydrating, isAuthenticated, router]);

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

  const activeFarmIdForLoad = activeFarm?.farmId || '';
  const sessionTokenForLoad = session?.token || '';
  const sessionRef = React.useRef(session);
  sessionRef.current = session;

  const loadFarmDetails = useCallback(() => {
    const currentSession = sessionRef.current;
    if (!currentSession || !sessionTokenForLoad || !activeFarmIdForLoad) {
      setActiveCycles([]);
      return;
    }
    fetchCultivations(currentSession, activeFarmIdForLoad).then((res) => {
      if (res.ok && res.data?.cycles) {
        setActiveCycles(res.data.cycles.filter((c) => c.status === 'active'));
      }
    });
  }, [activeFarmIdForLoad, sessionTokenForLoad]);

  useFocusEffect(
    useCallback(() => {
      loadFarmDetails();
    }, [loadFarmDetails])
  );

  if (isHydrating || !isAuthenticated) {
    return (
      <View style={styles.center}>
        <StatusBar style="dark" />
        <ActivityIndicator size="large" color="#164521" />
      </View>
    );
  }

  const handleAddFarm = () => {
    router.push('/onboarding/farm-location?mode=add');
  };

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <MyFarmHeroHeader
          title={t.myFarm.title}
          subtitle={t.myFarm.subtitle}
          isTamil={isTamil}
        />

        <View style={styles.body}>
          {isLoadingFarms && farms.length === 0 ? (
            <View style={styles.stateCard}>
              <ActivityIndicator size="small" color="#164521" />
            </View>
          ) : !isOnline && farms.length === 0 ? (
            <View style={styles.stateCard}>
              <Text style={[styles.stateTitle, isTamil && styles.tamilBold]}>
                {t.myFarm.offlineNotice}
              </Text>
              <Pressable
                style={styles.primaryPill}
                onPress={() => refreshWeather(true)}
              >
                <Text style={[styles.primaryPillText, isTamil && styles.tamilBold]}>
                  {t.myFarm.retryButton}
                </Text>
              </Pressable>
            </View>
          ) : farms.length === 0 || !activeFarm ? (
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
              <MyFarmSelectorCard
                farmName={activeFarm.name}
                locationLabel={
                  directFarmLocationLabel ||
                  reverseGeocodedPlace ||
                  t.myFarm.locationNotAdded
                }
                coverImage={activeFarm.coverImage}
                activeBadgeLabel={t.myFarm.activeBadge}
                addFarmLabel={t.myFarm.addFarmButton}
                onSelectPress={() => setFarmModalVisible(true)}
                onAddFarmPress={handleAddFarm}
                isTamil={isTamil}
              />

              <AllFarmsShortcutRow
                label={t.myFarm.manageFarmsLink}
                count={farms.length}
                onPress={() => router.push('/my-farms')}
                isTamil={isTamil}
              />

              <MyCropsSection
                activeCycles={activeCycles}
                farmName={activeFarm.name}
                isTamil={isTamil}
                unitAcresLabel={t.myFarm.unitAcres}
                onViewAll={() =>
                  router.push(
                    `/my-farm/crops?farmId=${encodeURIComponent(activeFarm.farmId)}`
                  )
                }
                onAddCrop={() =>
                  router.push(
                    `/my-farm/add-crop?farmId=${encodeURIComponent(activeFarm.farmId)}`
                  )
                }
                onSelectCycle={() =>
                  router.push(
                    `/my-farm/crops?farmId=${encodeURIComponent(activeFarm.farmId)}`
                  )
                }
              />

              <FarmManagementGrid
                sectionTitle={isTamil ? 'பண்ணை மேலாண்மை' : 'Farm Management'}
                isTamil={isTamil}
                onSelectModule={(route: ManagementRouteKey) =>
                  router.push(
                    `/my-farm/${route}?farmId=${encodeURIComponent(
                      activeFarm.farmId
                    )}` as any
                  )
                }
              />
            </>
          )}
        </View>
      </ScrollView>

      <KrishiBottomNav activeTab="my-farm" />

      <FarmSelectorModal
        visible={farmModalVisible}
        farms={farms}
        activeFarmId={activeFarmId}
        onSelectFarm={selectFarm}
        onAddFarm={handleAddFarm}
        onClose={() => setFarmModalVisible(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  center: {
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
    flexGrow: 1,
    backgroundColor: '#FFFFFF',
    paddingBottom: 20,
  },
  body: {
    paddingHorizontal: 16,
    gap: 16,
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
    marginTop: 4,
  },
  primaryPillText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 14,
    color: '#FFFFFF',
  },
  emptyWhiteArea: {
    flex: 1,
    minHeight: 180,
    backgroundColor: '#FFFFFF',
  },
  manageFarmsLink: {
    alignSelf: 'flex-start',
    backgroundColor: '#EDF6E5',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 10,
    minHeight: 44,
    justifyContent: 'center',
  },
  manageFarmsLinkText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 13.5,
    color: '#164521',
  },
  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#D8E4D2',
    gap: 10,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  sectionTitle: {
    fontFamily: 'Sora_700Bold',
    fontSize: 15,
    color: '#142A10',
    flex: 1,
  },
  sectionActionRow: {
    flexDirection: 'row',
    gap: 8,
  },
  smallPill: {
    backgroundColor: '#EDF6E5',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  smallPillText: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 12,
    color: '#164521',
  },
  smallPillPrimary: {
    backgroundColor: '#164521',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  smallPillPrimaryText: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 12,
    color: '#FFFFFF',
  },
  plotPreviewItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#F7FAF4',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
  },
  plotPreviewName: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 13.5,
    color: '#142A10',
  },
  plotPreviewArea: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 12.5,
    color: '#164521',
  },
  moduleGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  moduleTile: {
    width: '48%',
    backgroundColor: '#EDF6E5',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 12,
    justifyContent: 'center',
  },
  moduleTileText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 13,
    color: '#142A10',
  },
  tamilBold: {
    fontFamily: 'NotoSansTamil_700Bold',
  },
  tamilBody: {
    fontFamily: 'NotoSansTamil_500Medium',
  },
});
