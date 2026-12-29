import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { KrishiBottomNav } from '../../components/navigation/KrishiBottomNav';
import {
  TOOLS_COLORS,
  ToolEmptyState,
  ToolInputField,
  ToolLoadingState,
  ToolPrimaryButton,
  ToolScreenHeader,
  ToolSecondaryButton,
  ToolSectionCard,
} from '../../components/tools/ToolsShared';
import { useActiveFarmCrops } from '../../hooks/useActiveFarmCrops';
import { useAuth, useLanguage } from '../../hooks';
import {
  listSoilImprovementPlans,
  updateSoilImprovementPlanStep,
} from '../../services/soilHealthService';
import type { SoilImprovementPlanRecord, SoilImprovementStep } from '../../types/soilHealth';

const NEXT_STATUS: Record<SoilImprovementStep['status'], SoilImprovementStep['status']> = {
  pending: 'in_progress',
  in_progress: 'completed',
  completed: 'pending',
  skipped: 'pending',
};

export default function SoilImprovementPlanScreen() {
  const router = useRouter();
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
  const [noteText, setNoteText] = useState('');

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

  const activePlan = paramPlanId
    ? plans.find((p) => p.planId === paramPlanId) || plans[0]
    : plans[0];

  const handleToggleStep = async (plan: SoilImprovementPlanRecord, step: SoilImprovementStep) => {
    const nextStatus = NEXT_STATUS[step.status];
    const res = await updateSoilImprovementPlanStep({
      token,
      userId,
      farmId,
      planId: plan.planId,
      stepId: step.stepId,
      stepStatus: nextStatus,
    });
    if (res.ok && res.plan) {
      setPlans((prev) => prev.map((p) => (p.planId === plan.planId ? res.plan! : p)));
    }
  };

  const handleAddNote = async (plan: SoilImprovementPlanRecord) => {
    if (!noteText.trim()) return;
    const res = await updateSoilImprovementPlanStep({
      token,
      userId,
      farmId,
      planId: plan.planId,
      progressNote: noteText.trim(),
    });
    if (res.ok && res.plan) {
      setPlans((prev) => prev.map((p) => (p.planId === plan.planId ? res.plan! : p)));
      setNoteText('');
    }
  };

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <ToolScreenHeader
        title={isTamil ? 'மண் மேம்பாட்டுத் திட்டம்' : 'Soil Improvement Plan'}
        fallbackRoute="/tools/soil-health"
        isTamil={isTamil}
      />
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        {loading ? (
          <ToolLoadingState message={isTamil ? 'திட்டங்கள் ஏற்றுகிறது...' : 'Loading plans...'} />
        ) : !activePlan ? (
          <>
            <ToolEmptyState
              title={isTamil ? 'செயலில் திட்டம் இல்லை' : 'No Improvement Plan Yet'}
              body={
                isTamil
                  ? 'மண் வள பகுப்பாய்வு முடிவிலிருந்து புதிய மேம்பாட்டுத் திட்டத்தை உருவாக்கவும்.'
                  : 'Run a soil analysis first and tap "Create Soil Improvement Plan".'
              }
              isTamil={isTamil}
            />
            <ToolPrimaryButton
              label={isTamil ? 'மண் ஆலோசனைக்குச் செல்' : 'Go to Soil Health'}
              onPress={() => router.replace('/tools/soil-health')}
              isTamil={isTamil}
            />
          </>
        ) : (
          <>
            <ToolSectionCard
              title={isTamil ? activePlan.titleTa : activePlan.titleEn}
              isTamil={isTamil}
            >
              <Text style={styles.planMeta}>
                {isTamil ? 'நிலை:' : 'Status:'} {activePlan.status.toUpperCase()} •{' '}
                {activePlan.steps.filter((s) => s.status === 'completed').length}/{activePlan.steps.length}{' '}
                {isTamil ? 'நிறைவு' : 'Completed'}
              </Text>
              <View style={{ gap: 8, marginTop: 10 }}>
                {activePlan.steps.map((step) => (
                  <Pressable
                    key={step.stepId}
                    style={[styles.stepCard, step.status === 'completed' && styles.stepCardDone]}
                    onPress={() => handleToggleStep(activePlan, step)}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={styles.stepTitle}>{isTamil ? step.titleTa : step.titleEn}</Text>
                      <Text style={styles.stepStatus}>
                        {step.status === 'completed'
                          ? isTamil ? '✓ முடிந்தது (மாற்றத் தட்டவும்)' : '✓ Completed (tap to toggle)'
                          : step.status === 'in_progress'
                          ? isTamil ? '● செயல்பாட்டில் (முடிக்கத் தட்டவும்)' : '● In Progress (tap to complete)'
                          : isTamil ? '○ நிலுவையில் (தொடங்கத் தட்டவும்)' : '○ Pending (tap to start)'}
                      </Text>
                    </View>
                  </Pressable>
                ))}
              </View>
            </ToolSectionCard>

            <ToolSectionCard title={isTamil ? 'முன்னேற்றக் குறிப்பு சேர்' : 'Log Field Progress'} isTamil={isTamil}>
              <ToolInputField
                label={isTamil ? 'செயல்பாட்டு குறிப்பு' : 'Progress Note'}
                value={noteText}
                onChangeText={setNoteText}
                placeholder={isTamil ? 'எ.கா. தொழுஉரம் 2 டன் இடப்பட்டது' : 'e.g. Applied 2t FYM across East Plot'}
                multiline
                isTamil={isTamil}
              />
              <ToolPrimaryButton
                label={isTamil ? 'குறிப்பைச் சேமி' : 'Save Progress Note'}
                onPress={() => handleAddNote(activePlan)}
                isTamil={isTamil}
              />
            </ToolSectionCard>

            <ToolSecondaryButton
              label={isTamil ? 'முன்னேற்றப் பதிவைக் காண்க' : 'View Progress Timeline'}
              onPress={() =>
                router.push({
                  pathname: '/tools/soil-health-progress',
                  params: { farmId, planId: activePlan.planId },
                })
              }
              isTamil={isTamil}
            />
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
  planMeta: { fontFamily: 'Manrope_700Bold', fontSize: 13, color: TOOLS_COLORS.primary },
  stepCard: {
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: TOOLS_COLORS.border,
    backgroundColor: '#FFFFFF',
  },
  stepCardDone: { backgroundColor: TOOLS_COLORS.lightGreen, borderColor: TOOLS_COLORS.primary },
  stepTitle: { fontFamily: 'Manrope_600SemiBold', fontSize: 13, color: TOOLS_COLORS.textPrimary, lineHeight: 19 },
  stepStatus: { fontFamily: 'Manrope_700Bold', fontSize: 11, color: TOOLS_COLORS.dark, marginTop: 4 },
});
