import React, { useCallback, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth, useLanguage } from '../../hooks';
import { useFarm } from '../../context/FarmContext';
import {
  fetchFarmPassport,
  PASSPORT_CACHE_PREFIX,
  type FarmPassport,
} from '../../services/farmModulesService';
import { CROP_CATALOGUE } from '../../data/cropCatalogue';
import {
  PassportHeroHeader,
  PassportHistoryCard,
  PassportIdentityCard,
  PassportLocationCard,
  PassportOverviewGrid,
  PassportPracticesCard,
  ProfileCompletenessCard,
} from '../../components/my-farm/PassportComponents';
import { FarmSelectorModal } from '../../components/home/FarmSelectorModal';

const CULTIVATION_IMG = require('../../assets/images/my-farm/management/crops-harvest.webp');
const HARVEST_IMG = require('../../assets/images/crops/onion.webp');
const SOIL_IMG = require('../../assets/images/my-farm/management/soil-nutrition.webp');
const TIMELINE_IMG = require('../../assets/images/my-farm/management/farm-diary.webp');

export default function FarmPassportScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ farmId?: string }>();
  const { session } = useAuth();
  const { language, t } = useLanguage();
  const isTamil = language === 'ta';
  const { farms, activeFarm, selectFarm } = useFarm();

  const targetFarm =
    (params.farmId ? farms.find((f) => f.farmId === params.farmId) : null) ||
    activeFarm;

  const userId = session?.user?.id || '';
  const token = session?.token || '';
  const farmId = targetFarm?.farmId || '';

  const [passport, setPassport] = useState<FarmPassport | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [farmModalVisible, setFarmModalVisible] = useState(false);

  const activeFarmIdRef = useRef(farmId);
  activeFarmIdRef.current = farmId;
  const sessionRef = useRef(session);
  sessionRef.current = session;

  const loadPassport = useCallback(async () => {
    const currentSession = sessionRef.current;
    if (!currentSession || !token || !userId || !farmId) {
      setPassport(null);
      setIsLoading(false);
      return;
    }

    setErrorMsg(null);
    const cacheKey = `${PASSPORT_CACHE_PREFIX}${userId}:${farmId}`;
    let hasCached = false;

    try {
      const raw = await AsyncStorage.getItem(cacheKey);
      if (raw && activeFarmIdRef.current === farmId) {
        const cached = JSON.parse(raw) as FarmPassport;
        if (cached && cached.farmId === farmId) {
          setPassport(cached);
          hasCached = true;
          setIsLoading(false);
        }
      }
    } catch {
      // Ignore cache read errors
    }

    if (!hasCached) {
      setIsLoading(true);
    }

    try {
      const res = await fetchFarmPassport(currentSession, farmId);
      if (activeFarmIdRef.current !== farmId) return;

      if (res.ok && res.data?.passport && res.data.passport.farmId === farmId) {
        setPassport(res.data.passport);
        setErrorMsg(null);
        AsyncStorage.setItem(cacheKey, JSON.stringify(res.data.passport)).catch(
          () => {}
        );
      } else if (!hasCached) {
        setErrorMsg(
          res.message ||
            (isTamil
              ? 'பண்ணை கடவுச்சீட்டை ஏற்ற முடியவில்லை.'
              : 'Could not load Farm Digital Passport.')
        );
      }
    } catch {
      if (activeFarmIdRef.current === farmId && !hasCached) {
        setErrorMsg(
          isTamil
            ? 'இணைய இணைப்புப் பிழை. மீண்டும் முயற்சிக்கவும்.'
            : 'Network error loading passport. Please try again.'
        );
      }
    } finally {
      if (activeFarmIdRef.current === farmId) {
        setIsLoading(false);
      }
    }
  }, [farmId, isTamil, token, userId]);

  useFocusEffect(
    useCallback(() => {
      loadPassport();
    }, [loadPassport])
  );

  const na = t.myFarm.notRecorded;
  const placeParts = passport
    ? [passport.village, passport.taluk, passport.district].filter(Boolean)
    : [];
  const placeLabel = placeParts.length > 0 ? placeParts.join(', ') : na;

  const editFarmRoute = farmId
    ? `/my-farms/edit?farmId=${encodeURIComponent(farmId)}`
    : null;

  const totalLandText =
    passport?.farmAreaAcres !== null && passport?.farmAreaAcres !== undefined
      ? `${passport.farmAreaAcres.toFixed(2)} ${t.myFarm.unitAcres}`
      : na;
  const availableLandText =
    passport?.availableAcres !== null && passport?.availableAcres !== undefined
      ? `${passport.availableAcres.toFixed(2)} ${t.myFarm.unitAcres}`
      : t.myFarm.unavailable;

  const cultivationPatternsList =
    passport?.cultivationPatterns?.length
      ? passport.cultivationPatterns
      : targetFarm?.farmingPreferences?.cultivationPatterns || [];
  const waterAvailabilityVal =
    passport?.waterAvailability || targetFarm?.waterResources?.waterAvailability || null;
  const cropPrefs = passport?.cropPreferences || targetFarm?.cropPreferences || null;
  const preferredCropNames = (cropPrefs?.preferredCropIds || []).map((id) => {
    const match = CROP_CATALOGUE.find((c) => c.cropId === id);
    return match ? (isTamil ? match.tamilName : match.englishName) : id;
  });
  const preferredCropsText =
    preferredCropNames.length > 0
      ? preferredCropNames.join(', ')
      : cropPrefs?.needsCropSuggestions
      ? t.onboarding.cpNeedSuggestions
      : na;
  const livestock = passport?.livestockDetails || targetFarm?.livestockDetails || null;
  const livestockText =
    livestock?.ownershipStatus === 'no_livestock'
      ? isTamil
        ? 'கால்நடைகள் இல்லை'
        : 'No livestock'
      : livestock?.selectedTypes?.length
      ? livestock.selectedTypes.map((typeId) => typeId.replace(/_/g, ' ')).join(', ')
      : na;

  const practiceRows = [
    {
      label: isTamil ? 'நில உரிமை' : 'Land Ownership',
      value: passport?.landOwnership?.replace(/_/g, ' ') || na,
    },
    {
      label: isTamil ? 'விவசாய முறை' : 'Farming Method',
      value: passport?.farmingMethod?.replace(/_/g, ' ') || na,
    },
    {
      label: isTamil ? 'சாகுபடி முறை' : 'Cultivation Pattern',
      value:
        cultivationPatternsList.length > 0
          ? cultivationPatternsList.map((p) => p.replace(/_/g, ' ')).join(', ')
          : na,
    },
    {
      label: isTamil ? 'நீர் ஆதாரங்கள்' : 'Water Sources',
      value: passport?.waterSources?.length
        ? passport.waterSources.map((w) => w.replace(/_/g, ' ')).join(', ')
        : na,
    },
    {
      label: isTamil ? 'நீர்ப்பாசன முறைகள்' : 'Irrigation Methods',
      value: passport?.irrigationMethods?.length
        ? passport.irrigationMethods.map((m) => m.replace(/_/g, ' ')).join(', ')
        : na,
    },
    {
      label: isTamil ? 'நீர் இருப்பு' : 'Water Availability',
      value: waterAvailabilityVal?.replace(/_/g, ' ') || na,
    },
    {
      label: isTamil ? 'விருப்பப் பயிர்கள்' : 'Preferred Crops',
      value: preferredCropsText,
    },
    {
      label: isTamil ? 'கால்நடை விவரங்கள்' : 'Livestock Details',
      value: livestockText,
    },
  ];

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={{ paddingBottom: Math.max(insets.bottom + 28, 36) }}
        showsVerticalScrollIndicator={false}
      >
        <PassportHeroHeader
          title={isTamil ? 'பண்ணை டிஜிட்டல் கடவுச்சீட்டு' : 'Farm Digital Passport'}
          subtitle={
            isTamil
              ? 'உங்கள் பண்ணையின் டிஜிட்டல் அடையாளம் மற்றும் வரலாறு.'
              : "Your farm's digital identity & farming history."
          }
          backLabel={t.common.back}
          editLabel={isTamil ? 'திருத்து' : 'Edit'}
          isTamil={isTamil}
          onBack={() => {
            if (router.canGoBack()) router.back();
            else router.replace('/my-farm');
          }}
          onEdit={editFarmRoute ? () => router.push(editFarmRoute as any) : undefined}
        />

        {isLoading && !passport ? (
          <View style={styles.body}>
            <View style={styles.skeletonHeroCard} />
            <View style={styles.skeletonRowCard} />
            <View style={styles.skeletonRowCard} />
          </View>
        ) : errorMsg && !passport ? (
          <View style={styles.body}>
            <View style={styles.emptyCard}>
              <Text style={[styles.emptyText, isTamil && styles.tamilBody]}>
                {errorMsg}
              </Text>
              <Pressable onPress={loadPassport} style={styles.retryBtn}>
                <Text style={[styles.retryBtnText, isTamil && styles.tamilBold]}>
                  {t.myFarm.retryButton}
                </Text>
              </Pressable>
            </View>
          </View>
        ) : !passport ? (
          <View style={styles.body}>
            <View style={styles.emptyCard}>
              <Text style={[styles.emptyText, isTamil && styles.tamilBody]}>{na}</Text>
            </View>
          </View>
        ) : (
          <View style={styles.body}>
            <PassportIdentityCard
              farmId={passport.farmId}
              farmName={passport.name}
              locationText={placeLabel}
              coverImage={passport.coverImage || targetFarm?.coverImage}
              isTamil={isTamil}
              onSelectFarmPress={() => setFarmModalVisible(true)}
            />

            <ProfileCompletenessCard
              percent={passport.completenessPercent}
              isTamil={isTamil}
              onCompleteProfile={() => {
                if (editFarmRoute) router.push(editFarmRoute as any);
              }}
            />

            <PassportOverviewGrid
              isTamil={isTamil}
              items={[
                {
                  key: 'total',
                  label: t.myFarm.totalLandLabel,
                  value: totalLandText,
                  muted: passport.farmAreaAcres === null,
                },
                {
                  key: 'available',
                  label: t.myFarm.availableLandLabel,
                  value: availableLandText,
                  muted: passport.availableAcres === null,
                },
                {
                  key: 'active',
                  label: isTamil ? 'நடப்பு பயிர்கள்' : 'Active Crops',
                  value: String(passport.activeCropCount),
                },
                {
                  key: 'completed',
                  label: t.myFarm.cropCyclesLabel,
                  value: String(passport.completedCycleCount),
                },
              ]}
            />

            <PassportLocationCard
              placeLabel={placeLabel}
              stateLabel={passport.state || targetFarm?.state || 'Tamil Nadu'}
              elevationText={
                passport.elevationMeters !== null
                  ? `${passport.elevationMeters} m`
                  : na
              }
              latitude={passport.latitude}
              longitude={passport.longitude}
              hasLocation={placeParts.length > 0}
              isTamil={isTamil}
              onAddLocation={() => {
                if (editFarmRoute) router.push(editFarmRoute as any);
              }}
            />

            <PassportPracticesCard
              rows={practiceRows}
              isTamil={isTamil}
              onEditDetails={() => {
                if (editFarmRoute) router.push(editFarmRoute as any);
              }}
            />

            <View style={styles.historySection}>
              <Text style={[styles.sectionTitle, isTamil && styles.tamilBold]}>
                {isTamil ? 'பண்ணை வரலாறு & பதிவுகள்' : 'Farm History & Records'}
              </Text>

              <PassportHistoryCard
                image={CULTIVATION_IMG}
                title={isTamil ? 'சாகுபடி வரலாறு' : 'Cultivation History'}
                subtitle={isTamil ? 'நடப்பு மற்றும் முந்தைய பயிர்கள்.' : 'Current and previous crops.'}
                isTamil={isTamil}
                onPress={() =>
                  router.push(
                    `/my-farm/crops?farmId=${encodeURIComponent(passport.farmId)}`
                  )
                }
              />

              <PassportHistoryCard
                image={HARVEST_IMG}
                title={isTamil ? 'அறுவடைப் பதிவுகள்' : 'Harvest Records'}
                subtitle={
                  isTamil
                    ? 'அறுவடை அளவுகள், தேதிகள் மற்றும் மகசூல்.'
                    : 'Harvest quantities, dates and yield.'
                }
                isTamil={isTamil}
                onPress={() =>
                  router.push(
                    `/my-farm/crops?farmId=${encodeURIComponent(passport.farmId)}`
                  )
                }
              />

              <PassportHistoryCard
                image={SOIL_IMG}
                title={isTamil ? 'மண் வள வரலாறு' : 'Soil Nutrition History'}
                subtitle={
                  isTamil
                    ? 'NPK, pH மற்றும் மண் பரிசோதனைப் பதிவுகள்.'
                    : 'NPK, pH and soil test records.'
                }
                isTamil={isTamil}
                onPress={() =>
                  router.push(
                    `/my-farm/soil?farmId=${encodeURIComponent(passport.farmId)}`
                  )
                }
              />

              <PassportHistoryCard
                image={TIMELINE_IMG}
                title={isTamil ? 'பண்ணை செயல்பாட்டுப் பதிவு' : 'Farm Activity Timeline'}
                subtitle={
                  isTamil
                    ? 'உங்கள் பண்ணையில் பதிவுசெய்யப்பட்ட செயல்பாடுகள்.'
                    : "Your farm's recorded activities."
                }
                isTamil={isTamil}
                onPress={() =>
                  router.push(
                    `/my-farm/diary?farmId=${encodeURIComponent(passport.farmId)}`
                  )
                }
              />
            </View>
          </View>
        )}
      </ScrollView>

      <FarmSelectorModal
        visible={farmModalVisible}
        farms={farms}
        activeFarmId={farmId || null}
        onSelectFarm={(nextFarmId) => {
          setFarmModalVisible(false);
          if (nextFarmId === farmId) return;
          setPassport(null);
          setIsLoading(true);
          selectFarm(nextFarmId);
          if (params.farmId) {
            router.setParams({ farmId: nextFarmId });
          }
        }}
        onAddFarm={() => {
          setFarmModalVisible(false);
          router.push('/onboarding/farm-location?mode=add');
        }}
        onClose={() => setFarmModalVisible(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF' },
  scroll: { flex: 1, backgroundColor: '#FFFFFF' },
  body: { paddingHorizontal: 16, gap: 14 },
  skeletonHeroCard: {
    height: 154,
    borderRadius: 24,
    backgroundColor: '#EDF6E5',
  },
  skeletonRowCard: {
    height: 92,
    borderRadius: 20,
    backgroundColor: '#F4F8F2',
  },
  emptyCard: {
    backgroundColor: '#F7FAF4',
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: '#E3E9DF',
    gap: 12,
    alignItems: 'flex-start',
  },
  emptyText: { fontSize: 13.5, color: '#536052', fontFamily: 'Manrope_500Medium' },
  retryBtn: {
    backgroundColor: '#164521',
    borderRadius: 999,
    paddingHorizontal: 16,
    minHeight: 44,
    justifyContent: 'center',
  },
  retryBtnText: { fontSize: 13, color: '#FFFFFF', fontFamily: 'Manrope_700Bold' },
  historySection: { gap: 10, marginTop: 4 },
  sectionTitle: { fontSize: 17, color: '#142A10', fontFamily: 'Sora_700Bold' },
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
  tamilBody: { fontFamily: 'NotoSansTamil_500Medium' },
});
