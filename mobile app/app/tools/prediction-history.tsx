import React, { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { KrishiBottomNav } from '../../components/navigation/KrishiBottomNav';
import {
  TOOLS_COLORS,
  ToolEmptyState,
  ToolLoadingState,
  ToolOfflineNotice,
  ToolPrimaryButton,
  ToolScreenHeader,
  ToolSelectField,
  ToolsSearchBar,
} from '../../components/tools/ToolsShared';
import { useFarm } from '../../context/FarmContext';
import { useAuth, useLanguage } from '../../hooks';
import { fetchDiseasePredictionHistory } from '../../services/toolsDiseaseService';
import type { DiseaseDiagnosisRecord } from '../../types/tools';

export default function PredictionHistoryScreen() {
  const router = useRouter();
  const { session } = useAuth();
  const { farms } = useFarm();
  const { language } = useLanguage();
  const isTamil = language === 'ta';

  const [items, setItems] = useState<DiseaseDiagnosisRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [fromCache, setFromCache] = useState(false);
  const [query, setQuery] = useState('');
  const [farmFilter, setFarmFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  const loadHistory = useCallback(async () => {
    if (!session?.token || !session.user?.id) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await fetchDiseasePredictionHistory({
        token: session.token,
        userId: session.user.id,
        farmId: farmFilter !== 'all' ? farmFilter : undefined,
        status: statusFilter !== 'all' ? statusFilter : undefined,
      });
      setItems(res.items);
      setFromCache(res.fromCache);
    } finally {
      setLoading(false);
    }
  }, [farmFilter, session?.token, session?.user?.id, statusFilter]);

  useFocusEffect(
    useCallback(() => {
      loadHistory();
    }, [loadHistory])
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (farmFilter !== 'all' && item.farmId !== farmFilter) return false;
      if (statusFilter !== 'all' && item.predictionStatus !== statusFilter) return false;
      if (!q) return true;
      return `${item.cropName} ${item.predictedDisease || ''} ${item.farmName || ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [farmFilter, items, query, statusFilter]);

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <ToolScreenHeader
        title={isTamil ? 'பரிசோதனை வரலாறு' : 'Prediction History'}
        subtitle={
          isTamil
            ? 'சேமிக்கப்பட்ட பயிர் நோய் பரிசோதனைகள்'
            : 'Saved crop disease scans & results'
        }
        isTamil={isTamil}
      />

      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        {fromCache ? (
          <ToolOfflineNotice
            title={isTamil ? 'சேமிக்கப்பட்ட வரலாறு' : 'Cached History'}
            body={
              isTamil
                ? 'சேவையகத்தை அணுக முடியாததால் உள்ளூரில் சேமிக்கப்பட்ட பதிவுகள் காட்டப்படுகின்றன.'
                : 'Showing locally cached scan history while offline or reconnecting.'
            }
            isTamil={isTamil}
          />
        ) : null}

        <ToolsSearchBar
          value={query}
          onChangeText={setQuery}
          placeholder={
            isTamil
              ? 'பயிர், நோய் அல்லது பண்ணை தேடுக...'
              : 'Search by crop, disease, or farm...'
          }
          isTamil={isTamil}
        />

        {farms.length > 1 ? (
          <ToolSelectField
            label={isTamil ? 'பண்ணை' : 'Farm'}
            options={[
              { id: 'all', label: isTamil ? 'அனைத்து பண்ணைகள்' : 'All Farms' },
              ...farms.map((f) => ({ id: f.farmId, label: f.name })),
            ]}
            selected={farmFilter}
            onSelect={setFarmFilter}
            isTamil={isTamil}
          />
        ) : null}

        <ToolSelectField
          label={isTamil ? 'நிலை' : 'Status'}
          options={[
            { id: 'all', label: isTamil ? 'அனைத்தும்' : 'All' },
            { id: 'success', label: isTamil ? 'கணிக்கப்பட்டது' : 'Detected' },
            { id: 'healthy', label: isTamil ? 'ஆரோக்கியம்' : 'Healthy' },
            { id: 'uncertain', label: isTamil ? 'நிச்சயமற்றது' : 'Uncertain' },
            { id: 'unsupported_crop', label: isTamil ? 'ஆதரவு இல்லை' : 'Unsupported' },
          ]}
          selected={statusFilter}
          onSelect={setStatusFilter}
          isTamil={isTamil}
        />

        {loading ? (
          <ToolLoadingState
            message={
              isTamil ? 'வரலாறு ஏற்றப்படுகிறது...' : 'Loading prediction history...'
            }
          />
        ) : filtered.length === 0 ? (
          <View style={styles.emptyWrap}>
            <ToolEmptyState
              title={isTamil ? 'பரிசோதனை வரலாறு இல்லை' : 'No Prediction History Yet'}
              body={
                isTamil
                  ? 'நீங்கள் பயிர் படங்களைப் பரிசோதித்த பின் உண்மையான பதிவுகள் இங்கே தோன்றும்.'
                  : 'Scan an active crop photograph in Crop Disease Prediction to save and review results here.'
              }
              isTamil={isTamil}
            />
            <ToolPrimaryButton
              label={
                isTamil ? 'பயிர் நோய் பரிசோதனைக்குச் செல்' : 'Go to Crop Disease Scan'
              }
              onPress={() => router.push('/tools/disease-prediction' as never)}
              isTamil={isTamil}
            />
          </View>
        ) : (
          filtered.map((item) => (
            <Pressable
              key={item.diagnosisId}
              style={styles.card}
              onPress={() =>
                router.push({
                  pathname: '/tools/disease-result',
                  params: { diagnosisId: item.diagnosisId },
                } as never)
              }
            >
              <View style={styles.cardTop}>
                <Text style={styles.title}>
                  {item.predictedDisease || item.predictionStatus.replace('_', ' ')}
                </Text>
                <Text style={styles.badge}>
                  {item.predictionStatus.toUpperCase()}
                </Text>
              </View>
              <Text style={styles.meta}>
                {item.cropName}
                {item.farmName ? ` · ${item.farmName}` : ''}
                {typeof item.rawModelScore === 'number'
                  ? ` · ${(item.rawModelScore * 100).toFixed(1)}%`
                  : ''}
              </Text>
              <Text style={styles.date}>
                {new Date(item.createdAt).toLocaleString()}
              </Text>
            </Pressable>
          ))
        )}
      </ScrollView>
      <KrishiBottomNav activeTab="tools" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: TOOLS_COLORS.bg },
  scroll: { flex: 1 },
  content: { padding: 16, paddingBottom: 100, gap: 12 },
  emptyWrap: { gap: 12 },
  card: {
    backgroundColor: TOOLS_COLORS.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: TOOLS_COLORS.border,
    padding: 14,
    gap: 4,
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    flex: 1,
    fontFamily: 'Sora_700Bold',
    fontSize: 14.5,
    color: TOOLS_COLORS.textPrimary,
  },
  badge: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 10,
    color: TOOLS_COLORS.primary,
    backgroundColor: TOOLS_COLORS.lightGreen,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  meta: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 12.5,
    color: TOOLS_COLORS.textSecondary,
  },
  date: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 11,
    color: TOOLS_COLORS.textSecondary,
  },
});
