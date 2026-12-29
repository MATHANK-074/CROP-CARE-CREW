import React, { useCallback, useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Path, Polyline, Rect } from 'react-native-svg';
import { useFocusEffect, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { KrishiBottomNav } from '../../components/navigation/KrishiBottomNav';
import {
  TOOLS_COLORS,
  ToolScreenHeader,
  ToolsSearchBar,
} from '../../components/tools/ToolsShared';
import { TOOLS_IMAGES } from '../../data/toolsCatalog';
import { useAuth, useLanguage } from '../../hooks';
import {
  type RemoteRecoveryPlan,
  fetchRecoveryPlans,
} from '../../services/cropRecoveryService';
import type { RecoveryStatus } from '../../types/tools';

const RECOVERY_HERO_IMAGE = require('../../assets/images/recovery/recovery-hero.webp');

const PRIMARY_GREEN = '#194E32';
const PAGE_BG = '#F7F9F5';

const STATUS_FILTERS: Array<{ id: 'all' | RecoveryStatus; en: string; ta: string }> = [
  { id: 'all', en: 'All', ta: 'அனைத்தும்' },
  { id: 'not_started', en: 'Not Started', ta: 'தொடங்கவில்லை' },
  { id: 'under_treatment', en: 'Under Treatment', ta: 'சிகிச்சையில்' },
  { id: 'improving', en: 'Improving', ta: 'முன்னேற்றம்' },
  { id: 'worsening', en: 'Worsening', ta: 'மோசமாகிறது' },
  { id: 'recovered', en: 'Recovered', ta: 'குணமடைந்தது' },
];

function getStatusBadgeStyle(status: RecoveryStatus) {
  switch (status) {
    case 'under_treatment':
      return { bg: '#EFF6FF', text: '#1D4ED8', border: '#BFDBFE' };
    case 'improving':
      return { bg: '#EDF6E5', text: '#194E32', border: '#CBE0C1' };
    case 'worsening':
    case 'no_improvement':
      return { bg: '#FEF3C7', text: '#B45309', border: '#FDE68A' };
    case 'recovered':
      return { bg: '#DCFCE7', text: '#047857', border: '#A7F3D0' };
    case 'not_started':
    default:
      return { bg: '#F1F5F9', text: '#475569', border: '#E2E8F0' };
  }
}

function getStatusLabel(status: RecoveryStatus, isTamil: boolean): string {
  switch (status) {
    case 'not_started':
      return isTamil ? 'தொடங்கவில்லை' : 'Not Started';
    case 'under_treatment':
      return isTamil ? 'சிகிச்சையில்' : 'Under Treatment';
    case 'improving':
      return isTamil ? 'முன்னேற்றம்' : 'Improving';
    case 'worsening':
      return isTamil ? 'மோசமாகிறது' : 'Worsening';
    case 'no_improvement':
      return isTamil ? 'மாற்றமில்லை' : 'No Improvement';
    case 'recovered':
      return isTamil ? 'குணமடைந்தது' : 'Recovered';
    default:
      return status;
  }
}

export default function RecoveryMonitoringScreen() {
  const router = useRouter();
  const { session } = useAuth();
  const { language } = useLanguage();
  const isTamil = language === 'ta';

  const userId = session?.user?.id || '';
  const [plans, setPlans] = useState<RemoteRecoveryPlan[]>([]);
  const [isSynced, setIsSynced] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | RecoveryStatus>('all');

  useFocusEffect(
    useCallback(() => {
      if (!userId) return;
      fetchRecoveryPlans({ token: session?.token, userId }).then((res) => {
        setPlans(res.items);
        setIsSynced(res.isSynced);
        setPendingCount(res.pendingCount);
      });
    }, [session?.token, userId])
  );

  const todayStr = useMemo(() => new Date().toISOString().slice(0, 10), []);

  const stats = useMemo(() => {
    const active = plans.filter((p) => p.status !== 'recovered' && p.status !== 'archived').length;
    const improving = plans.filter((p) => p.status === 'improving').length;
    const recovered = plans.filter((p) => p.status === 'recovered').length;
    const attention = plans.filter(
      (p) => p.status === 'worsening' || p.status === 'no_improvement'
    ).length;
    return { active, improving, recovered, attention };
  }, [plans]);

  const todaysFollowUps = useMemo(
    () =>
      plans.filter(
        (p) =>
          p.status !== 'recovered' &&
          p.status !== 'archived' &&
          p.nextFollowUpDate === todayStr
      ),
    [plans, todayStr]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return plans.filter((p) => {
      if (p.status === 'archived') return false;
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (!q) return true;
      return `${p.cropNameSnapshot} ${p.conditionName} ${p.farmName || ''}`.toLowerCase().includes(q);
    });
  }, [plans, query, statusFilter]);

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <ToolScreenHeader
        title={isTamil ? 'பயிர் மீட்பு' : 'Crop Recovery'}
        subtitle={
          isTamil
            ? 'பயிர் ஆரோக்கியத்தைக் கண்காணித்து மீட்டெடுக்கவும்.'
            : 'Monitor and restore crop health.'
        }
        fallbackRoute="/tools"
        isTamil={isTamil}
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Natural Agricultural Hero */}
        <View style={styles.heroWrap}>
          <Image
            source={RECOVERY_HERO_IMAGE}
            style={styles.heroImage}
            contentFit="cover"
            contentPosition="bottom center"
          />
          <LinearGradient
            colors={['rgba(18,45,26,0.72)', 'rgba(18,45,26,0.34)', 'rgba(18,45,26,0.06)']}
            start={{ x: 0, y: 0.85 }}
            end={{ x: 1, y: 0.25 }}
            style={styles.heroGradient}
          />
          <View style={styles.heroContent}>
            <Text style={[styles.heroTitle, isTamil && styles.tamilText]}>
              {isTamil ? 'வளர்க்க. மீட்க. செழிக்க.' : 'Nurture. Recover. Grow.'}
            </Text>
            <Text style={[styles.heroSubtitle, isTamil && styles.tamilText]}>
              {isTamil
                ? 'பாதிக்கப்பட்ட பயிர்களின் ஆரோக்கியத்தைக் கண்காணித்துப் பராமரிக்கவும்.'
                : 'Track crop health and care for your affected plants.'}
            </Text>
          </View>
        </View>

        {/* Recovery Overview 2x2 Grid */}
        <View style={styles.statsGrid}>
          <View style={[styles.statCard, { backgroundColor: '#F2F9EE', borderColor: '#D6E8CE' }]}>
            <View style={[styles.statIconWrap, { backgroundColor: '#E1F1D8' }]}>
              <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke={PRIMARY_GREEN} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                <Path d="M7 20h10" />
                <Path d="M10 20c5.5-2.5.8-6.4 3-10" />
                <Path d="M9.5 9.4c1.1.8 1.8 2.2 2.3 3.7-2 .4-3.5.4-4.8-.3-1.2-.6-2.3-1.9-3-4.2 2.8-.5 4.4 0 5.5.8z" />
                <Path d="M14.1 6a7 7 0 0 0-1.1 4c1.9-.1 3.3-.6 4.3-1.4 1-1 1.6-2.3 1.7-4.6-2.7.1-4 1-4.9 2z" />
              </Svg>
            </View>
            <Text style={styles.statVal}>{stats.active}</Text>
            <Text style={[styles.statLabel, isTamil && styles.tamilText]}>
              {isTamil ? 'செயலில் உள்ளவை' : 'Active Plans'}
            </Text>
          </View>

          <View style={[styles.statCard, { backgroundColor: '#EEF8F2', borderColor: '#CFE8D8' }]}>
            <View style={[styles.statIconWrap, { backgroundColor: '#D8EFE2' }]}>
              <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="#1E6B43" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                <Polyline points="23 6 13.5 15.5 8.5 10.5 1 18" />
                <Polyline points="17 6 23 6 23 12" />
              </Svg>
            </View>
            <Text style={[styles.statVal, { color: '#1E6B43' }]}>{stats.improving}</Text>
            <Text style={[styles.statLabel, isTamil && styles.tamilText]}>
              {isTamil ? 'முன்னேற்றம்' : 'Improving'}
            </Text>
          </View>

          <View style={[styles.statCard, { backgroundColor: '#ECFDF3', borderColor: '#C6F0D8' }]}>
            <View style={[styles.statIconWrap, { backgroundColor: '#D1FAE5' }]}>
              <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="#047857" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                <Circle cx={12} cy={12} r={9} />
                <Polyline points="9 12 11.5 14.5 15.5 9.5" />
              </Svg>
            </View>
            <Text style={[styles.statVal, { color: '#047857' }]}>{stats.recovered}</Text>
            <Text style={[styles.statLabel, isTamil && styles.tamilText]}>
              {isTamil ? 'குணமடைந்தது' : 'Recovered'}
            </Text>
          </View>

          <View style={[styles.statCard, { backgroundColor: '#FFFBEB', borderColor: '#FDE68A' }]}>
            <View style={[styles.statIconWrap, { backgroundColor: '#FEF3C7' }]}>
              <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="#B45309" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                <Circle cx={12} cy={12} r={9} />
                <Path d="M12 8v4" />
                <Path d="M12 16h.01" />
              </Svg>
            </View>
            <Text style={[styles.statVal, { color: '#B45309' }]}>{stats.attention}</Text>
            <Text style={[styles.statLabel, isTamil && styles.tamilText]}>
              {isTamil ? 'கவனம் தேவை' : 'Needs Attention'}
            </Text>
          </View>
        </View>

        {/* Primary Action */}
        <Pressable
          onPress={() => router.push('/tools/recovery-create' as never)}
          style={({ pressed }) => [styles.primaryCta, pressed && styles.primaryCtaPressed]}
          accessibilityRole="button"
        >
          <Text style={[styles.primaryCtaText, isTamil && styles.tamilText]}>
            {isTamil ? '+ மீட்புத் திட்டம் உருவாக்கு' : '+ Create Recovery Plan'}
          </Text>
        </Pressable>

        {/* Today's Follow-ups */}
        <View style={styles.sectionBlock}>
          <Text style={[styles.sectionTitle, isTamil && styles.tamilText]}>
            {isTamil ? 'இன்றைய பின்தொடர்தல்கள்' : "Today's Follow-ups"}
          </Text>
          {todaysFollowUps.length === 0 ? (
            <View style={styles.compactEmptyBox}>
              <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke={TOOLS_COLORS.textSecondary} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
                <Rect x={3} y={4} width={18} height={18} rx={2} />
                <Path d="M16 2v4M8 2v4M3 10h18" />
              </Svg>
              <Text style={[styles.compactEmptyText, isTamil && styles.tamilText]}>
                {isTamil
                  ? 'இன்று பின்தொடர்தல்கள் எதுவும் திட்டமிடப்படவில்லை.'
                  : 'No follow-ups scheduled for today.'}
              </Text>
            </View>
          ) : (
            todaysFollowUps.map((plan) => {
              const st = (plan.status === 'archived' ? 'not_started' : plan.status) as RecoveryStatus;
              const badge = getStatusBadgeStyle(st);
              return (
                <Pressable
                  key={`today-${plan.recoveryPlanId}`}
                  onPress={() =>
                    router.push({
                      pathname: '/tools/recovery-details',
                      params: { id: plan.recoveryPlanId },
                    } as never)
                  }
                  style={styles.followUpCard}
                >
                  <View style={styles.followUpLeft}>
                    <Text style={[styles.followUpCrop, isTamil && styles.tamilText]}>
                      {plan.cropNameSnapshot}
                    </Text>
                    <Text
                      style={[styles.followUpActivity, isTamil && styles.tamilText]}
                      numberOfLines={1}
                    >
                      {plan.conditionName}
                    </Text>
                    <Text style={styles.followUpDate}>{plan.nextFollowUpDate || plan.firstObservedAt}</Text>
                  </View>
                  <View style={styles.followUpRight}>
                    <View
                      style={[
                        styles.statusPill,
                        { backgroundColor: badge.bg, borderColor: badge.border },
                      ]}
                    >
                      <Text style={[styles.statusPillText, { color: badge.text }]}>
                        {getStatusLabel(st, isTamil)}
                      </Text>
                    </View>
                    <Svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke={TOOLS_COLORS.textSecondary} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                      <Polyline points="9 18 15 12 9 6" />
                    </Svg>
                  </View>
                </Pressable>
              );
            })
          )}
        </View>

        {/* Search & Horizontal Status Filters */}
        <ToolsSearchBar
          value={query}
          onChangeText={setQuery}
          placeholder={isTamil ? 'மீட்புத் திட்டங்களைத் தேடுங்கள்...' : 'Search recovery plans...'}
          isTamil={isTamil}
        />

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {STATUS_FILTERS.map((f) => {
            const active = statusFilter === f.id;
            return (
              <Pressable
                key={f.id}
                onPress={() => setStatusFilter(f.id)}
                style={[styles.filterChip, active && styles.filterChipActive]}
                accessibilityRole="button"
              >
                <Text
                  style={[
                    styles.filterChipText,
                    active && styles.filterChipTextActive,
                    isTamil && styles.tamilText,
                  ]}
                >
                  {isTamil ? f.ta : f.en}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Recovery Plan Cards or Empty State */}
        {filtered.length === 0 ? (
          <View style={styles.emptyCard}>
            <Image
              source={TOOLS_IMAGES['disease-recovery']}
              style={styles.emptyThumb}
              contentFit="cover"
            />
            <Text style={[styles.emptyHeading, isTamil && styles.tamilText]}>
              {isTamil
                ? 'உங்கள் பயிர் மீட்புப் பயணத்தைத் தொடங்குங்கள்'
                : 'Start your crop recovery journey'}
            </Text>
            <Text style={[styles.emptyBody, isTamil && styles.tamilText]}>
              {isTamil
                ? 'பாதிக்கப்பட்ட பயிர்களைக் கண்காணிக்கவும், பராமரிப்பு நடவடிக்கைகளைப் பதிவு செய்யவும், முன்னேற்றத்தைத் தொடரவும் மீட்புத் திட்டத்தை உருவாக்கவும்.'
                : 'Create a recovery plan to monitor affected crops, record care activities and track their progress.'}
            </Text>
          </View>
        ) : (
          filtered.map((plan) => {
            const st = (plan.status === 'archived' ? 'not_started' : plan.status) as RecoveryStatus;
            const badge = getStatusBadgeStyle(st);
            return (
              <Pressable
                key={plan.recoveryPlanId}
                onPress={() =>
                  router.push({
                    pathname: '/tools/recovery-details',
                    params: { id: plan.recoveryPlanId },
                  } as never)
                }
                style={styles.planCard}
              >
                <View style={styles.planTopRow}>
                  <Image
                    source={
                      plan.initialPhotoReferences?.[0]
                        ? { uri: plan.initialPhotoReferences[0] }
                        : TOOLS_IMAGES['disease-recovery']
                    }
                    style={styles.planThumb}
                    contentFit="cover"
                  />
                  <View style={styles.planInfo}>
                    <View style={styles.planHeaderRow}>
                      <Text style={[styles.planCrop, isTamil && styles.tamilText]}>
                        {plan.cropNameSnapshot}
                      </Text>
                      <View
                        style={[
                          styles.statusPill,
                          { backgroundColor: badge.bg, borderColor: badge.border },
                        ]}
                      >
                        <Text style={[styles.statusPillText, { color: badge.text }]}>
                          {getStatusLabel(st, isTamil)}
                        </Text>
                      </View>
                    </View>
                    <Text
                      style={[styles.planDisease, isTamil && styles.tamilText]}
                      numberOfLines={2}
                    >
                      {plan.conditionName}
                    </Text>
                    {plan.farmName ? (
                      <Text style={styles.planFarm}>{plan.farmName}</Text>
                    ) : null}
                  </View>
                </View>

                <View style={styles.planFooter}>
                  <Text style={styles.planDates}>
                    {isTamil ? 'தொடக்கம்' : 'Observed'}: {plan.firstObservedAt}
                    {plan.nextFollowUpDate
                      ? ` · ${isTamil ? 'பின்தொடர்தல்' : 'Follow-up'}: ${plan.nextFollowUpDate}`
                      : ''}
                  </Text>
                  <Text style={styles.viewDetailsText}>
                    {isTamil ? 'விவரங்கள் →' : 'View details →'}
                  </Text>
                </View>
              </Pressable>
            );
          })
        )}

        {/* Unobtrusive Storage Indicator */}
        <View style={styles.storageFooter}>
          <Svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke={TOOLS_COLORS.textSecondary} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
            <Rect x={6} y={2} width={12} height={20} rx={2} />
            <Path d="M12 18h.01" />
          </Svg>
          <Text style={[styles.storageFooterText, isTamil && styles.tamilText]}>
            {pendingCount > 0
              ? isTamil
                ? `சாதனத்தில் சேமிக்கப்பட்டது (${pendingCount} ஒத்திசைவு நிலுவையில்)`
                : `Saved on this device (${pendingCount} pending sync)`
              : isSynced
                ? isTamil
                  ? 'ஒத்திசைக்கப்பட்டது'
                  : 'Synced'
                : isTamil
                  ? 'இந்தச் சாதனத்தில் சேமிக்கப்பட்டது'
                  : 'Saved on this device'}
          </Text>
        </View>
      </ScrollView>

      <KrishiBottomNav activeTab="tools" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: PAGE_BG },
  scroll: { flex: 1 },
  content: { padding: 16, paddingBottom: 118, gap: 14 },
  tamilText: { fontFamily: 'NotoSansTamil_400Regular' },
  heroWrap: {
    height: 170,
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: '#DDE7D6',
    justifyContent: 'flex-end',
  },
  heroImage: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  heroGradient: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  heroContent: {
    padding: 16,
    gap: 4,
  },
  heroTitle: {
    fontFamily: 'Sora_700Bold',
    fontSize: 20,
    color: '#FFFFFF',
  },
  heroSubtitle: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 13,
    lineHeight: 18,
    color: 'rgba(255,255,255,0.94)',
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  statCard: {
    width: '48.3%',
    borderRadius: 16,
    borderWidth: 1,
    padding: 13,
    gap: 4,
  },
  statIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  statVal: {
    fontFamily: 'Sora_700Bold',
    fontSize: 22,
    color: PRIMARY_GREEN,
  },
  statLabel: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 12.5,
    color: TOOLS_COLORS.textSecondary,
  },
  primaryCta: {
    height: 54,
    borderRadius: 16,
    backgroundColor: PRIMARY_GREEN,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  primaryCtaPressed: { opacity: 0.9 },
  primaryCtaText: {
    fontFamily: 'Sora_700Bold',
    fontSize: 15,
    color: '#FFFFFF',
  },
  sectionBlock: { gap: 8 },
  sectionTitle: {
    fontFamily: 'Sora_700Bold',
    fontSize: 16,
    color: TOOLS_COLORS.textPrimary,
  },
  compactEmptyBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: TOOLS_COLORS.border,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  compactEmptyText: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 13,
    color: TOOLS_COLORS.textSecondary,
    flex: 1,
  },
  followUpCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: TOOLS_COLORS.border,
    padding: 13,
    gap: 10,
    minHeight: 60,
  },
  followUpLeft: { flex: 1, gap: 2 },
  followUpCrop: {
    fontFamily: 'Sora_700Bold',
    fontSize: 14,
    color: TOOLS_COLORS.textPrimary,
  },
  followUpActivity: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 12.5,
    color: TOOLS_COLORS.textSecondary,
  },
  followUpDate: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 11.5,
    color: PRIMARY_GREEN,
  },
  followUpRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  filterRow: {
    gap: 8,
    paddingVertical: 2,
  },
  filterChip: {
    minHeight: 40,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: TOOLS_COLORS.border,
    justifyContent: 'center',
  },
  filterChipActive: {
    backgroundColor: PRIMARY_GREEN,
    borderColor: PRIMARY_GREEN,
  },
  filterChipText: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 12.5,
    color: TOOLS_COLORS.textPrimary,
  },
  filterChipTextActive: {
    color: '#FFFFFF',
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: TOOLS_COLORS.border,
    padding: 18,
    alignItems: 'center',
    gap: 8,
  },
  emptyThumb: {
    width: 64,
    height: 64,
    borderRadius: 16,
  },
  emptyHeading: {
    fontFamily: 'Sora_700Bold',
    fontSize: 15.5,
    color: TOOLS_COLORS.textPrimary,
    textAlign: 'center',
  },
  emptyBody: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 13,
    lineHeight: 19,
    color: TOOLS_COLORS.textSecondary,
    textAlign: 'center',
  },
  planCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: TOOLS_COLORS.border,
    padding: 14,
    gap: 10,
  },
  planTopRow: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
  },
  planThumb: {
    width: 54,
    height: 54,
    borderRadius: 14,
    backgroundColor: '#EDF6E5',
  },
  planInfo: { flex: 1, gap: 3 },
  planHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  planCrop: {
    fontFamily: 'Sora_700Bold',
    fontSize: 15,
    color: TOOLS_COLORS.textPrimary,
  },
  planDisease: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 13,
    color: PRIMARY_GREEN,
  },
  planFarm: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 12,
    color: TOOLS_COLORS.textSecondary,
  },
  statusPill: {
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  statusPillText: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 11,
  },
  planFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#EEF2EC',
    gap: 8,
  },
  planDates: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 11.5,
    color: TOOLS_COLORS.textSecondary,
    flex: 1,
  },
  viewDetailsText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 12.5,
    color: PRIMARY_GREEN,
  },
  storageFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingTop: 4,
  },
  storageFooterText: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 12,
    color: TOOLS_COLORS.textSecondary,
  },
});
