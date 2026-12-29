import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { useAuth, useLanguage } from '../hooks';
import { useFarm } from '../context/FarmContext';
import {
  dismissNotification,
  fetchNotifications,
  fetchUnreadCount,
  markAllNotificationsRead,
  markNotificationRead,
  type NotificationCategoryKey,
  type NotificationRecordDto,
} from '../services/notificationService';
import { resolveSafeNotificationRoute } from '../services/expoPushService';
import { BackArrowIcon } from '../components/profile/ProfileIcons';
import { BellIcon } from '../components/home/HomeIcons';

const HEADER_BG = require('../assets/images/profile/profile-background.webp');

const CATEGORY_FILTERS: Array<{ key: string; en: string; ta: string }> = [
  { key: 'all', en: 'All', ta: 'அனைத்தும்' },
  { key: 'unread', en: 'Unread', ta: 'படிக்காதவை' },
  { key: 'crop_disease', en: 'Crop & Disease', ta: 'பயிர் & நோய்' },
  { key: 'weather', en: 'Weather', ta: 'வானிலை' },
  { key: 'tasks', en: 'Tasks', ta: 'பணிகள்' },
  { key: 'irrigation', en: 'Irrigation', ta: 'பாசனம்' },
  { key: 'livestock', en: 'Livestock', ta: 'கால்நடை' },
  { key: 'feed_inventory', en: 'Feed Inventory', ta: 'தீவனம்' },
  { key: 'dairy_finance', en: 'Dairy Finance', ta: 'பால் நிதி' },
  { key: 'market', en: 'Market', ta: 'சந்தை' },
  { key: 'system_sync', en: 'System & Sync', ta: 'ஒத்திசைவு' },
];

