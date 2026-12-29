import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  V1_COLORS,
  V1Header,
} from '../../components/livestock/v1/LivestockV1Shared';
import { useFarm } from '../../context/FarmContext';
import { useAuth, useLanguage } from '../../hooks';
import { fetchFarmTasks, type FarmTaskItem } from '../../services/farmModulesService';

type NotifCat = 'all' | 'inventory' | 'cattle' | 'tasks' | 'preferences';

export default function LivestockNotificationsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { session } = useAuth();
  const { activeFarmId } = useFarm();
  const { language } = useLanguage();
  const isTamil = language === 'ta';

  const sessionRef = useRef(session);
  sessionRef.current = session;

  const [cat, setCat] = useState<NotifCat>('all');
  const [tasks, setTasks] = useState<FarmTaskItem[]>([]);
  const [prefs, setPrefs] = useState({
    dailyCare: true,
    vetReminders: true,
    reproduction: true,
    feedStock: true,
  });

  const loadNotifications = useCallback(async () => {
    const s = sessionRef.current;
    if (!s || !activeFarmId) return;
    const res = await fetchFarmTasks(s, activeFarmId);
    if (res.ok && Array.isArray(res.data?.tasks)) {
      setTasks(
        res.data.tasks.filter(
          (t) =>
            (t.taskDomain === 'cattle_care' || t.taskDomain === 'cattle_feeding') &&
            t.status !== 'done' &&
            t.status !== 'cancelled'
        )
      );
    }
  }, [activeFarmId]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const notifications = useMemo(() => {
    const items: Array<{
      id: string;
      category: 'inventory' | 'cattle' | 'tasks';
      title: string;
      body: string;
      time: string;
      unread: boolean;
      route: string;
      tone: 'normal' | 'warning';
    }> = [];

    const vetTasks = tasks.filter((t) => t.taskSource === 'cattle_vet_confirmed');
    for (const vt of vetTasks) {
      items.push({
        id: `vet_${vt.taskId}`,
        category: 'cattle',
        title: isTamil && vt.titleTa ? vt.titleTa : vt.title,
        body: isTamil && vt.descriptionTa ? vt.descriptionTa : vt.description,
        time: vt.scheduledLocalDate || '',
        unread: true,
        route: '/livestock/care-activities',
        tone: 'warning',
      });
    }

    const dailyPending = tasks.filter((t) => t.taskSource !== 'cattle_vet_confirmed');
    if (dailyPending.length > 0) {
      items.push({
        id: 'daily_care_summary',
        category: 'tasks',
        title: isTamil ? 'இன்றைய தினசரி கால்நடைப் பணிகள்' : 'Daily Cattle Care Reminders',
        body: isTamil
          ? `${dailyPending.length} பராமரிப்புப் பணிகள் இன்று நிலுவையில் உள்ளன.`
          : `${dailyPending.length} cattle care activities are pending today.`,
        time: isTamil ? 'இன்று' : 'Today',
        unread: true,
        route: '/livestock/care-activities',
        tone: 'normal',
      });
    }

    return items;
  }, [tasks, isTamil]);

  const visible = useMemo(
    () => notifications.filter((n) => cat === 'all' || n.category === cat),
    [notifications, cat]
  );

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <V1Header
        title={isTamil ? 'அறிவிப்புகள்' : 'Notifications'}
        subtitle={isTamil ? 'கால்நடை & தீவன எச்சரிக்கைகள்' : 'Livestock & Feed Alerts'}
        onBack={() => router.back()}
        isTamil={isTamil}
      />

      <View style={styles.tabWrap}>
        {(
          [
            { id: 'all', en: 'All', ta: 'அனைத்தும்' },
            { id: 'inventory', en: 'Inventory', ta: 'இருப்பு' },
            { id: 'cattle', en: 'Cattle', ta: 'கால்நடை' },
            { id: 'tasks', en: 'Tasks', ta: 'பணிகள்' },
            { id: 'preferences', en: 'Prefs', ta: 'அமைப்பு' },
          ] as const
        ).map((c) => (
          <Pressable
            key={c.id}
            onPress={() => setCat(c.id)}
            style={[styles.chip, cat === c.id && styles.chipActive]}
          >
            <Text style={[styles.chipText, cat === c.id && styles.chipTextActive]}>
              {isTamil ? c.ta : c.en}
            </Text>
          </Pressable>
        ))}
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: Math.max(insets.bottom, 20) + 16 }}
      >
        {cat === 'preferences' ? (
          <View style={styles.card}>
            <Text style={styles.title}>
              {isTamil ? 'அறிவிப்பு விருப்பங்கள் (முன்னோட்டம்)' : 'Notification Preferences (Preview)'}
            </Text>
            {(
              [
                { key: 'dailyCare', en: 'Daily cattle care reminders', ta: 'தினசரி கால்நடை பராமரிப்பு நினைவூட்டல்கள்' },
                { key: 'vetReminders', en: 'Veterinary-confirmed reminders', ta: 'மருத்துவர் உறுதிப்படுத்திய நினைவூட்டல்கள்' },
                { key: 'reproduction', en: 'Reproduction observation reminders', ta: 'இனப்பெருக்க கண்காணிப்பு நினைவூட்டல்கள்' },
                { key: 'feedStock', en: 'Feed stock depletion & low-stock alerts', ta: 'தீவன இருப்பு குறைவு எச்சரிக்கைகள்' },
              ] as const
            ).map((p) => {
              const active = prefs[p.key];
              return (
                <Pressable
                  key={p.key}
                  onPress={() => setPrefs((prev) => ({ ...prev, [p.key]: !prev[p.key] }))}
                  style={styles.prefRow}
                >
                  <Text style={styles.prefText}>{isTamil ? p.ta : p.en}</Text>
                  <Text style={active ? styles.onPill : styles.offPill}>
                    {active ? (isTamil ? 'இயக்கம்' : 'ON') : isTamil ? 'நிறுத்தம்' : 'OFF'}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ) : visible.length === 0 ? (
          <View style={styles.card}>
            <Text style={styles.title}>
              {isTamil ? 'புதிய அறிவிப்புகள் இல்லை' : 'No alerts right now'}
            </Text>
            <Text style={styles.metaText}>
              {cat === 'inventory'
                ? isTamil
                  ? 'தீவன இருப்பு எச்சரிக்கைகள் இருப்புப் பதிவு இயக்கப்பட்டவுடன் இங்கே வரும்.'
                  : 'Feed stock depletion and low-stock alerts will appear here once feed stock tracking is active.'
                : isTamil
                ? 'தற்போது நிலுவையில் உள்ள கால்நடை அறிவிப்புகள் இல்லை.'
                : 'You are caught up on all livestock notifications.'}
            </Text>
          </View>
        ) : (
          visible.map((n) => (
            <Pressable
              key={n.id}
              onPress={() => router.push(n.route as any)}
              style={[
                styles.notifCard,
                n.tone === 'warning' && { backgroundColor: '#FFFBEB', borderColor: '#FDE68A' },
              ]}
            >
              <View style={styles.rowBetween}>
                <Text style={styles.notifTitle}>{n.title}</Text>
                {n.unread ? <View style={styles.unreadDot} /> : null}
              </View>
              <Text style={styles.metaText}>{n.body}</Text>
              <Text style={styles.timeText}>{n.time}</Text>
            </Pressable>
          ))
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: V1_COLORS.pageBg },
  tabWrap: {
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: V1_COLORS.cardBg,
    borderBottomWidth: 1,
    borderBottomColor: V1_COLORS.border,
  },
  chip: {
    flex: 1,
    minHeight: 38,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: V1_COLORS.border,
    backgroundColor: V1_COLORS.cardBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipActive: { backgroundColor: V1_COLORS.primaryForest, borderColor: V1_COLORS.primaryForest },
  chipText: { fontFamily: 'Figtree_600SemiBold', fontSize: 11.5, color: V1_COLORS.primaryText },
  chipTextActive: { color: '#FFFFFF' },
  card: {
    backgroundColor: V1_COLORS.cardBg,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: V1_COLORS.border,
    padding: 16,
    gap: 10,
  },
  title: { fontFamily: 'Outfit_700Bold', fontSize: 15.5, color: V1_COLORS.primaryText },
  metaText: { fontFamily: 'Figtree_400Regular', fontSize: 12.5, color: V1_COLORS.secondaryText },
  notifCard: {
    backgroundColor: V1_COLORS.cardBg,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: V1_COLORS.border,
    padding: 14,
    gap: 4,
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  notifTitle: { flex: 1, fontFamily: 'Outfit_700Bold', fontSize: 14.5, color: V1_COLORS.primaryText },
  unreadDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: V1_COLORS.secondaryGreen },
  timeText: { fontFamily: 'Figtree_600SemiBold', fontSize: 11, color: V1_COLORS.secondaryText, marginTop: 2 },
  prefRow: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: '#EEF2EC',
  },
  prefText: { flex: 1, fontFamily: 'Figtree_600SemiBold', fontSize: 13, color: V1_COLORS.primaryText },
  onPill: {
    backgroundColor: V1_COLORS.softGreen,
    color: V1_COLORS.primaryForest,
    fontFamily: 'Figtree_700Bold',
    fontSize: 11.5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  offPill: {
    backgroundColor: V1_COLORS.pageBg,
    color: V1_COLORS.secondaryText,
    fontFamily: 'Figtree_600SemiBold',
    fontSize: 11.5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
});
