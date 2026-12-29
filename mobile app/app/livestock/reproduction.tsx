import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  getAgeAppropriateCattlePhoto,
  V1_ASSETS,
  V1_COLORS,
  V1Header,
} from '../../components/livestock/v1/LivestockV1Shared';
import { useFarm } from '../../context/FarmContext';
import { useAuth, useLanguage } from '../../hooks';
import { fetchCowDashboardSummary, type CowRecord } from '../../services/livestockService';

export default function ReproductionTimelineScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { animalId } = useLocalSearchParams<{ animalId?: string }>();
  const { session } = useAuth();
  const { activeFarm } = useFarm();
  const { language } = useLanguage();
  const isTamil = language === 'ta';

  const sessionRef = useRef(session);
  sessionRef.current = session;

  const [loading, setLoading] = useState(true);
  const [eligibleFemales, setEligibleFemales] = useState<CowRecord[]>([]);
  const [selectedId, setSelectedId] = useState<string>(String(animalId || ''));

  const loadFemales = useCallback(async () => {
    const s = sessionRef.current;
    if (!s || !activeFarm?.farmId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const res = await fetchCowDashboardSummary(s, activeFarm.farmId);
    const females = res.cows.filter(
      (c) =>
        c.sex !== 'male' &&
        (c.cattleStage === 'adult_cow' || c.classification?.lifeStage === 'heifer')
    );
    setEligibleFemales(females);
    if (!selectedId && females.length > 0) {
      setSelectedId(females[0]._id);
    }
    setLoading(false);
  }, [activeFarm?.farmId, selectedId]);

  useEffect(() => {
    loadFemales();
  }, [loadFemales]);

  const selectedCow = useMemo(
    () => eligibleFemales.find((c) => c._id === selectedId) || null,
    [eligibleFemales, selectedId]
  );

  const timelineItems = [
    {
      key: 'last_heat',
      label: isTamil ? 'கடைசி சினை அறிகுறி தேதி' : 'Last Observed Heat Date',
      tag: isTamil ? 'பதிவு செய்யப்பட்டது' : 'Recorded',
      tagColor: V1_COLORS.secondaryGreen,
      value: isTamil ? 'பதிவு இல்லை' : 'Not recorded',
    },
    {
      key: 'next_heat',
      label: isTamil ? 'அடுத்த சினை கண்காணிப்பு நேரம்' : 'Estimated Next Heat Window',
      tag: isTamil ? 'மதிப்பீடு' : 'Estimated',
      tagColor: V1_COLORS.warning,
      value: isTamil ? 'பதிவுகள் தேவை' : 'Requires heat observation record',
    },
    {
      key: 'insemination',
      label: isTamil ? 'கடைசி சினை ஊசி / சேர்க்கை தேதி' : 'Last Breeding / Insemination Date',
      tag: isTamil ? 'பதிவு செய்யப்பட்டது' : 'Recorded',
      tagColor: V1_COLORS.secondaryGreen,
      value: isTamil ? 'பதிவு இல்லை' : 'Not recorded',
    },
    {
      key: 'preg_exam',
      label: isTamil ? 'சினை பரிசோதனை & நிலை' : 'Pregnancy Examination & Status',
      tag: isTamil ? 'மருத்துவர் உறுதிப்படுத்தல்' : 'Veterinary Confirmed',
      tagColor: V1_COLORS.primaryForest,
      value:
        selectedCow?.classification?.pregnancyStatus === 'pregnant'
          ? isTamil
            ? 'சினை உறுதி செய்யப்பட்டது'
            : 'Confirmed Pregnant'
          : isTamil
          ? 'பதிவு செய்யப்படவில்லை'
          : 'Not recorded',
    },
    {
      key: 'expected_calving',
      label: isTamil ? 'எதிர்பார்க்கப்படும் கன்று ஈனுதல் தேதி' : 'Expected Calving Date',
      tag: isTamil ? 'மதிப்பீடு' : 'Estimated',
      tagColor: V1_COLORS.warning,
      value: isTamil ? 'சினை உறுதிப்படுத்தல் தேவை' : 'Requires pregnancy exam date',
    },
    {
      key: 'actual_calving',
      label: isTamil ? 'உண்மையான கன்று ஈனுதல் தேதி' : 'Actual Calving Date',
      tag: isTamil ? 'பதிவு செய்யப்பட்டது' : 'Recorded',
      tagColor: V1_COLORS.secondaryGreen,
      value: isTamil ? 'பதிவு இல்லை' : 'Not recorded',
    },
    {
      key: 'vet_review',
      label: isTamil ? 'அடுத்த கால்நடை மருத்துவர் இனப்பெருக்க மதிப்பாய்வு' : 'Next Veterinary-Guided Breeding Review',
      tag: isTamil ? 'மருத்துவர் வழிகாட்டுதல்' : 'Veterinary Guided',
      tagColor: V1_COLORS.primaryForest,
      value: isTamil ? 'மருத்துவர் அறிவுறுத்தல் படி' : 'Per veterinarian guidance',
    },
  ];

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <V1Header
        title={isTamil ? 'இனப்பெருக்கக் காலவரிசை' : 'Reproduction'}
        subtitle={selectedCow?.name || selectedCow?.tagId || ''}
        onBack={() => router.back()}
        isTamil={isTamil}
      />

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={V1_COLORS.primaryForest} />
        </View>
      ) : eligibleFemales.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.title}>
            {isTamil ? 'தகுதியான பெண் கால்நடைகள் இல்லை' : 'No eligible female cattle'}
          </Text>
          <Text style={styles.metaText}>
            {isTamil
              ? 'இனப்பெருக்கக் காலவரிசை வயது வந்த பசுக்கள் மற்றும் இளம்பசுக்களுக்கு மட்டுமே பொருந்தும்.'
              : 'Reproductive timelines apply only to eligible adult cows and heifers.'}
          </Text>
        </View>
      ) : (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: Math.max(insets.bottom, 20) + 16 }}
        >
          <View style={styles.bannerWrap}>
            <Image source={V1_ASSETS.reproductionBg} style={styles.bannerImg} contentFit="cover" />
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {eligibleFemales.map((c) => {
              const active = c._id === selectedId;
              return (
                <Pressable
                  key={c._id}
                  onPress={() => setSelectedId(c._id)}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>
                    {c.name || c.tagId}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {selectedCow ? (
            <View style={styles.cowHeaderCard}>
              <View style={styles.thumbWrap}>
                <Image
                  source={getAgeAppropriateCattlePhoto(selectedCow)}
                  style={styles.thumb}
                  contentFit="cover"
                />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.title}>{selectedCow.name || selectedCow.tagId}</Text>
                <Text style={styles.metaText}>
                  {selectedCow.classification?.pregnancyStatus === 'pregnant'
                    ? isTamil
                      ? 'சினை நிலை: உறுதி செய்யப்பட்டது'
                      : 'Confirmed Pregnant'
                    : isTamil
                    ? 'சினை நிலை: பதிவு இல்லை'
                    : 'Pregnancy status not recorded'}
                </Text>
              </View>
            </View>
          ) : null}

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>
              {isTamil ? 'இனப்பெருக்கக் காலவரிசை' : 'Reproduction Timeline'}
            </Text>
            {timelineItems.map((item) => (
              <View key={item.key} style={styles.timelineRow}>
                <View style={styles.dot} />
                <View style={{ flex: 1, gap: 2 }}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.itemLabel}>{item.label}</Text>
                    <Text style={[styles.tagPill, { color: item.tagColor }]}>{item.tag}</Text>
                  </View>
                  <Text style={styles.metaText}>{item.value}</Text>
                </View>
              </View>
            ))}
          </View>

          <Pressable
            onPress={() => router.push('/livestock/breeding' as any)}
            style={styles.primaryBtn}
            accessibilityRole="button"
          >
            <Text style={styles.primaryBtnText}>
              + {isTamil ? 'இனப்பெருக்க நிகழ்வைப் பதிவு செய்' : 'Record Reproduction Event'}
            </Text>
          </Pressable>
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: V1_COLORS.pageBg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  bannerWrap: { height: 110, borderRadius: 16, overflow: 'hidden' },
  bannerImg: { width: '100%', height: '100%' },
  chip: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: V1_COLORS.border,
    backgroundColor: V1_COLORS.cardBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipActive: { backgroundColor: V1_COLORS.primaryForest, borderColor: V1_COLORS.primaryForest },
  chipText: { fontFamily: 'Figtree_600SemiBold', fontSize: 12.5, color: V1_COLORS.primaryText },
  chipTextActive: { color: '#FFFFFF' },
  cowHeaderCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: V1_COLORS.cardBg,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: V1_COLORS.border,
    padding: 12,
  },
  thumbWrap: { width: 54, height: 54, borderRadius: 12, overflow: 'hidden' },
  thumb: { width: '100%', height: '100%' },
  title: { fontFamily: 'Outfit_700Bold', fontSize: 16, color: V1_COLORS.primaryText },
  metaText: { fontFamily: 'Figtree_400Regular', fontSize: 12, color: V1_COLORS.secondaryText },
  card: {
    backgroundColor: V1_COLORS.cardBg,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: V1_COLORS.border,
    padding: 14,
    gap: 12,
  },
  sectionTitle: { fontFamily: 'Outfit_700Bold', fontSize: 15, color: V1_COLORS.primaryText },
  timelineRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: V1_COLORS.secondaryGreen,
    marginTop: 5,
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  itemLabel: { flex: 1, fontFamily: 'Figtree_700Bold', fontSize: 13, color: V1_COLORS.primaryText },
  tagPill: { fontFamily: 'Figtree_600SemiBold', fontSize: 11 },
  primaryBtn: {
    minHeight: 50,
    borderRadius: 14,
    backgroundColor: V1_COLORS.primaryForest,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: { fontFamily: 'Outfit_700Bold', fontSize: 14, color: '#FFFFFF' },
  emptyCard: {
    margin: 16,
    backgroundColor: V1_COLORS.cardBg,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: V1_COLORS.border,
    padding: 18,
    gap: 6,
  },
});
