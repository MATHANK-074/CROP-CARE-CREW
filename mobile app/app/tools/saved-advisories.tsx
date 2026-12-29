import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { KrishiBottomNav } from '../../components/navigation/KrishiBottomNav';
import {
  TOOLS_COLORS,
  ToolEmptyState,
  ToolLoadingState,
  ToolScreenHeader,
} from '../../components/tools/ToolsShared';
import { useAuth, useLanguage } from '../../hooks';
import {
  listSavedAdvisories,
  removeSavedAdvisory,
} from '../../services/toolsStorageService';
import type { SavedAdvisory, SavedAdvisoryCategory } from '../../types/tools';

type CategoryFilter = 'all' | SavedAdvisoryCategory;

const FILTERS: { key: CategoryFilter; labelEn: string; labelTa: string }[] = [
  { key: 'all', labelEn: 'All', labelTa: 'அனைத்தும்' },
  { key: 'disease', labelEn: 'Disease', labelTa: 'நோய்' },
  { key: 'fertilizer', labelEn: 'Fertilizer', labelTa: 'உரம்' },
  { key: 'calculation', labelEn: 'Calculation', labelTa: 'கணக்கீடு' },
  { key: 'scheme', labelEn: 'Scheme', labelTa: 'திட்டம்' },
];

export default function SavedAdvisoriesScreen() {
  const router = useRouter();
  const { language } = useLanguage();
  const { session } = useAuth();
  const isTamil = language === 'ta';
  const [items, setItems] = useState<SavedAdvisory[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<CategoryFilter>('all');

  const loadItems = useCallback(async () => {
    setLoading(true);
    try {
      const list = await listSavedAdvisories(session?.user?.id || '');
      setItems(list);
    } finally {
      setLoading(false);
    }
  }, [session?.user?.id]);

  useEffect(() => {
    loadItems();
  }, [loadItems]);

  const handleRemove = async (id: string) => {
    if (!session?.user?.id) return;
    const updated = await removeSavedAdvisory(session.user.id, id);
    setItems(updated);
  };

  const filtered = useMemo(() => {
    if (filter === 'all') return items;
    return items.filter((item) => item.category === filter);
  }, [filter, items]);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ToolScreenHeader
        title={isTamil ? 'சேமித்த ஆலோசனைகள்' : 'Saved Advisories'}
        subtitle={
          isTamil
            ? 'ஆஃப்லைனில் சேமிக்கப்பட்ட ஆலோசனைகள் மற்றும் குறிப்புகள்'
            : 'Offline-saved advisories, schemes & calculator notes'
        }
        isTamil={isTamil}
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {FILTERS.map((opt) => {
            const active = opt.key === filter;
            return (
              <TouchableOpacity
                key={opt.key}
                onPress={() => setFilter(opt.key)}
                style={[styles.filterChip, active && styles.filterChipActive]}
              >
                <Text
                  style={[
                    styles.filterText,
                    active && styles.filterTextActive,
                  ]}
                >
                  {isTamil ? opt.labelTa : opt.labelEn}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {loading ? (
          <ToolLoadingState
            message={
              isTamil
                ? 'சேமித்த ஆலோசனைகள் ஏற்றப்படுகின்றன...'
                : 'Loading saved advisories...'
            }
          />
        ) : filtered.length === 0 ? (
          <ToolEmptyState
            title={
              isTamil
                ? 'சேமித்த ஆலோசனைகள் இல்லை'
                : 'No saved advisories yet'
            }
            body={
              isTamil
                ? 'அரசு திட்டங்கள், வானிலை ஆலோசனைகள் அல்லது கணக்கீடுகளைச் சேமித்தால் அவை இங்கே தோன்றும்.'
                : 'Save schemes, weather snapshots, or calculations from any tool screen to access them offline here.'
            }
            isTamil={isTamil}
          />
        ) : (
          <View style={styles.list}>
            {filtered.map((item) => (
              <View key={item.id} style={styles.card}>
                <TouchableOpacity
                  style={styles.cardMain}
                  onPress={() => {
                    if (item.route) {
                      router.push(item.route as never);
                    }
                  }}
                >
                  <View style={styles.badgeRow}>
                    <Text style={styles.badge}>
                      {item.category.toUpperCase()}
                    </Text>
                    <Text style={styles.dateText}>
                      {new Date(item.savedAt).toLocaleDateString()}
                    </Text>
                  </View>
                  <Text style={styles.cardTitle}>{item.title}</Text>
                  <Text style={styles.cardSummary}>{item.summary}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => handleRemove(item.id)}
                  style={styles.deleteBtn}
                  accessibilityLabel="Remove saved advisory"
                >
                  <Text style={styles.deleteBtnText}>✕</Text>
                </TouchableOpacity>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
      <KrishiBottomNav activeTab="tools" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: TOOLS_COLORS.bg },
  scroll: { flex: 1 },
  scrollContent: { padding: 16, gap: 14, paddingBottom: 100 },
  filterRow: { gap: 8, paddingVertical: 2 },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: TOOLS_COLORS.white,
    borderWidth: 1,
    borderColor: TOOLS_COLORS.border,
  },
  filterChipActive: {
    backgroundColor: TOOLS_COLORS.primary,
    borderColor: TOOLS_COLORS.primary,
  },
  filterText: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 12,
    color: TOOLS_COLORS.textPrimary,
  },
  filterTextActive: { color: TOOLS_COLORS.white },
  list: { gap: 12 },
  card: {
    backgroundColor: TOOLS_COLORS.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: TOOLS_COLORS.border,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  cardMain: { flex: 1, gap: 4 },
  badgeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  badge: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 10,
    color: TOOLS_COLORS.primary,
    backgroundColor: TOOLS_COLORS.lightGreen,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  dateText: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 11,
    color: TOOLS_COLORS.textSecondary,
  },
  cardTitle: {
    fontFamily: 'Sora_700Bold',
    fontSize: 14.5,
    color: TOOLS_COLORS.textPrimary,
    marginTop: 2,
  },
  cardSummary: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 12.5,
    color: TOOLS_COLORS.textSecondary,
    lineHeight: 18,
  },
  deleteBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: TOOLS_COLORS.errorBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteBtnText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 14,
    color: TOOLS_COLORS.errorText,
  },
});
