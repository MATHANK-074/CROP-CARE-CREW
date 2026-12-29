import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { KrishiBottomNav } from '../../components/navigation/KrishiBottomNav';
import {
  TOOLS_COLORS,
  ToolEmptyState,
  ToolLoadingState,
  ToolScreenHeader,
  ToolSectionCard,
} from '../../components/tools/ToolsShared';
import { useActiveFarmCrops } from '../../hooks/useActiveFarmCrops';
import { useAuth, useLanguage } from '../../hooks';
import { listSoilImprovementPlans } from '../../services/soilHealthService';
import type { SoilImprovementPlanRecord } from '../../types/soilHealth';

export default function SoilHealthProgressScreen() {
  const { farmId: paramFarmId, planId: paramPlanId } = useLocalSearchParams<{ farmId?: string; planId?: string }>();
  const { session } = useAuth();
  const { language } = useLanguage();
  const isTamil = language === 'ta';
  const token = session?.token || null;
  const userId = session?.user?.id || 'guest';

  const { activeFarmId, farms } = useActiveFarmCrops();
  const farmId = String(paramFarmId || activeFarmId || farms[0]?.farmId || '');

  const [plans, setPlans] = useState<SoilImprovementPlanRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!farmId) {
      setLoading(false);
      return;
    }
    let active = true;
    listSoilImprovementPlans(token, userId, farmId)
      .then(({ plans: list }) => {
        if (active) setPlans(list);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [farmId, token, userId]);

  const plan = paramPlanId ? plans.find((p) => p.planId === paramPlanId) || plans[0] : plans[0];

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <ToolScreenHeader
        title={isTamil ? 'மண் மேம்பாட்டு முன்னேற்றம்' : 'Soil Improvement Progress'}
        fallbackRoute="/tools/soil-improvement-plan"
        isTamil={isTamil}
      />
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        {loading ? (
          <ToolLoadingState message={isTamil ? 'ஏற்றுகிறது...' : 'Loading progress...'} />
        ) : !plan ? (
          <ToolEmptyState
            title={isTamil ? 'முன்னேற்றப் பதிவு இல்லை' : 'No Progress Data'}
            body={isTamil ? 'முதலில் மண் மேம்பாட்டுத் திட்டத்தைத் தொடங்கவும்.' : 'Create a soil improvement plan to track progress.'}
            isTamil={isTamil}
          />
        ) : (
          <>
            <ToolSectionCard title={isTamil ? plan.titleTa : plan.titleEn} isTamil={isTamil}>
              {(() => {
                const done = plan.steps.filter((s) => s.status === 'completed').length;
                const total = plan.steps.length || 1;
                const pct = Math.round((done / total) * 100);
                return (
                  <>
                    <Text style={styles.pctText}>
                      {pct}% ({done}/{total} {isTamil ? 'படிகள் முடிந்தது' : 'steps completed'})
                    </Text>
                    <View style={styles.barTrack}>
                      <View style={[styles.barFill, { width: `${pct}%` }]} />
                    </View>
                  </>
                );
              })()}
            </ToolSectionCard>

            <ToolSectionCard title={isTamil ? 'வயல் செயல்பாட்டுப் பதிவுகள்' : 'Field Progress Logs'} isTamil={isTamil}>
              {plan.progressLogs.length === 0 ? (
                <Text style={styles.emptyNote}>
                  {isTamil ? 'இதுவரை குறிப்புகள் எதுவும் சேர்க்கப்படவில்லை.' : 'No field progress notes logged yet.'}
                </Text>
              ) : (
                plan.progressLogs.map((log) => (
                  <View key={log.logId} style={styles.logItem}>
                    <Text style={styles.logDate}>
                      {String(log.date).slice(0, 10)} • {log.completedCount} {isTamil ? 'முடிந்தது' : 'completed'}
                    </Text>
                    <Text style={styles.logNote}>{log.note}</Text>
                  </View>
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
  pctText: { fontFamily: 'Sora_700Bold', fontSize: 15, color: TOOLS_COLORS.dark, marginBottom: 8 },
  barTrack: { height: 10, borderRadius: 6, backgroundColor: TOOLS_COLORS.lightGreen, overflow: 'hidden' },
  barFill: { height: 10, backgroundColor: TOOLS_COLORS.primary },
  emptyNote: { fontFamily: 'Manrope_500Medium', fontSize: 13, color: TOOLS_COLORS.textSecondary },
  logItem: { paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: TOOLS_COLORS.border },
  logDate: { fontFamily: 'Manrope_700Bold', fontSize: 12, color: TOOLS_COLORS.primary },
  logNote: { fontFamily: 'Manrope_500Medium', fontSize: 13, color: TOOLS_COLORS.textPrimary, marginTop: 2 },
});
