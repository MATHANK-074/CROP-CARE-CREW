import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { useFocusEffect, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BackArrowIcon } from '../../components/profile/ProfileIcons';
import { INVENTORY_ASSETS } from '../../components/livestock/v1/LivestockV1Shared';
import { fontFamilies } from '../../theme/typography';
import { useFarm } from '../../context/FarmContext';
import { useAuth, useLanguage } from '../../hooks';
import {
  createReplenishmentReminder,
  deleteReplenishmentReminder,
  fetchFarmFeedInventory,
  fetchFeedAlerts,
  fetchFeedAlertSummary,
  fetchReplenishmentReminders,
  getTodayLocalIso,
  isValidIsoDate,
  markAllFeedAlertsRead,
  markFeedAlertRead,
  updateReplenishmentReminder,
  type FeedAlertSummary,
  type FeedInventoryAlertItem,
  type FeedInventoryItem,
  type FeedReplenishmentReminderItem,
} from '../../services/feedInventoryService';

const C = {
  forest: '#164521',
  action: '#08752B',
  softGreen: '#EDF6E5',
  bg: '#FFFFFF',
  text: '#142A10',
  sub: '#536052',
  border: '#E2E8DF',
  lowBg: '#FFF4D6',
  lowText: '#B45309',
  outBg: '#FDEBEC',
  outText: '#DC2626',
  neutralBg: '#F3F5F2',
};

type AlertTabFilter = 'all' | 'out_of_stock' | 'low_stock' | 'reminders' | 'resolved';

function getFeedImage(cat: string) {
  const k = String(cat || '').toLowerCase();
  if (k.includes('green')) return INVENTORY_ASSETS.greenFodder;
  if (k.includes('dry')) return INVENTORY_ASSETS.dryFodder;
  if (k.includes('protein')) return INVENTORY_ASSETS.proteinFeed;
  if (k.includes('energy')) return INVENTORY_ASSETS.energyFeed;
  if (k.includes('mineral') || k.includes('supplement')) return INVENTORY_ASSETS.mineralMixture;
  if (k.includes('calf')) return INVENTORY_ASSETS.calfFeed;
  if (k.includes('silage')) return INVENTORY_ASSETS.silage;
  return INVENTORY_ASSETS.commercialFeed;
}

function formatDateTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export default function FeedAlertsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { session } = useAuth();
  const { activeFarmId } = useFarm();
  const { language } = useLanguage();
  const isTamil = language === 'ta';

  const sessionRef = useRef(session);
  sessionRef.current = session;

  const [filter, setFilter] = useState<AlertTabFilter>('all');
  const [loading, setLoading] = useState(true);
  const [alerts, setAlerts] = useState<FeedInventoryAlertItem[]>([]);
  const [summary, setSummary] = useState<FeedAlertSummary | null>(null);
  const [reminders, setReminders] = useState<FeedReplenishmentReminderItem[]>([]);
  const [inventoryItems, setInventoryItems] = useState<FeedInventoryItem[]>([]);
  const [isCached, setIsCached] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  // Add Reminder modal state
  const [showReminderModal, setShowReminderModal] = useState(false);
  const [remIngredientId, setRemIngredientId] = useState('napier_co4');
  const [remDate, setRemDate] = useState(getTodayLocalIso());
  const [remTime, setRemTime] = useState('08:00');
  const [remRepeat, setRemRepeat] = useState<'none' | 'daily' | 'weekly' | 'monthly'>('weekly');
  const [remNotes, setRemNotes] = useState('');
  const [remError, setRemError] = useState<string | null>(null);
  const [savingRem, setSavingRem] = useState(false);

  const loadData = useCallback(async () => {
    const s = sessionRef.current;
    if (!s || !activeFarmId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const apiFilter = filter === 'reminders' ? 'all' : filter;
    const [alertsRes, summaryRes, remRes, invRes] = await Promise.all([
      fetchFeedAlerts(s, activeFarmId, apiFilter),
      fetchFeedAlertSummary(s, activeFarmId),
      fetchReplenishmentReminders(s, activeFarmId),
      fetchFarmFeedInventory(s, activeFarmId),
    ]);
    setAlerts(alertsRes.alerts);
    setIsCached(alertsRes.isCached || summaryRes.isCached);
    if (alertsRes.lastSyncedAt) setLastSyncedAt(alertsRes.lastSyncedAt);
    if (summaryRes.summary) setSummary(summaryRes.summary);
    setReminders(remRes.reminders);
    setInventoryItems(invRes.items);
    if (invRes.items.length > 0 && !invRes.items.some((i) => i.ingredientId === remIngredientId)) {
      setRemIngredientId(invRes.items[0].ingredientId);
    }
    setLoading(false);
  }, [activeFarmId, filter, remIngredientId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const handleMarkRead = async (alertId: string) => {
    const s = sessionRef.current;
    if (!s || !activeFarmId) return;
    setAlerts((prev) =>
      prev.map((a) => (a._id === alertId ? { ...a, read: true, readAt: new Date().toISOString() } : a))
    );
    await markFeedAlertRead(s, activeFarmId, alertId);
    const sumRes = await fetchFeedAlertSummary(s, activeFarmId);
    if (sumRes.summary) setSummary(sumRes.summary);
  };

  const handleMarkAllRead = async () => {
    const s = sessionRef.current;
    if (!s || !activeFarmId) return;
    setAlerts((prev) => prev.map((a) => ({ ...a, read: true, readAt: new Date().toISOString() })));
    await markAllFeedAlertsRead(s, activeFarmId);
    const sumRes = await fetchFeedAlertSummary(s, activeFarmId);
    if (sumRes.summary) setSummary(sumRes.summary);
  };

  const handleCreateReminder = async () => {
    const s = sessionRef.current;
    if (!s || !activeFarmId || savingRem) return;
    if (!isValidIsoDate(remDate)) {
      setRemError(isTamil ? 'சரியான தேதியை (YYYY-MM-DD) உள்ளிடவும்.' : 'Enter a valid date (YYYY-MM-DD).');
      return;
    }
    if (!/^\d{2}:\d{2}$/.test(remTime)) {
      setRemError(isTamil ? 'சரியான நேரத்தை (HH:mm) உள்ளிடவும்.' : 'Enter a valid time (HH:mm).');
      return;
    }
    setRemError(null);
    setSavingRem(true);
    const res = await createReplenishmentReminder(s, activeFarmId, {
      ingredientId: remIngredientId,
      reminderDate: remDate,
      reminderTime: remTime,
      repeatFrequency: remRepeat,
      notes: remNotes,
      idempotencyKey: `rem_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    });
    setSavingRem(false);
    if (!res.ok) {
      setRemError(res.error || 'Failed to save reminder.');
      return;
    }
    setShowReminderModal(false);
    setRemNotes('');
    loadData();
  };

  const handleToggleReminder = async (rem: FeedReplenishmentReminderItem, nextVal: boolean) => {
    const s = sessionRef.current;
    if (!s || !activeFarmId) return;
    setReminders((prev) => prev.map((r) => (r._id === rem._id ? { ...r, enabled: nextVal } : r)));
    await updateReplenishmentReminder(s, activeFarmId, rem._id, { enabled: nextVal });
  };

  const handleDeleteReminder = async (remId: string) => {
    const s = sessionRef.current;
    if (!s || !activeFarmId) return;
    setReminders((prev) => prev.filter((r) => r._id !== remId));
    await deleteReplenishmentReminder(s, activeFarmId, remId);
  };

  const tabs: Array<{ id: AlertTabFilter; en: string; ta: string }> = [
    { id: 'all', en: 'All Alerts', ta: 'அனைத்து எச்சரிக்கைகள்' },
    { id: 'out_of_stock', en: 'Out of Stock', ta: 'இருப்பு இல்லை' },
    { id: 'low_stock', en: 'Low Stock', ta: 'குறைந்த இருப்பு' },
    { id: 'reminders', en: 'Reminders', ta: 'நினைவூட்டல்கள்' },
    { id: 'resolved', en: 'Resolved', ta: 'தீர்க்கப்பட்டவை' },
  ];

  const reminderIngredients = useMemo(() => {
    if (inventoryItems.length > 0) return inventoryItems;
    return [
      { ingredientId: 'napier_co4', feedName: 'Napier CO 4', feedNameTa: 'நேப்பியர் CO 4' },
      { ingredientId: 'paddy_straw', feedName: 'Paddy Straw', feedNameTa: 'நெல் வைக்கோல்' },
      { ingredientId: 'groundnut_cake', feedName: 'Groundnut Cake', feedNameTa: 'கடலை புண்ணாக்கு' },
    ] as FeedInventoryItem[];
  }, [inventoryItems]);

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <StatusBar style="dark" />
      <View style={styles.header}>
        <Pressable
          onPress={() => {
            if (router.canGoBack()) router.back();
            else router.replace('/livestock/feed-inventory' as any);
          }}
          style={styles.iconBtn}
          accessibilityLabel="Back"
        >
          <BackArrowIcon size={20} color={C.text} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, isTamil && styles.tamilBold]}>
            {isTamil ? 'தீவன எச்சரிக்கைகள்' : 'Feed Alerts'}
          </Text>
          <Text style={styles.sub}>
            {isCached
              ? isTamil
                ? 'ஆஃப்லைன் சேமிக்கப்பட்ட எச்சரிக்கைகள்'
                : 'Showing offline cached alerts'
              : lastSyncedAt
                ? `${isTamil ? 'கடைசி ஒத்திசைவு' : 'Last synced'}: ${formatDateTime(lastSyncedAt)}`
                : isTamil
                  ? 'குறைந்த இருப்பு மற்றும் நினைவூட்டல்கள்'
                  : 'Low-stock alerts & replenishment reminders'}
          </Text>
        </View>
        {(summary?.unreadCount || 0) > 0 ? (
          <Pressable onPress={handleMarkAllRead} style={styles.markAllBtn}>
            <Text style={styles.markAllText}>
              {isTamil ? 'அனைத்தையும் படித்ததாகக் குறி' : 'Mark All Read'}
            </Text>
          </Pressable>
        ) : null}
      </View>

      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 14, paddingBottom: Math.max(insets.bottom + 24, 32) }}
        showsVerticalScrollIndicator={false}
      >
        {/* Summary Grid */}
        <View style={styles.summaryGrid}>
          <View style={[styles.summaryCard, { backgroundColor: C.outBg }]}>
            <Text style={[styles.summaryVal, { color: C.outText }]}>{summary?.outOfStockCount ?? 0}</Text>
            <Text style={[styles.summaryLabel, { color: C.outText }]}>
              {isTamil ? 'தீவன இருப்பு இல்லை' : 'Out of Stock'}
            </Text>
          </View>
          <View style={[styles.summaryCard, { backgroundColor: C.lowBg }]}>
            <Text style={[styles.summaryVal, { color: C.lowText }]}>{summary?.lowStockCount ?? 0}</Text>
            <Text style={[styles.summaryLabel, { color: C.lowText }]}>
              {isTamil ? 'குறைந்த தீவன இருப்பு' : 'Low Stock'}
            </Text>
          </View>
          <View style={[styles.summaryCard, { backgroundColor: C.softGreen }]}>
            <Text style={[styles.summaryVal, { color: C.forest }]}>{summary?.estimatedShortageCount ?? 0}</Text>
            <Text style={[styles.summaryLabel, { color: C.forest }]}>
              {isTamil ? 'மதிப்பிடப்பட்ட பற்றாக்குறை' : 'Est. Shortage'}
            </Text>
          </View>
          <View style={[styles.summaryCard, { backgroundColor: C.neutralBg }]}>
            <Text style={[styles.summaryVal, { color: C.text }]}>{summary?.unreadCount ?? 0}</Text>
            <Text style={[styles.summaryLabel, { color: C.sub }]}>
              {isTamil ? 'படிக்காதவை' : 'Unread'}
            </Text>
          </View>
        </View>

        {/* Filter Chips */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
          {tabs.map((t) => {
            const active = filter === t.id;
            return (
              <Pressable
                key={t.id}
                onPress={() => setFilter(t.id)}
                style={[styles.filterChip, active && styles.filterChipActive]}
              >
                <Text style={[styles.filterText, active && styles.filterTextActive]}>
                  {isTamil ? t.ta : t.en}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {loading ? (
          <View style={styles.centerBox}>
            <ActivityIndicator color={C.action} />
          </View>
        ) : filter === 'reminders' ? (
          <View style={{ gap: 10 }}>
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, isTamil && styles.tamilBold]}>
                {isTamil ? 'தீவனம் வாங்குவதற்கான நினைவூட்டல்கள்' : 'Replenishment Reminders'}
              </Text>
              <Pressable onPress={() => setShowReminderModal(true)} style={styles.addRemBtn}>
                <Text style={styles.addRemText}>+ {isTamil ? 'சேர்க்க' : 'Add Reminder'}</Text>
              </Pressable>
            </View>
            <Text style={styles.disclaimerText}>
              {isTamil
                ? 'நினைவூட்டல்கள் இருப்பை மாற்றாது அல்லது செலவுப் பதிவை உருவாக்காது.'
                : 'Reminders never modify stock balances or create financial expenses.'}
            </Text>
            {reminders.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyText}>
                  {isTamil ? 'நினைவூட்டல்கள் எதுவும் இல்லை.' : 'No replenishment reminders configured.'}
                </Text>
              </View>
            ) : (
              reminders.map((rem) => (
                <View key={rem._id} style={styles.card}>
                  <View style={styles.cardTop}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.cardTitle, isTamil && styles.tamilBold]}>
                        {isTamil && rem.feedNameTa ? rem.feedNameTa : rem.feedName}
                      </Text>
                      <Text style={styles.cardSub}>
                        {rem.reminderDate} · {rem.reminderTime} · {rem.repeatFrequency}
                      </Text>
                      {rem.notes ? <Text style={styles.notesText}>{rem.notes}</Text> : null}
                    </View>
                    <Switch
                      value={rem.enabled}
                      onValueChange={(v) => handleToggleReminder(rem, v)}
                      trackColor={{ false: '#D1D5DB', true: '#A3D95C' }}
                      thumbColor={rem.enabled ? C.action : '#9CA3AF'}
                    />
                  </View>
                  <View style={styles.actionsRow}>
                    <Pressable
                      onPress={() =>
                        router.push(`/livestock/add-stock?ingredientId=${encodeURIComponent(rem.ingredientId)}` as any)
                      }
                      style={styles.primaryActionBtn}
                    >
                      <Text style={styles.primaryActionText}>{isTamil ? 'இருப்பு சேர்' : 'Add Stock'}</Text>
                    </Pressable>
                    <Pressable onPress={() => handleDeleteReminder(rem._id)} style={styles.ghostDangerBtn}>
                      <Text style={styles.ghostDangerText}>{isTamil ? 'நீக்கு' : 'Remove'}</Text>
                    </Pressable>
                  </View>
                </View>
              ))
            )}
          </View>
        ) : alerts.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>
              {isTamil ? 'இந்தப் பிரிவில் எச்சரிக்கைகள் இல்லை.' : 'No alerts in this category.'}
            </Text>
          </View>
        ) : (
          <View style={{ gap: 10 }}>
            {alerts.map((alert) => {
              const isOut = alert.alertType === 'out_of_stock';
              const isResolved = alert.status === 'resolved';
              return (
                <View
                  key={alert._id}
                  style={[
                    styles.card,
                    !alert.read && !isResolved && styles.cardUnread,
                  ]}
                >
                  <View style={styles.cardTop}>
                    <Image source={getFeedImage(alert.category)} style={styles.feedImg} contentFit="cover" />
                    <View style={{ flex: 1 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        {!alert.read && !isResolved ? <View style={styles.unreadDot} /> : null}
                        <Text style={[styles.cardTitle, isTamil && styles.tamilBold]} numberOfLines={1}>
                          {isTamil && alert.feedNameTa ? alert.feedNameTa : alert.feedName}
                        </Text>
                      </View>
                      <Text style={styles.cardSub}>
                        {isTamil ? 'மீதமுள்ள தீவனம்' : 'Remaining Stock'}: {alert.currentQuantity} {alert.canonicalUnit}
                        {alert.configuredThreshold !== null
                          ? ` · ${isTamil ? 'வரம்பு' : 'Threshold'}: ${alert.configuredThreshold} ${alert.canonicalUnit}`
                          : ''}
                      </Text>
                      <View style={styles.badgeRow}>
                        <View
                          style={[
                            styles.badge,
                            {
                              backgroundColor: isResolved
                                ? C.softGreen
                                : isOut
                                  ? C.outBg
                                  : C.lowBg,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.badgeText,
                              {
                                color: isResolved
                                  ? C.action
                                  : isOut
                                    ? C.outText
                                    : C.lowText,
                              },
                            ]}
                          >
                            {isResolved
                              ? isTamil
                                ? 'தீர்க்கப்பட்டது'
                                : 'Resolved'
                              : isOut
                                ? isTamil
                                  ? 'தீவன இருப்பு இல்லை'
                                  : 'Out of Stock'
                                : alert.alertType === 'estimated_shortage'
                                  ? isTamil
                                    ? 'மதிப்பிடப்பட்ட பற்றாக்குறை'
                                    : 'Est. Shortage'
                                  : isTamil
                                    ? 'குறைந்த தீவன இருப்பு'
                                    : 'Low Stock'}
                          </Text>
                        </View>
                        <Text style={styles.timeText}>{formatDateTime(alert.updatedAt)}</Text>
                      </View>
                    </View>
                  </View>

                  <Text style={styles.msgText}>{isTamil ? alert.messageTa : alert.messageEn}</Text>

                  <Text style={styles.coverageText}>
                    {alert.estimatedRemainingDays !== null
                      ? `${isTamil ? 'மதிப்பிடப்பட்ட மீதமுள்ள நாட்கள்' : 'Estimated Remaining Days'}: ~${alert.estimatedRemainingDays} ${isTamil ? 'நாட்கள்' : 'days'}`
                      : isTamil
                        ? 'மீதமுள்ள நாட்களை மதிப்பிட போதுமான தீவனப் பதிவுகள் இல்லை.'
                        : 'Not enough feeding records to estimate remaining days.'}
                  </Text>

                  <View style={styles.actionsRow}>
                    <Pressable
                      onPress={() =>
                        router.push(`/livestock/add-stock?ingredientId=${encodeURIComponent(alert.ingredientId)}` as any)
                      }
                      style={styles.primaryActionBtn}
                    >
                      <Text style={styles.primaryActionText}>{isTamil ? 'இருப்பு சேர்' : 'Add Stock'}</Text>
                    </Pressable>
                    <Pressable
                      onPress={() =>
                        router.push(`/livestock/feed-inventory?ingredientId=${encodeURIComponent(alert.ingredientId)}` as any)
                      }
                      style={styles.secondaryActionBtn}
                    >
                      <Text style={styles.secondaryActionText}>{isTamil ? 'விவரம்' : 'Details'}</Text>
                    </Pressable>
                    <Pressable
                      onPress={() =>
                        router.push(`/livestock/feed-inventory?tab=settings&ingredientId=${encodeURIComponent(alert.ingredientId)}` as any)
                      }
                      style={styles.secondaryActionBtn}
                    >
                      <Text style={styles.secondaryActionText}>{isTamil ? 'வரம்பு' : 'Threshold'}</Text>
                    </Pressable>
                    {!alert.read ? (
                      <Pressable onPress={() => handleMarkRead(alert._id)} style={styles.secondaryActionBtn}>
                        <Text style={styles.secondaryActionText}>{isTamil ? 'படித்தேன்' : 'Mark Read'}</Text>
                      </Pressable>
                    ) : null}
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* Add Replenishment Reminder Modal */}
      <Modal visible={showReminderModal} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={[styles.modalTitle, isTamil && styles.tamilBold]}>
              {isTamil ? 'தீவனம் வாங்க நினைவூட்டல்' : 'Add Replenishment Reminder'}
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingVertical: 6 }}>
              {reminderIngredients.map((item) => {
                const selected = item.ingredientId === remIngredientId;
                return (
                  <Pressable
                    key={item.ingredientId}
                    onPress={() => setRemIngredientId(item.ingredientId)}
                    style={[styles.filterChip, selected && styles.filterChipActive]}
                  >
                    <Text style={[styles.filterText, selected && styles.filterTextActive]}>
                      {isTamil && item.feedNameTa ? item.feedNameTa : item.feedName}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
            <Text style={styles.inputLabel}>{isTamil ? 'தேதி (YYYY-MM-DD)' : 'Date (YYYY-MM-DD)'}</Text>
            <TextInput style={styles.input} value={remDate} onChangeText={setRemDate} placeholder="2026-12-25" />
            <Text style={styles.inputLabel}>{isTamil ? 'நேரம் (HH:mm)' : 'Time (HH:mm)'}</Text>
            <TextInput style={styles.input} value={remTime} onChangeText={setRemTime} placeholder="08:00" />
            <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
              {(['none', 'daily', 'weekly', 'monthly'] as const).map((freq) => (
                <Pressable
                  key={freq}
                  onPress={() => setRemRepeat(freq)}
                  style={[styles.filterChip, remRepeat === freq && styles.filterChipActive]}
                >
                  <Text style={[styles.filterText, remRepeat === freq && styles.filterTextActive]}>{freq}</Text>
                </Pressable>
              ))}
            </View>
            <Text style={styles.inputLabel}>{isTamil ? 'குறிப்புகள் (விருப்பம்)' : 'Notes (optional)'}</Text>
            <TextInput
              style={styles.input}
              value={remNotes}
              onChangeText={setRemNotes}
              placeholder={isTamil ? 'எ.கா. வியாபாரியிடம் வாங்கவும்' : 'e.g. Call local supplier'}
            />
            {remError ? <Text style={styles.errorText}>{remError}</Text> : null}
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 8 }}>
              <Pressable onPress={() => setShowReminderModal(false)} style={styles.modalCancel}>
                <Text style={styles.secondaryActionText}>{isTamil ? 'ரத்து' : 'Cancel'}</Text>
              </Pressable>
              <Pressable onPress={handleCreateReminder} disabled={savingRem} style={styles.modalSave}>
                <Text style={styles.primaryActionText}>
                  {savingRem ? '...' : isTamil ? 'சேமி' : 'Save Reminder'}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.bg },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 10 },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontFamily: fontFamilies.displayBold, fontSize: 19, color: C.text },
  tamilBold: { fontFamily: fontFamilies.tamilBold },
  sub: { fontFamily: fontFamilies.bodyMedium, fontSize: 12, color: C.sub },
  markAllBtn: {
    backgroundColor: C.softGreen,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
    minHeight: 40,
    justifyContent: 'center',
  },
  markAllText: { fontFamily: fontFamilies.bodySemiBold, fontSize: 12, color: C.action },
  summaryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  summaryCard: { width: '48.5%', borderRadius: 14, padding: 12 },
  summaryVal: { fontFamily: fontFamilies.displayBold, fontSize: 20 },
  summaryLabel: { fontFamily: fontFamilies.bodySemiBold, fontSize: 12, marginTop: 2 },
  filterRow: { gap: 8, paddingBottom: 12 },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.bg,
  },
  filterChipActive: { backgroundColor: C.forest, borderColor: C.forest },
  filterText: { fontFamily: fontFamilies.bodySemiBold, fontSize: 12, color: C.sub },
  filterTextActive: { color: '#FFFFFF' },
  centerBox: { paddingVertical: 32, alignItems: 'center' },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sectionTitle: { fontFamily: fontFamilies.displayBold, fontSize: 16, color: C.text },
  addRemBtn: { backgroundColor: C.action, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10 },
  addRemText: { fontFamily: fontFamilies.bodySemiBold, fontSize: 12, color: '#FFFFFF' },
  disclaimerText: { fontFamily: fontFamilies.bodyMedium, fontSize: 11.5, color: C.sub },
  emptyCard: {
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
  },
  emptyText: { fontFamily: fontFamilies.bodyMedium, fontSize: 13, color: C.sub },
  card: {
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 16,
    padding: 12,
    backgroundColor: C.bg,
    gap: 8,
  },
  cardUnread: { borderColor: C.action, backgroundColor: '#FAFDF8' },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  feedImg: { width: 52, height: 52, borderRadius: 12 },
  unreadDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: C.action },
  cardTitle: { fontFamily: fontFamilies.displayBold, fontSize: 15, color: C.text, flex: 1 },
  cardSub: { fontFamily: fontFamilies.bodyMedium, fontSize: 12, color: C.sub, marginTop: 2 },
  badgeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  badgeText: { fontFamily: fontFamilies.bodySemiBold, fontSize: 11 },
  timeText: { fontFamily: fontFamilies.bodyMedium, fontSize: 11, color: C.sub },
  msgText: { fontFamily: fontFamilies.bodySemiBold, fontSize: 13, color: C.text },
  coverageText: { fontFamily: fontFamilies.bodyMedium, fontSize: 11.5, color: C.sub },
  notesText: { fontFamily: fontFamilies.bodyMedium, fontSize: 12, color: C.text, marginTop: 3 },
  actionsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 2 },
  primaryActionBtn: {
    backgroundColor: C.action,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    minHeight: 40,
    justifyContent: 'center',
  },
  primaryActionText: { fontFamily: fontFamilies.bodySemiBold, fontSize: 12, color: '#FFFFFF' },
  secondaryActionBtn: {
    backgroundColor: C.softGreen,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
    minHeight: 40,
    justifyContent: 'center',
  },
  secondaryActionText: { fontFamily: fontFamilies.bodySemiBold, fontSize: 12, color: C.forest },
  ghostDangerBtn: {
    backgroundColor: C.outBg,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
    minHeight: 40,
    justifyContent: 'center',
  },
  ghostDangerText: { fontFamily: fontFamilies.bodySemiBold, fontSize: 12, color: C.outText },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    padding: 18,
  },
  modalCard: { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 16, gap: 8 },
  modalTitle: { fontFamily: fontFamilies.displayBold, fontSize: 16, color: C.text },
  inputLabel: { fontFamily: fontFamilies.bodySemiBold, fontSize: 12, color: C.sub },
  input: {
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontFamily: fontFamilies.bodyMedium,
    fontSize: 13,
    color: C.text,
  },
  errorText: { fontFamily: fontFamilies.bodySemiBold, fontSize: 12, color: C.outText },
  modalCancel: {
    flex: 1,
    backgroundColor: C.neutralBg,
    paddingVertical: 11,
    borderRadius: 10,
    alignItems: 'center',
  },
  modalSave: {
    flex: 1,
    backgroundColor: C.action,
    paddingVertical: 11,
    borderRadius: 10,
    alignItems: 'center',
  },
});
