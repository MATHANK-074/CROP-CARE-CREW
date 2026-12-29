import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { KrishiBottomNav } from '../../components/navigation/KrishiBottomNav';
import {
  TOOLS_COLORS,
  ToolEmptyState,
  ToolErrorState,
  ToolLoadingState,
  ToolPrimaryButton,
  ToolScreenHeader,
  ToolSectionCard,
} from '../../components/tools/ToolsShared';
import { useActiveFarmCrops } from '../../hooks/useActiveFarmCrops';
import { useAuth, useLanguage } from '../../hooks';
import {
  compareFarmSoilTests,
  listFarmSoilAdvisories,
  listFarmSoilTests,
} from '../../services/soilHealthService';
import type { SoilAdvisoryRecord, SoilTestInput } from '../../types/soilHealth';

export default function SoilHealthHistoryScreen() {
  const router = useRouter();
  const { farmId: paramFarmId } = useLocalSearchParams<{ farmId?: string }>();
  const { session } = useAuth();
  const { language } = useLanguage();
  const isTamil = language === 'ta';
  const token = session?.token || null;
  const userId = session?.user?.id || 'guest';

  const { activeFarmId, farms } = useActiveFarmCrops();
  const farmId = String(paramFarmId || activeFarmId || farms[0]?.farmId || '');

  const [advisories, setAdvisories] = useState<SoilAdvisoryRecord[]>([]);
  const [tests, setTests] = useState<SoilTestInput[]>([]);
  const [loading, setLoading] = useState(true);
  const [compareResult, setCompareResult] = useState<{
    comparable: boolean;
    mismatchReasonsEn: string[];
    mismatchReasonsTa: string[];
    deltas: Array<{ parameter: string; previousValue: number; currentValue: number; delta: number; unit: string }>;
  } | null>(null);
  const [compareError, setCompareError] = useState<string | null>(null);

  useEffect(() => {
    if (!farmId) {
      setLoading(false);
      return;
    }
    let active = true;
    Promise.all([
      listFarmSoilAdvisories(token, userId, farmId),
      listFarmSoilTests(token, userId, farmId),
    ])
      .then(([advRes, testRes]) => {
        if (!active) return;
        setAdvisories(advRes.advisories);
        setTests(testRes.tests);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [farmId, token, userId]);

  const handleCompareLatestTwo = async () => {
    if (tests.length < 2) return;
    setCompareError(null);
    const curr = tests[0].testId || '';
    const prev = tests[1].testId || '';
    const res = await compareFarmSoilTests({ token, farmId, previousTestId: prev, currentTestId: curr });
    if (!res.ok || !res.comparison) {
      setCompareError(res.message || 'Unable to compare');
      return;
    }
    setCompareResult(res.comparison);
  };

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <ToolScreenHeader
        title={isTamil ? 'மண் பரிசோதனை வரலாறு' : 'Soil Health History & Compare'}
        fallbackRoute="/tools/soil-health"
        isTamil={isTamil}
      />
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        {loading ? (
          <ToolLoadingState message={isTamil ? 'ஏற்றுகிறது...' : 'Loading history...'} />
        ) : (
          <>
            {tests.length >= 2 ? (
              <ToolSectionCard title={isTamil ? 'கடைசி இரு பரிசோதனைகள் ஒப்பீடு' : 'Historical Soil Comparison'} isTamil={isTamil}>
                <ToolPrimaryButton
                  label={isTamil ? 'கடைசி இரு அறிக்கைகளை ஒப்பிடு' : 'Compare Latest 2 Lab Tests'}
                  onPress={handleCompareLatestTwo}
                  isTamil={isTamil}
                />
                {compareError ? <ToolErrorState title={compareError} body="" isTamil={isTamil} /> : null}
                {compareResult ? (
                  compareResult.comparable ? (
                    <View style={{ marginTop: 10, gap: 4 }}>
                      {compareResult.deltas.map((d) => (
                        <Text key={d.parameter} style={styles.deltaRow}>
                          {d.parameter.toUpperCase()}: {d.previousValue} → {d.currentValue} {d.unit} ({d.delta >= 0 ? `+${d.delta}` : d.delta})
                        </Text>
                      ))}
                    </View>
                  ) : (
                    <View style={{ marginTop: 10 }}>
                      {(isTamil ? compareResult.mismatchReasonsTa : compareResult.mismatchReasonsEn).map((r, i) => (
                        <Text key={i} style={styles.mismatchText}>
                          ⚠ {r}
                        </Text>
                      ))}
                    </View>
                  )
                ) : null}
              </ToolSectionCard>
            ) : null}

            <ToolSectionCard title={isTamil ? 'சேமிக்கப்பட்ட ஆலோசனைகள்' : 'Past Soil Advisories'} isTamil={isTamil}>
              {advisories.length === 0 ? (
                <ToolEmptyState
                  title={isTamil ? 'வரலாறு இல்லை' : 'No Advisories Yet'}
                  body={isTamil ? 'முதல் மண் வள பகுப்பாய்வை இயக்கவும்.' : 'Run your first soil health analysis to build history.'}
                  isTamil={isTamil}
                />
              ) : (
                advisories.map((adv) => (
                  <Pressable
                    key={adv.advisoryId}
                    style={styles.card}
                    onPress={() =>
                      router.push({
                        pathname: '/tools/soil-health-result',
                        params: { advisoryId: adv.advisoryId, farmId: adv.farmId },
                      })
                    }
                  >
                    <Text style={styles.cardTitle}>
                      {adv.cropName || (isTamil ? 'பொது மண் அறிக்கை' : 'General Soil Advisory')}
                    </Text>
                    <Text style={styles.cardMeta}>
                      {adv.createdAt ? String(adv.createdAt).slice(0, 10) : ''} • {adv.evaluation.providedParameterCount}/12 {isTamil ? 'அளவுகள்' : 'params'}
                      {adv.offlinePending ? ' • Pending Sync' : ''}
                    </Text>
                  </Pressable>
                ))
              )}
            </ToolSectionCard>
          </>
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
  card: {
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: TOOLS_COLORS.border,
    backgroundColor: '#FFFFFF',
    marginBottom: 8,
  },
  cardTitle: { fontFamily: 'Manrope_700Bold', fontSize: 14, color: TOOLS_COLORS.dark },
  cardMeta: { fontFamily: 'Manrope_500Medium', fontSize: 12, color: TOOLS_COLORS.textSecondary, marginTop: 3 },
  deltaRow: { fontFamily: 'Manrope_600SemiBold', fontSize: 13, color: TOOLS_COLORS.textPrimary },
  mismatchText: { fontFamily: 'Manrope_600SemiBold', fontSize: 12, color: '#9A3412', marginTop: 3 },
});
