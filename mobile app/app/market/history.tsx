import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BackArrowIcon } from '../../components/profile/ProfileIcons';
import { useLanguage, useModuleNavigation } from '../../hooks';
import {
  getLocalMarketCommodities,
  queryLocalMarketPrices,
} from '../../services/market/marketDb';
import { filterSupportedCommodities } from '../../data/marketCommodityRegistry';
import { formatMarketPriceWithUnit } from '../../utils/marketPriceFormat';
import type { MarketCommoditySummary, MarketPriceRecord } from '../../types/market';

export default function PriceHistoryScreen() {
  const insets = useSafeAreaInsets();
  const { language } = useLanguage();
  const isTamil = language === 'ta';
  const { handleBack } = useModuleNavigation({ initialTab: 'main', fallbackRoute: '/market' });

  const [commodities, setCommodities] = useState<MarketCommoditySummary[]>([]);
  const [selectedCommodity, setSelectedCommodity] = useState('');
  const [selectedMarket, setSelectedMarket] = useState('');
  const [records, setRecords] = useState<MarketPriceRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getLocalMarketCommodities()
      .then((list) => {
        const supported = filterSupportedCommodities(list);
        setCommodities(supported);
        if (supported.length > 0 && !selectedCommodity) {
          setSelectedCommodity(supported[0].commodity);
        }
      })
      .finally(() => setLoading(false));
  }, [selectedCommodity]);

  const loadHistory = useCallback(async () => {
    if (!selectedCommodity) return;
    setLoading(true);
    try {
      const res = await queryLocalMarketPrices({
        commodity: selectedCommodity,
        market: selectedMarket || undefined,
        limit: 100,
      });
      setRecords(res.records);
    } finally {
      setLoading(false);
    }
  }, [selectedCommodity, selectedMarket]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const markets = Array.from(new Set(records.map((r) => r.market)));
  const uniqueDates = Array.from(new Set(records.map((r) => r.arrivalDate)));

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <View style={[styles.headerRow, { paddingTop: Math.max(insets.top, 12) + 6 }]}>
        <Pressable onPress={handleBack} style={styles.backBtn} accessibilityRole="button">
          <BackArrowIcon size={20} color="#142A10" />
        </Pressable>
        <View style={styles.headerTitles}>
          <Text style={[styles.headerTitle, isTamil && styles.tamilBold]}>
            {isTamil ? 'விலை வரலாறு' : 'Price History'}
          </Text>
          <Text style={[styles.headerSub, isTamil && styles.tamilBody]}>
            {isTamil ? 'சந்தைகளின் உண்மையான பதிவுத் தேதிகள்' : 'Actual observed market dates'}
          </Text>
        </View>
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        <Text style={[styles.label, isTamil && styles.tamilBold]}>
          {isTamil ? 'பயிர்' : 'Commodity'}
        </Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
          {commodities.slice(0, 30).map((c) => (
            <Pressable
              key={c.commodityKey}
              onPress={() => {
                setSelectedCommodity(c.commodity);
                setSelectedMarket('');
              }}
              style={[styles.chip, selectedCommodity === c.commodity && styles.chipActive]}
            >
              <Text
                style={[styles.chipText, selectedCommodity === c.commodity && styles.chipTextActive]}
              >
                {c.commodityTa && isTamil ? c.commodityTa : c.commodity}
              </Text>
            </Pressable>
          ))}
        </ScrollView>

        {markets.length > 0 ? (
          <>
            <Text style={[styles.label, isTamil && styles.tamilBold]}>
              {isTamil ? 'சந்தை' : 'Market'}
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
              <Pressable
                onPress={() => setSelectedMarket('')}
                style={[styles.chip, !selectedMarket && styles.chipActive]}
              >
                <Text style={[styles.chipText, !selectedMarket && styles.chipTextActive]}>
                  {isTamil ? 'அனைத்தும்' : 'All'}
                </Text>
              </Pressable>
              {markets.slice(0, 20).map((m) => (
                <Pressable
                  key={m}
                  onPress={() => setSelectedMarket(m)}
                  style={[styles.chip, selectedMarket === m && styles.chipActive]}
                >
                  <Text style={[styles.chipText, selectedMarket === m && styles.chipTextActive]}>
                    {m}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </>
        ) : null}

        {uniqueDates.length <= 1 ? (
          <View style={styles.infoCard}>
            <Text style={[styles.infoText, isTamil && styles.tamilBody]}>
              {isTamil
                ? 'தற்போது ஒரே ஒரு சந்தை தேதி மட்டுமே உள்ளது. 7-நாள் அல்லது 30-நாள் போக்குகள் செயற்கையாகக் கணக்கிடப்படவில்லை; தினசரி தரவு சேரும்போது வரலாறு இங்கே காட்டப்படும்.'
                : 'Only one observation date is available in the current dataset. Artificial 7-day or 30-day trends are not generated; more history will appear as daily observations accumulate.'}
            </Text>
          </View>
        ) : null}

        {loading ? (
          <ActivityIndicator size="large" color="#164521" style={{ marginTop: 24 }} />
        ) : records.length === 0 ? (
          <View style={styles.card}>
            <Text style={[styles.muted, isTamil && styles.tamilBody]}>
              {isTamil ? 'வரலாற்றுப் பதிவுகள் இல்லை.' : 'No historical observations available.'}
            </Text>
          </View>
        ) : (
          records.map((r) => (
            <View key={r.recordKey} style={styles.card}>
              <View style={styles.rowBetween}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.dateTitle}>{r.arrivalDate}</Text>
                  <Text style={styles.muted}>
                    {r.market}, {r.district}
                    {r.variety ? ` · ${r.variety}` : ''}
                  </Text>
                </View>
                <Text style={styles.modalPrice}>
                  {formatMarketPriceWithUnit(r.modalPrice, r, isTamil)}
                </Text>
              </View>
            </View>
          ))
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF' },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingBottom: 10,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#F6FAF3',
    borderWidth: 1,
    borderColor: '#DCE8D6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitles: { flex: 1, minWidth: 0 },
  headerTitle: { fontFamily: 'Sora_800ExtraBold', fontSize: 19, color: '#142A10' },
  headerSub: { fontFamily: 'Manrope_500Medium', fontSize: 12, color: '#536052' },
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: 16, paddingBottom: 24, gap: 10 },
  label: { fontFamily: 'Sora_700Bold', fontSize: 13, color: '#142A10', marginTop: 4 },
  chipRow: { gap: 6 },
  chip: {
    minHeight: 38,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#DCE8D6',
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
  },
  chipActive: { backgroundColor: '#164521', borderColor: '#164521' },
  chipText: { fontFamily: 'Manrope_600SemiBold', fontSize: 12, color: '#142A10' },
  chipTextActive: { color: '#FFFFFF' },
  infoCard: { backgroundColor: '#EDF6E5', borderRadius: 14, padding: 12 },
  infoText: { fontFamily: 'Manrope_500Medium', fontSize: 12.5, lineHeight: 18, color: '#164521' },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E3E9DF',
    padding: 12,
  },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  dateTitle: { fontFamily: 'Sora_700Bold', fontSize: 14, color: '#142A10' },
  modalPrice: { fontFamily: 'Sora_800ExtraBold', fontSize: 15.5, color: '#08752B' },
  muted: { fontFamily: 'Manrope_500Medium', fontSize: 12, color: '#536052' },
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
  tamilBody: { fontFamily: 'NotoSansTamil_500Medium' },
});