function GearIcon({ size = 18, color = '#142A10' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx={12} cy={12} r={3} stroke={color} strokeWidth={2} />
      <Path
        d="M19.4 15A1.65 1.65 0 0 0 19.73 16.82L19.79 16.88A2 2 0 1 1 16.96 19.71L16.9 19.65A1.65 1.65 0 0 0 15.08 19.32A1.65 1.65 0 0 0 14.08 20.83V21A2 2 0 1 1 10.08 21V20.91A1.65 1.65 0 0 0 9 19.4A1.65 1.65 0 0 0 7.18 19.73L7.12 19.79A2 2 0 1 1 4.29 16.96L4.35 16.9A1.65 1.65 0 0 0 4.68 15.08A1.65 1.65 0 0 0 3.17 14.08H3A2 2 0 1 1 3 10.08H3.09A1.65 1.65 0 0 0 4.6 9A1.65 1.65 0 0 0 4.27 7.18L4.21 7.12A2 2 0 1 1 7.04 4.29L7.1 4.35A1.65 1.65 0 0 0 8.92 4.68H9A1.65 1.65 0 0 0 10 3.17V3A2 2 0 1 1 14 3V3.09A1.65 1.65 0 0 0 15 4.6A1.65 1.65 0 0 0 16.82 4.27L16.88 4.21A2 2 0 1 1 19.71 7.04L19.65 7.1A1.65 1.65 0 0 0 19.32 8.92V9A1.65 1.65 0 0 0 20.83 10H21A2 2 0 1 1 21 14H20.91A1.65 1.65 0 0 0 19.4 15Z"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function CategoryGlyph({ category }: { category: NotificationCategoryKey }) {
  const c = '#164521';
  if (category === 'weather') {
    return (
      <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
        <Path d="M18 14.5A3.5 3.5 0 0 0 17.5 7.5A5.5 5.5 0 0 0 6.8 6.5A4 4 0 0 0 6 14.5" stroke={c} strokeWidth={2} strokeLinecap="round" />
        <Path d="M9 17V20M12 16V21M15 17V20" stroke={c} strokeWidth={2} strokeLinecap="round" />
      </Svg>
    );
  }
  if (category === 'tasks') {
    return (
      <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
        <Rect x={3} y={5} width={18} height={16} rx={2.5} stroke={c} strokeWidth={2} />
        <Path d="M8 3V7M16 3V7M3 10H21M9.5 15L11.5 17L15 13" stroke={c} strokeWidth={2} strokeLinecap="round" />
      </Svg>
    );
  }
  if (category === 'irrigation') {
    return (
      <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
        <Path d="M12 3C12 3 6 10.2 6 14.5C6 17.8 8.7 20.5 12 20.5C15.3 20.5 18 17.8 18 14.5C18 10.2 12 3 12 3Z" stroke={c} strokeWidth={2} />
      </Svg>
    );
  }
  if (category === 'livestock') {
    return (
      <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
        <Path d="M19.5 12.572L12 20L4.5 12.572A5 5 0 0 1 12 6.006A5 5 0 0 1 19.5 12.572Z" stroke={c} strokeWidth={2} />
      </Svg>
    );
  }
  if (category === 'feed_inventory') {
    return (
      <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
        <Path d="M12 21V3M12 7L16 4M12 11L16 8M12 7L8 4M12 11L8 8" stroke={c} strokeWidth={2} strokeLinecap="round" />
      </Svg>
    );
  }
  if (category === 'dairy_finance') {
    return (
      <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
        <Circle cx={10} cy={14} r={6} stroke={c} strokeWidth={2} />
        <Path d="M14.5 8.5A5.5 5.5 0 1 1 19.5 14" stroke={c} strokeWidth={2} strokeLinecap="round" />
      </Svg>
    );
  }
  if (category === 'market') {
    return (
      <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
        <Path d="M3 17L9 11L13 15L21 7M16 7H21V12" stroke={c} strokeWidth={2} strokeLinecap="round" />
      </Svg>
    );
  }
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
      <Path d="M12 21V11M12 11C12 7.5 15 5 19 5C19 9 16.5 11.5 12 11.5M12 13C12 9.5 9 7 5 7C5 11 7.5 13.5 12 13.5" stroke={c} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

function getDateBucket(iso: string): 'today' | 'yesterday' | 'earlier' {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'earlier';
  const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' });
  const now = new Date();
  const todayStr = fmt.format(now);
  const yestStr = fmt.format(new Date(now.getTime() - 86_400_000));
  const itemStr = fmt.format(d);
  if (itemStr === todayStr) return 'today';
  if (itemStr === yestStr) return 'yesterday';
  return 'earlier';
}

function formatRelativeTime(iso: string, isTamil: boolean): string {
  const ms = Date.now() - new Date(iso).getTime();
  if (!Number.isFinite(ms) || ms < 60_000) return isTamil ? 'இப்போது' : 'Just now';
  const mins = Math.floor(ms / 60_000);
  if (mins < 60) return isTamil ? `${mins} நிமிடம் முன்` : `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return isTamil ? `${hrs} மணி முன்` : `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return isTamil ? `${days} நாள் முன்` : `${days}d ago`;
}

export default function NotificationsCenterScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { session } = useAuth();
  const { language, t } = useLanguage();
  const isTamil = language === 'ta';
  const { farms } = useFarm();

  const [items, setItems] = useState<NotificationRecordDto[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [filterKey, setFilterKey] = useState<string>('all');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isCached, setIsCached] = useState(false);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);

  const farmNameMap = useMemo(() => {
    const m = new Map<string, string>();
    farms.forEach((f) => m.set(f.farmId, f.name));
    return m;
  }, [farms]);

  const load = useCallback(
    async (cursor?: string | null) => {
      if (!session) {
        setItems([]);
        setLoading(false);
        return;
      }
      if (!cursor) {
        setLoading(true);
        setLoadError(null);
      }
      try {
        const isUnreadFilter = filterKey === 'unread';
        const catFilter =
          filterKey !== 'all' && filterKey !== 'unread' ? filterKey : undefined;

        const [listRes, count] = await Promise.all([
          fetchNotifications(session, {
            category: catFilter,
            unreadOnly: isUnreadFilter,
            limit: 25,
            cursor: cursor || undefined,
          }),
          fetchUnreadCount(session),
        ]);
        setUnreadCount(count);
        setIsCached(Boolean(listRes.fromCache));
        setNextCursor(listRes.nextCursor);
        setHasMore(listRes.hasMore);
        if (!listRes.ok && !listRes.fromCache && listRes.notifications.length === 0) {
          setLoadError(
            isTamil
              ? 'அறிவிப்புகளை ஏற்ற முடியவில்லை. மீண்டும் முயற்சிக்கவும்.'
              : 'Could not load notifications. Please try again.'
          );
        }
        if (cursor) {
          setItems((prev) => [...prev, ...listRes.notifications]);
        } else {
          setItems(listRes.notifications);
        }
      } catch {
        setLoadError(
          isTamil
            ? 'அறிவிப்புகளை ஏற்ற முடியவில்லை. மீண்டும் முயற்சிக்கவும்.'
            : 'Could not load notifications. Please try again.'
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [session, filterKey, isTamil]
  );

  useFocusEffect(
    useCallback(() => {
      void load(null);
    }, [load])
  );

  useEffect(() => {
    void load(null);
  }, [load]);

  const groupedSections = useMemo(() => {
    const buckets: Record<'today' | 'yesterday' | 'earlier', NotificationRecordDto[]> = {
      today: [],
      yesterday: [],
      earlier: [],
    };
    items.forEach((n) => {
      buckets[getDateBucket(n.createdAt)].push(n);
    });
    const out: Array<{ key: string; label: string; rows: NotificationRecordDto[] }> = [];
    if (buckets.today.length > 0) {
      out.push({ key: 'today', label: isTamil ? 'இன்று' : 'Today', rows: buckets.today });
    }
    if (buckets.yesterday.length > 0) {
      out.push({ key: 'yesterday', label: isTamil ? 'நேற்று' : 'Yesterday', rows: buckets.yesterday });
    }
    if (buckets.earlier.length > 0) {
      out.push({ key: 'earlier', label: isTamil ? 'முந்தையவை' : 'Earlier', rows: buckets.earlier });
    }
    return out;
  }, [items, isTamil]);

  const handleOpenItem = async (item: NotificationRecordDto) => {
    if (session && !item.read) {
      setItems((prev) =>
        prev.map((n) => (n.notificationId === item.notificationId ? { ...n, read: true } : n))
      );
      setUnreadCount((c) => Math.max(0, c - 1));
      await markNotificationRead(session, item.notificationId);
    }
    const route = resolveSafeNotificationRoute(item.actionRoute);
    router.push(route as any);
  };

  const handleMarkAllRead = async () => {
    if (!session) return;
    setItems((prev) => prev.map((n) => ({ ...n, read: true })));
    setUnreadCount(0);
    await markAllNotificationsRead(session);
  };

  const handleDismiss = async (notificationId: string, wasUnread: boolean) => {
    if (!session) return;
    setItems((prev) => prev.filter((n) => n.notificationId !== notificationId));
    if (wasUnread) setUnreadCount((c) => Math.max(0, c - 1));
    await dismissNotification(session, notificationId);
  };

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom, 16) + 24 },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              void load(null);
            }}
            tintColor="#164521"
          />
        }
      >
        {/* Photographic Header with Back + Settings */}
        <View style={[styles.headerWrap, { paddingTop: Math.max(insets.top, 12) + 8 }]}>
          <Image
            source={HEADER_BG}
            style={styles.headerBg}
            contentFit="cover"
            contentPosition="right center"
          />
          <LinearGradient
            colors={['rgba(255,255,255,0.9)', 'rgba(255,255,255,0.6)', 'rgba(255,255,255,0.12)']}
            start={{ x: 0, y: 0.2 }}
            end={{ x: 0.95, y: 0.6 }}
            style={styles.headerBg}
          />
          <LinearGradient
            colors={['rgba(255,255,255,0.8)', 'rgba(255,255,255,0)', '#FFFFFF']}
            locations={[0, 0.45, 1]}
            style={styles.headerBg}
          />

          <View style={styles.headerRow}>
            <Pressable
              onPress={() => {
                if (router.canGoBack()) router.back();
                else router.replace('/home');
              }}
              style={styles.circleBtn}
              accessibilityRole="button"
              accessibilityLabel="Back"
            >
              <BackArrowIcon size={20} color="#142A10" />
            </Pressable>

            <View style={styles.headerTitleCol}>
              <Text style={[styles.headerTitle, isTamil && styles.tamilBold]}>
                {t.notificationSettings.title}
              </Text>
              <Text style={[styles.headerSubtitle, isTamil && styles.tamilBody]}>
                {isTamil
                  ? `உங்கள் பண்ணை தகவல்கள் · ${unreadCount} படிக்காதவை`
                  : `Stay updated about your farm · ${unreadCount} unread`}
              </Text>
            </View>

            <Pressable
              onPress={() => router.push('/profile/notifications' as any)}
              style={styles.circleBtn}
              accessibilityRole="button"
              accessibilityLabel="Notification Settings"
            >
              <GearIcon size={19} color="#142A10" />
            </Pressable>
          </View>
        </View>

        <View style={styles.body}>
          <View style={styles.topActions}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
              {CATEGORY_FILTERS.map((f) => {
                const active = filterKey === f.key;
                return (
                  <Pressable
                    key={f.key}
                    onPress={() => setFilterKey(f.key)}
                    style={[styles.filterChip, active && styles.filterChipActive]}
                  >
                    <Text style={[styles.filterText, active && styles.filterTextActive, isTamil && styles.tamilBody]}>
                      {isTamil ? f.ta : f.en}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            {unreadCount > 0 && (
              <Pressable onPress={handleMarkAllRead} style={styles.markAllBtn}>
                <Text style={[styles.markAllText, isTamil && styles.tamilBold]}>
                  {isTamil ? 'அனைத்தையும் படித்ததாகக் குறி' : 'Mark all as read'}
                </Text>
              </Pressable>
            )}
          </View>

          {isCached && (
            <View style={styles.cacheBanner}>
              <Text style={[styles.cacheBannerText, isTamil && styles.tamilBody]}>
                {isTamil
                  ? 'ஆஃப்லைன் சேமிக்கப்பட்ட அறிவிப்புகள் காட்டப்படுகின்றன.'
                  : 'Showing offline cached notifications.'}
              </Text>
            </View>
          )}

          {loadError ? (
            <View style={styles.errorCard}>
              <Text style={[styles.errorText, isTamil && styles.tamilBody]}>{loadError}</Text>
              <Pressable onPress={() => load(null)} style={styles.retryBtn}>
                <Text style={[styles.retryText, isTamil && styles.tamilBold]}>
                  {isTamil ? 'மீண்டும் முயற்சி' : 'Retry'}
                </Text>
              </Pressable>
            </View>
          ) : loading ? (
            <View style={styles.centerBox}>
              <ActivityIndicator size="large" color="#164521" />
            </View>
          ) : groupedSections.length === 0 ? (
            <View style={styles.emptyCard}>
              <View style={styles.emptyIconCircle}>
                <BellIcon size={24} color="#164521" />
              </View>
              <Text style={[styles.emptyTitle, isTamil && styles.tamilBold]}>
                {isTamil ? 'இதுவரை அறிவிப்புகள் இல்லை' : 'No notifications yet'}
              </Text>
              <Text style={[styles.emptySub, isTamil && styles.tamilBody]}>
                {isTamil
                  ? 'பண்ணை எச்சரிக்கைகள், நினைவூட்டல்கள் மற்றும் முக்கிய தகவல்கள் இங்கே தோன்றும்.'
                  : 'Farm alerts, reminders and important updates will appear here.'}
              </Text>
            </View>
          ) : (
            groupedSections.map((section) => (
              <View key={section.key} style={styles.sectionBlock}>
                <Text style={[styles.sectionLabel, isTamil && styles.tamilBold]}>
                  {section.label}
                </Text>
                {section.rows.map((item) => {
                  const farmName = item.farmId ? farmNameMap.get(item.farmId) : null;
                  const isHigh = item.priority === 'high' || item.priority === 'critical';
                  return (
                    <Pressable
                      key={item.notificationId}
                      onPress={() => handleOpenItem(item)}
                      style={[styles.notifCard, !item.read && styles.notifCardUnread]}
                    >
                      <View style={styles.iconCircle}>
                        <CategoryGlyph category={item.category} />
                      </View>
                      <View style={styles.notifContent}>
                        <View style={styles.notifHeader}>
                          <Text style={[styles.notifTitle, isTamil && styles.tamilBold]} numberOfLines={2}>
                            {item.title}
                          </Text>
                          {!item.read && <View style={styles.unreadDot} />}
                        </View>
                        <Text style={[styles.notifMessage, isTamil && styles.tamilBody]}>
                          {item.message}
                        </Text>
                        <View style={styles.notifMetaRow}>
                          <View style={styles.metaLeft}>
                            {farmName ? (
                              <Text style={[styles.farmTag, isTamil && styles.tamilBody]} numberOfLines={1}>
                                {farmName}
                              </Text>
                            ) : null}
                            {isHigh && (
                              <View style={styles.priorityBadge}>
                                <Text style={styles.priorityText}>
                                  {item.priority.toUpperCase()}
                                </Text>
                              </View>
                            )}
                            <Text style={styles.notifDate}>
                              {formatRelativeTime(item.createdAt, isTamil)}
                            </Text>
                          </View>
                          <Pressable
                            onPress={() => handleDismiss(item.notificationId, !item.read)}
                            hitSlop={8}
                          >
                            <Text style={[styles.dismissText, isTamil && styles.tamilBody]}>
                              {isTamil ? 'நீக்கு' : 'Dismiss'}
                            </Text>
                          </Pressable>
                        </View>
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            ))
          )}

          {hasMore && nextCursor && (
            <Pressable onPress={() => load(nextCursor)} style={styles.loadMoreBtn}>
              <Text style={[styles.loadMoreText, isTamil && styles.tamilBold]}>
                {isTamil ? 'மேலும் ஏற்று' : 'Load more'}
              </Text>
            </Pressable>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, width: '100%', backgroundColor: '#F7FAF5' },
  scroll: { flex: 1, width: '100%' },
  scrollContent: { width: '100%' },
  headerWrap: { position: 'relative', paddingHorizontal: 16, paddingBottom: 28, overflow: 'hidden' },
  headerBg: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  headerRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  circleBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(255,255,255,0.94)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0B2615',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  headerTitleCol: { flex: 1, minWidth: 0, paddingTop: 2 },
  headerTitle: { fontFamily: 'Sora_800ExtraBold', fontSize: 22, color: '#142A10' },
  headerSubtitle: { fontFamily: 'Manrope_500Medium', fontSize: 12.5, color: '#4B5E48', marginTop: 2 },
  body: { paddingHorizontal: 16, paddingTop: 8, gap: 12 },
  topActions: { gap: 8 },
  filterRow: { gap: 8, paddingVertical: 2 },
  filterChip: {
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: '#EDF6E5',
    borderWidth: 1,
    borderColor: '#D4E6CA',
    justifyContent: 'center',
  },
  filterChipActive: { backgroundColor: '#164521', borderColor: '#164521' },
  filterText: { fontFamily: 'Manrope_600SemiBold', fontSize: 12.5, color: '#142A10' },
  filterTextActive: { color: '#FFFFFF' },
  markAllBtn: { alignSelf: 'flex-end', paddingVertical: 4 },
  markAllText: { fontFamily: 'Manrope_700Bold', fontSize: 12.5, color: '#164521' },
  cacheBanner: {
    backgroundColor: '#FFFBEB',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#FDE68A',
    padding: 10,
  },
  cacheBannerText: { fontFamily: 'Manrope_600SemiBold', fontSize: 12, color: '#92400E' },
  errorCard: {
    backgroundColor: '#FEF2F2',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#FECACA',
    padding: 16,
    alignItems: 'center',
    gap: 10,
  },
  errorText: { fontFamily: 'Manrope_600SemiBold', fontSize: 13, color: '#991B1B', textAlign: 'center' },
  retryBtn: {
    minHeight: 42,
    paddingHorizontal: 18,
    borderRadius: 10,
    backgroundColor: '#164521',
    justifyContent: 'center',
  },
  retryText: { fontFamily: 'Manrope_700Bold', fontSize: 13, color: '#FFFFFF' },
  centerBox: { paddingVertical: 40, alignItems: 'center' },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#DCE8D8',
    padding: 24,
    alignItems: 'center',
    gap: 8,
  },
  emptyIconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#EDF6E5',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  emptyTitle: { fontFamily: 'Sora_700Bold', fontSize: 15.5, color: '#142A10' },
  emptySub: { fontFamily: 'Manrope_500Medium', fontSize: 13, color: '#536052', textAlign: 'center', lineHeight: 19 },
  sectionBlock: { gap: 8 },
  sectionLabel: { fontFamily: 'Sora_700Bold', fontSize: 13.5, color: '#142A10', paddingHorizontal: 2 },
  notifCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#DCE8D8',
    padding: 13,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 11,
  },
  notifCardUnread: { borderColor: '#7CC64B', backgroundColor: '#F9FCF7' },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#EDF6E5',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  notifContent: { flex: 1, minWidth: 0, gap: 4 },
  notifHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  notifTitle: { flex: 1, fontFamily: 'Sora_700Bold', fontSize: 14, color: '#142A10' },
  unreadDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: '#164521' },
  notifMessage: { fontFamily: 'Manrope_500Medium', fontSize: 12.5, color: '#4B5E48', lineHeight: 18 },
  notifMetaRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4, gap: 8 },
  metaLeft: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6, flex: 1 },
  farmTag: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 11,
    color: '#164521',
    backgroundColor: '#EDF6E5',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  priorityBadge: {
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  priorityText: { fontFamily: 'Manrope_700Bold', fontSize: 10, color: '#991B1B' },
  notifDate: { fontFamily: 'Manrope_500Medium', fontSize: 11.5, color: '#6E7C6B' },
  dismissText: { fontFamily: 'Manrope_600SemiBold', fontSize: 12, color: '#991B1B' },
  loadMoreBtn: {
    minHeight: 48,
    borderRadius: 12,
    backgroundColor: '#EDF6E5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadMoreText: { fontFamily: 'Manrope_700Bold', fontSize: 13.5, color: '#164521' },
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
  tamilBody: { fontFamily: 'NotoSansTamil_500Medium' },
});
