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
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  V1_ASSETS,
  V1_COLORS,
  V1Header,
} from '../../components/livestock/v1/LivestockV1Shared';
import { useFarm } from '../../context/FarmContext';
import { useAuth, useLanguage } from '../../hooks';
import {
  confirmTaskActivity,
  fetchFarmTasks,
  type FarmTaskItem,
} from '../../services/farmModulesService';
import { resolveTaskActivityRoute } from '../../services/taskActivityRouter';

type CareTab = 'today' | 'pending' | 'completed';

export default function CattleCareActivitiesScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { session } = useAuth();
  const { activeFarmId } = useFarm();
  const { language } = useLanguage();
  const isTamil = language === 'ta';

  const sessionRef = useRef(session);
  sessionRef.current = session;

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [tab, setTab] = useState<CareTab>('today');
  const [animalFilter, setAnimalFilter] = useState<string>('all');
  const [tasks, setTasks] = useState<FarmTaskItem[]>([]);
  const [selectedTaskIds, setSelectedTaskIds] = useState<string[]>([]);

  const loadTasks = useCallback(async () => {
    const s = sessionRef.current;
    if (!s || !activeFarmId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const res = await fetchFarmTasks(s, activeFarmId);
    if (res.ok && Array.isArray(res.data?.tasks)) {
      setTasks(
        res.data.tasks.filter(
          (t) =>
            (t.taskDomain === 'cattle_care' || t.taskDomain === 'cattle_feeding') &&
            t.status !== 'cancelled' &&
            t.status !== 'skipped'
        )
      );
    }
    setLoading(false);
  }, [activeFarmId]);

  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

  const animalNames = useMemo(
    () => Array.from(new Set(tasks.map((t) => t.animalName || '').filter(Boolean))),
    [tasks]
  );

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (animalFilter !== 'all' && t.animalName !== animalFilter) return false;
      if (tab === 'completed') return t.status === 'done';
      if (tab === 'pending') return t.status !== 'done';
      return t.status !== 'done' && (t.isDueToday || t.isOverdue || true);
    });
  }, [tasks, animalFilter, tab]);

  const toggleTask = (taskId: string) => {
    setSelectedTaskIds((prev) =>
      prev.includes(taskId) ? prev.filter((id) => id !== taskId) : [...prev, taskId]
    );
  };

  const handleMarkSelectedCompleted = async () => {
    const s = sessionRef.current;
    if (!s || !activeFarmId || selectedTaskIds.length === 0 || submitting) return;
    setSubmitting(true);
    for (const tid of selectedTaskIds) {
      await confirmTaskActivity(s, activeFarmId, tid, {
        idempotencyKey: `care_batch_${tid}_${Date.now()}`,
      });
    }
    setSelectedTaskIds([]);
    await loadTasks();
    setSubmitting(false);
  };

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <V1Header
        title={isTamil ? 'பராமரிப்புப் பணிகள்' : 'Care Activities'}
        subtitle={`${filteredTasks.length} ${isTamil ? 'பணிகள்' : 'tasks'}`}
        onBack={() => router.back()}
        isTamil={isTamil}
      />

      <View style={styles.tabWrap}>
        {(
          [
            { id: 'today', en: 'Today', ta: 'இன்று' },
            { id: 'pending', en: 'Pending', ta: 'நிலுவை' },
            { id: 'completed', en: 'Completed', ta: 'முடிந்தது' },
          ] as const
        ).map((t) => (
          <Pressable
            key={t.id}
            onPress={() => setTab(t.id)}
            style={[styles.tabBtn, tab === t.id && styles.tabBtnActive]}
          >
            <Text style={[styles.tabText, tab === t.id && styles.tabTextActive]}>
              {isTamil ? t.ta : t.en}
            </Text>
          </Pressable>
        ))}
      </View>

      {animalNames.length > 0 ? (
        <View style={{ paddingVertical: 8, backgroundColor: V1_COLORS.cardBg }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
            <Pressable
              onPress={() => setAnimalFilter('all')}
              style={[styles.chip, animalFilter === 'all' && styles.chipActive]}
            >
              <Text style={[styles.chipText, animalFilter === 'all' && styles.chipTextActive]}>
                {isTamil ? 'அனைத்து கால்நடைகள்' : 'All Cattle'}
              </Text>
            </Pressable>
            {animalNames.map((name) => (
              <Pressable
                key={name}
                onPress={() => setAnimalFilter(name)}
                style={[styles.chip, animalFilter === name && styles.chipActive]}
              >
                <Text style={[styles.chipText, animalFilter === name && styles.chipTextActive]}>
                  {name}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      ) : null}

      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.listContent}>
        <View style={styles.bannerWrap}>
          <Image source={V1_ASSETS.cattleCareBg} style={styles.bannerImg} contentFit="cover" />
        </View>

        {loading ? (
          <ActivityIndicator size="large" color={V1_COLORS.primaryForest} style={{ marginTop: 24 }} />
        ) : filteredTasks.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>
              {tab === 'completed'
                ? isTamil
                  ? 'முடிந்த பணிகள் இல்லை'
                  : 'No completed care activities yet'
                : isTamil
                ? 'நிலுவைப் பணிகள் இல்லை'
                : 'No pending cattle care activities'}
            </Text>
            <Text style={styles.metaText}>
              {isTamil
                ? 'கால்நடைகளைப் பதிவு செய்தவுடன் தினசரிப் பராமரிப்புப் பணிகள் தானாக உருவாக்கப்படும்.'
                : 'Daily cattle care activities are automatically generated for registered cattle.'}
            </Text>
          </View>
        ) : (
          filteredTasks.map((task) => {
            const isDone = task.status === 'done';
            const checked = selectedTaskIds.includes(task.taskId);
            const sessionText =
              task.session === 'morning'
                ? isTamil
                  ? 'காலை'
                  : 'Morning'
                : task.session === 'evening'
                ? isTamil
                  ? 'மாலை'
                  : 'Evening'
                : task.session === 'afternoon'
                ? isTamil
                  ? 'மதியம்'
                  : 'Afternoon'
                : isTamil
                ? 'எந்த நேரமும்'
                : 'Any time';

            return (
              <Pressable
                key={task.taskId}
                onPress={() => {
                  if (isDone) return;
                  const resolved = resolveTaskActivityRoute(task, activeFarmId || '');
                  if (
                    resolved.kind === 'route' &&
                    resolved.pathname !== '/livestock/care-activities'
                  ) {
                    router.push({
                      pathname: resolved.pathname,
                      params: resolved.params,
                    } as any);
                    return;
                  }
                  toggleTask(task.taskId);
                }}
                style={styles.taskCard}
                accessibilityRole="button"
              >
                <View style={{ flex: 1, gap: 3 }}>
                  <Text style={styles.taskTitle}>
                    {isTamil && task.titleTa ? task.titleTa : task.title}
                  </Text>
                  <Text style={styles.metaText} numberOfLines={2}>
                    {isTamil && task.descriptionTa ? task.descriptionTa : task.description}
                  </Text>
                  <Text style={styles.sessionMeta}>
                    {task.scheduledLocalDate || ''} · {sessionText}
                  </Text>
                </View>

                {isDone ? (
                  <View style={styles.doneBadge}>
                    <Text style={styles.doneText}>{isTamil ? 'முடிந்தது' : 'Done'}</Text>
                  </View>
                ) : (
                  <View style={[styles.checkBox, checked && styles.checkBoxActive]}>
                    {checked ? <Text style={styles.checkMark}>✓</Text> : null}
                  </View>
                )}
              </Pressable>
            );
          })
        )}
      </ScrollView>

      {tab !== 'completed' ? (
        <View style={[styles.stickyBar, { paddingBottom: Math.max(insets.bottom, 12) }]}>
          <Pressable
            onPress={handleMarkSelectedCompleted}
            disabled={selectedTaskIds.length === 0 || submitting}
            style={[
              styles.completeBtn,
              (selectedTaskIds.length === 0 || submitting) && { opacity: 0.45 },
            ]}
          >
            {submitting ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={styles.completeBtnText}>
                {isTamil
                  ? `முடிந்ததாகக் குறி (${selectedTaskIds.length})`
                  : `Mark Selected as Completed (${selectedTaskIds.length})`}
              </Text>
            )}
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: V1_COLORS.pageBg },
  tabWrap: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: V1_COLORS.cardBg,
    borderBottomWidth: 1,
    borderBottomColor: V1_COLORS.border,
  },
  tabBtn: {
    flex: 1,
    minHeight: 42,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: V1_COLORS.border,
    backgroundColor: V1_COLORS.cardBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabBtnActive: { backgroundColor: V1_COLORS.primaryForest, borderColor: V1_COLORS.primaryForest },
  tabText: { fontFamily: 'Figtree_600SemiBold', fontSize: 12.5, color: V1_COLORS.primaryText },
  tabTextActive: { color: '#FFFFFF' },
  chipRow: { paddingHorizontal: 16, gap: 8 },
  chip: {
    minHeight: 38,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: V1_COLORS.border,
    backgroundColor: V1_COLORS.cardBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipActive: { backgroundColor: V1_COLORS.primaryForest, borderColor: V1_COLORS.primaryForest },
  chipText: { fontFamily: 'Figtree_600SemiBold', fontSize: 12, color: V1_COLORS.primaryText },
  chipTextActive: { color: '#FFFFFF' },
  listContent: { padding: 16, gap: 10 },
  bannerWrap: { height: 96, borderRadius: 14, overflow: 'hidden' },
  bannerImg: { width: '100%', height: '100%' },
  taskCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: V1_COLORS.cardBg,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: V1_COLORS.border,
    padding: 12,
  },
  taskTitle: { fontFamily: 'Outfit_700Bold', fontSize: 14.5, color: V1_COLORS.primaryText },
  metaText: { fontFamily: 'Figtree_400Regular', fontSize: 12, color: V1_COLORS.secondaryText },
  sessionMeta: { fontFamily: 'Figtree_600SemiBold', fontSize: 11.5, color: V1_COLORS.secondaryGreen },
  checkBox: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: '#A9B9A5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkBoxActive: { backgroundColor: V1_COLORS.primaryForest, borderColor: V1_COLORS.primaryForest },
  checkMark: { color: '#FFFFFF', fontSize: 14, fontFamily: 'Outfit_700Bold' },
  doneBadge: {
    backgroundColor: V1_COLORS.softGreen,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  doneText: { fontFamily: 'Figtree_700Bold', fontSize: 11.5, color: V1_COLORS.primaryForest },
  emptyCard: {
    backgroundColor: V1_COLORS.cardBg,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: V1_COLORS.border,
    padding: 18,
    gap: 6,
  },
  emptyTitle: { fontFamily: 'Outfit_700Bold', fontSize: 15, color: V1_COLORS.primaryText },
  stickyBar: {
    paddingHorizontal: 16,
    paddingTop: 10,
    backgroundColor: V1_COLORS.cardBg,
    borderTopWidth: 1,
    borderTopColor: V1_COLORS.border,
  },
  completeBtn: {
    minHeight: 50,
    borderRadius: 14,
    backgroundColor: V1_COLORS.primaryForest,
    alignItems: 'center',
    justifyContent: 'center',
  },
  completeBtnText: { fontFamily: 'Outfit_700Bold', fontSize: 14, color: '#FFFFFF' },
});
