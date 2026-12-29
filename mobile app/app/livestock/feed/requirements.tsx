import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import {
  FeedCategoryThumb,
  FeedScreenHeader,
  FeedSummaryGrid,
} from '../../../components/livestock/feed/FeedSharedComponents';
import { useFarm } from '../../../context/FarmContext';
import { useAuth, useLanguage } from '../../../hooks';
import {
  fetchFarmFeedPlanSummary,
  type FarmFeedPlanSummary,
} from '../../../services/cattleFeedPlanService';

const REQ_BANNER = require('../../../assets/images/livestock/feed/farm-requirements.webp');

export default function FarmFeedRequirementsScreen() {
  const router = useRouter();
  const { session } = useAuth();
  const { activeFarm } = useFarm();
  const { language } = useLanguage();
  const lang = language === 'ta' ? 'ta' : 'en';
  const isTamil = lang === 'ta';

  const sessionRef = useRef(session);
  sessionRef.current = session;

  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState<FarmFeedPlanSummary | null>(null);
  const [fromCache, setFromCache] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      const s = sessionRef.current;
      if (!s || !activeFarm?.farmId) {
        setLoading(false);
        return;
      }
      setLoading(true);
      const res = await fetchFarmFeedPlanSummary(s, activeFarm.farmId);
      if (!active) return;
      setSummary(res.summary);
      setFromCache(res.fromCache);
      setLoading(false);
    }
    load();
    return () => {
      active = false;
    };
  }, [activeFarm?.farmId]);

  const summaryItems = [
    {
      key: 'total',
      label: isTamil ? 'மொத்த கால்நடைகள்' : 'Total Cattle',
      value: String(summary?.totalCattle ?? 0),
    },
    {
      key: 'active',
      label: isTamil ? 'செயலில் திட்டங்கள்' : 'With Active Plans',
      value: String(summary?.cattleWithActivePlans ?? 0),
      accent: '#08752B',
    },
    {
      key: 'without',
      label: isTamil ? 'திட்டமில்லாதவை' : 'Without Plans',
      value: String(summary?.cattleWithoutPlans ?? 0),
    },
    {
      key: 'review',
      label: isTamil ? 'மதிப்பாய்வு தேவை' : 'Needs Review',
      value: String(summary?.plansRequiringReview ?? 0),
      accent: (summary?.plansRequiringReview ?? 0) > 0 ? '#B45309' : '#142A10',
    },
  ];

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <FeedScreenHeader
        title={isTamil ? 'பண்ணை தீவனத் தேவைகள்' : 'Farm Feed Requirements'}
        subtitle={activeFarm?.name || ''}
        onBack={() => router.back()}
        isTamil={isTamil}
      />

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#08752B" />
        </View>
      ) : (
        <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.content}>
          <View style={styles.bannerWrap}>
            <Image source={REQ_BANNER} style={styles.bannerImg} contentFit="cover" contentPosition="top" />
          </View>

          {fromCache ? (
            <View style={styles.warnBanner}>
              <Text style={styles.warnText}>
                {isTamil ? 'ஆஃப்லைன் சேமித்த தரவு' : 'Offline cached summary'}
              </Text>
            </View>
          ) : null}

          <FeedSummaryGrid items={summaryItems} isTamil={isTamil} />

          <View style={styles.infoBanner}>
            <Text style={styles.infoText}>
              {isTamil
                ? 'செயலில் உள்ள திட்டங்களின் அடிப்படையில் கணக்கிடப்பட்ட திட்டமிட்ட தேவை மட்டுமே — உண்மையான நுகர்வு அல்லது இருப்புக் கழிப்பு அல்ல.'
                : 'Calculated strictly from active feed plans. These are planned requirements only, not actual consumption or stock deductions.'}
            </Text>
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>
              {isTamil ? 'தினசரி திட்டமிட்ட தீவனத் தேவை' : 'Daily Planned Requirements'}
            </Text>

            {!summary || summary.combinedIngredients.length === 0 ? (
              <Text style={styles.metaText}>
                {isTamil
                  ? 'செயலில் உள்ள தீவனத் திட்டங்கள் எதுவும் இல்லை.'
                  : 'No active feed plans found for this farm.'}
              </Text>
            ) : (
              summary.combinedIngredients.map((ing) => (
                <View key={`${ing.feedId}:${ing.unit}`} style={styles.ingRow}>
                  <FeedCategoryThumb category={ing.category} size={38} />
                  <Text style={styles.ingName} numberOfLines={1}>
                    {ing.feedName[lang]}
                  </Text>
                  <Text style={styles.ingQty}>
                    {ing.totalDailyQuantity} {ing.unit}/{isTamil ? 'நாள்' : 'day'}
                  </Text>
                </View>
              ))
            )}
          </View>

          <View style={styles.costCard}>
            <View style={styles.costRow}>
              <Text style={styles.metaText}>
                {isTamil ? 'மதிப்பிடப்பட்ட தினசரி செலவு' : 'Estimated Daily Cost'}
              </Text>
              <Text style={styles.costVal}>
                {summary?.combinedDailyEstimatedCostINR !== null &&
                summary?.combinedDailyEstimatedCostINR !== undefined
                  ? `₹${summary.combinedDailyEstimatedCostINR}`
                  : '—'}
              </Text>
            </View>
            <View style={styles.costRow}>
              <Text style={styles.metaText}>
                {isTamil ? 'மதிப்பிடப்பட்ட மாதாந்திர செலவு' : 'Estimated Monthly Cost'}
              </Text>
              <Text style={styles.costVal}>
                {summary?.combinedMonthlyEstimatedCostINR !== null &&
                summary?.combinedMonthlyEstimatedCostINR !== undefined
                  ? `₹${summary.combinedMonthlyEstimatedCostINR}`
                  : '—'}
              </Text>
            </View>
            {summary?.partialCost ? (
              <Text style={styles.warnText}>
                {isTamil
                  ? `${summary.missingPricePlansCount} திட்டங்களில் விலை விவரம் முழுமையாக இல்லை.`
                  : `${summary.missingPricePlansCount} active plan(s) have missing prices (partial cost estimate).`}
              </Text>
            ) : null}
          </View>
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { padding: 16, gap: 12 },
  bannerWrap: { height: 112, borderRadius: 16, overflow: 'hidden' },
  bannerImg: { width: '100%', height: '100%' },
  infoBanner: { backgroundColor: '#EDF5FF', borderRadius: 12, padding: 12 },
  infoText: { fontFamily: 'Manrope_500Medium', fontSize: 12, color: '#1E3A8A' },
  warnBanner: { backgroundColor: '#FFF4D6', borderRadius: 12, padding: 12 },
  warnText: { fontFamily: 'Manrope_600SemiBold', fontSize: 12, color: '#92400E' },
  card: {
    backgroundColor: '#FAFDF9',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#DCE8D6',
    padding: 14,
    gap: 10,
  },
  sectionTitle: { fontFamily: 'Sora_700Bold', fontSize: 15, color: '#142A10' },
  metaText: { fontFamily: 'Manrope_500Medium', fontSize: 12.5, color: '#536052' },
  ingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E1E9DD',
    padding: 10,
  },
  ingName: { flex: 1, fontFamily: 'Sora_700Bold', fontSize: 13.5, color: '#142A10' },
  ingQty: { fontFamily: 'Manrope_700Bold', fontSize: 13, color: '#08752B' },
  costCard: {
    backgroundColor: '#EDF6E5',
    borderRadius: 16,
    padding: 14,
    gap: 8,
  },
  costRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  costVal: { fontFamily: 'Sora_800ExtraBold', fontSize: 15, color: '#164521' },
});
