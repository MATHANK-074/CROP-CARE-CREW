import AsyncStorage from '@react-native-async-storage/async-storage';
import { apiRequest } from './api/client';
import { checkIsOnline } from './sync/syncService';
import type { AuthSession } from '../types';

export type NotificationCategoryKey =
  | 'crop_disease'
  | 'weather'
  | 'tasks'
  | 'irrigation'
  | 'livestock'
  | 'feed_inventory'
  | 'dairy_finance'
  | 'market'
  | 'system_sync';

export interface NotificationPreferencesDto {
  enabled: boolean;
  pushEnabled: boolean;
  inAppEnabled: boolean;
  categories: Record<NotificationCategoryKey, boolean>;
  sound: 'default' | 'silent';
  vibration: boolean;
  quietHours: {
    enabled: boolean;
    startTime: string;
    endTime: string;
    timezone: string;
  };
  language: 'app' | 'en' | 'ta';
  farmScope: 'all' | 'selected';
  selectedFarmIds: string[];
  version: number;
  updatedAt: string | null;
}

export interface NotificationRecordDto {
  notificationId: string;
  farmId: string | null;
  category: NotificationCategoryKey;
  eventType: string;
  sourceModule: string | null;
  sourceEntityId: string | null;
  title: string;
  message: string;
  localizedTitle?: { en: string | null; ta: string | null } | null;
  localizedMessage?: { en: string | null; ta: string | null } | null;
  priority: 'low' | 'normal' | 'high' | 'critical';
  actionRoute: string;
  actionParams: Record<string, unknown> | null;
  read: boolean;
  readAt: string | null;
  createdAt: string;
}

const PREF_CACHE_PREFIX = 'kg_np_cache_v1:';
const PREF_PENDING_PREFIX = 'kg_np_pending_v1:';
const PREF_ATTENTION_PREFIX = 'kg_np_attention_v1:';
const NOTIF_LIST_CACHE_PREFIX = 'kg_notif_list_cache_v1:';
const NOTIF_PENDING_ACTIONS_PREFIX = 'kg_notif_pending_actions_v1:';

interface PendingPrefOp {
  opId: string;
  idempotencyKey: string;
  payload: Record<string, unknown>;
}

interface PendingNotifAction {
  opId: string;
  kind: 'read' | 'read_all' | 'dismiss';
  notificationId?: string;
}

export async function getPendingNotificationPrefCount(userId: string): Promise<number> {
  if (!userId) return 0;
  try {
    const raw = await AsyncStorage.getItem(`${PREF_PENDING_PREFIX}${userId}`);
    const list = raw ? (JSON.parse(raw) as PendingPrefOp[]) : [];
    return list.length;
  } catch {
    return 0;
  }
}

export async function flushPendingNotificationSync(
  session: AuthSession
): Promise<{ syncedPrefs: number; syncedActions: number; conflictCount: number }> {
  if (!session?.user?.id || !session.token) {
    return { syncedPrefs: 0, syncedActions: 0, conflictCount: 0 };
  }
  const online = await checkIsOnline();
  if (!online) return { syncedPrefs: 0, syncedActions: 0, conflictCount: 0 };

  const userId = session.user.id;
  let syncedPrefs = 0;
  let syncedActions = 0;
  let conflictCount = 0;

  // 1. Flush preference updates
  try {
    const raw = await AsyncStorage.getItem(`${PREF_PENDING_PREFIX}${userId}`);
    const queue: PendingPrefOp[] = raw ? JSON.parse(raw) : [];
    if (queue.length > 0) {
      const remaining: PendingPrefOp[] = [];
      const naRaw = await AsyncStorage.getItem(`${PREF_ATTENTION_PREFIX}${userId}`);
      const attention: Array<PendingPrefOp & { error: string; code?: string }> = naRaw
        ? JSON.parse(naRaw)
        : [];

      for (const op of queue) {
        const res = await apiRequest<{ preferences: NotificationPreferencesDto; code?: string }>(
          '/api/profile/notification-preferences',
          {
            method: 'PATCH',
            token: session.token,
            body: { ...op.payload, idempotencyKey: op.idempotencyKey },
          }
        );
        if (res.ok && res.data?.preferences) {
          syncedPrefs += 1;
          await AsyncStorage.setItem(
            `${PREF_CACHE_PREFIX}${userId}`,
            JSON.stringify(res.data.preferences)
          );
        } else if (res.status === 409) {
          conflictCount += 1;
          attention.push({
            ...op,
            code: (res.data as any)?.code || 'NOTIFICATION_PREFS_VERSION_CONFLICT',
            error: res.message || 'Preference version conflict.',
          });
        } else if (res.status >= 400 && res.status < 500) {
          attention.push({
            ...op,
            code: (res.data as any)?.code,
            error: res.message || 'Validation error.',
          });
        } else {
          remaining.push(op);
        }
      }
      await AsyncStorage.setItem(`${PREF_PENDING_PREFIX}${userId}`, JSON.stringify(remaining));
      await AsyncStorage.setItem(`${PREF_ATTENTION_PREFIX}${userId}`, JSON.stringify(attention));
    }
  } catch {
    // Non-fatal
  }

  // 2. Flush read/dismiss actions
  try {
    const rawAct = await AsyncStorage.getItem(`${NOTIF_PENDING_ACTIONS_PREFIX}${userId}`);
    const actQueue: PendingNotifAction[] = rawAct ? JSON.parse(rawAct) : [];
    if (actQueue.length > 0) {
      const remAct: PendingNotifAction[] = [];
      for (const act of actQueue) {
        let res;
        if (act.kind === 'read' && act.notificationId) {
          res = await apiRequest(
            `/api/notifications/${encodeURIComponent(act.notificationId)}/read`,
            { method: 'PATCH', token: session.token }
          );
        } else if (act.kind === 'read_all') {
          res = await apiRequest('/api/notifications/read-all', {
            method: 'PATCH',
            token: session.token,
            body: {},
          });
        } else if (act.kind === 'dismiss' && act.notificationId) {
          res = await apiRequest(
            `/api/notifications/${encodeURIComponent(act.notificationId)}`,
            { method: 'DELETE', token: session.token }
          );
        }
        if (res?.ok || (res && res.status >= 400 && res.status < 500)) {
          syncedActions += 1;
        } else {
          remAct.push(act);
        }
      }
      await AsyncStorage.setItem(`${NOTIF_PENDING_ACTIONS_PREFIX}${userId}`, JSON.stringify(remAct));
    }
  } catch {
    // Non-fatal
  }

  return { syncedPrefs, syncedActions, conflictCount };
}

export async function fetchNotificationPreferences(session: AuthSession): Promise<{
  ok: boolean;
  preferences?: NotificationPreferencesDto;
  fromCache?: boolean;
  pendingCount: number;
  errorCode?: string;
  message?: string;
}> {
  const userId = session.user.id;
  const pendingCount = await getPendingNotificationPrefCount(userId);
  const online = await checkIsOnline();

  if (!online) {
    const raw = await AsyncStorage.getItem(`${PREF_CACHE_PREFIX}${userId}`);
    if (raw) {
      return {
        ok: true,
        preferences: JSON.parse(raw) as NotificationPreferencesDto,
        fromCache: true,
        pendingCount,
      };
    }
    return { ok: false, pendingCount, errorCode: 'OFFLINE', message: 'Offline and no cached preferences.' };
  }

  const res = await apiRequest<{ preferences: NotificationPreferencesDto; code?: string }>(
    '/api/profile/notification-preferences',
    { method: 'GET', token: session.token }
  );

  if (res.ok && res.data?.preferences) {
    await AsyncStorage.setItem(`${PREF_CACHE_PREFIX}${userId}`, JSON.stringify(res.data.preferences));
    return { ok: true, preferences: res.data.preferences, fromCache: false, pendingCount };
  }

  const raw = await AsyncStorage.getItem(`${PREF_CACHE_PREFIX}${userId}`);
  if (raw) {
    return {
      ok: true,
      preferences: JSON.parse(raw) as NotificationPreferencesDto,
      fromCache: true,
      pendingCount,
    };
  }
  return {
    ok: false,
    pendingCount,
    errorCode: (res.data as any)?.code || 'SERVER_ERROR',
    message: res.message || 'Could not load notification preferences.',
  };
}

export async function updateNotificationPreferences(
  session: AuthSession,
  payload: Partial<NotificationPreferencesDto> & { idempotencyKey?: string }
): Promise<{
  ok: boolean;
  offlineQueued: boolean;
  preferences?: NotificationPreferencesDto;
  latest?: NotificationPreferencesDto;
  errorCode?: string;
  message?: string;
}> {
  const userId = session.user.id;
  const idempotencyKey =
    payload.idempotencyKey || `np_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const body = { ...payload, idempotencyKey };

  const online = await checkIsOnline();
  if (!online) {
    const raw = await AsyncStorage.getItem(`${PREF_PENDING_PREFIX}${userId}`);
    const queue: PendingPrefOp[] = raw ? JSON.parse(raw) : [];
    queue.push({ opId: idempotencyKey, idempotencyKey, payload: body });
    await AsyncStorage.setItem(`${PREF_PENDING_PREFIX}${userId}`, JSON.stringify(queue));
    return { ok: true, offlineQueued: true };
  }

  const res = await apiRequest<{
    preferences?: NotificationPreferencesDto;
    latest?: NotificationPreferencesDto;
    code?: string;
    message?: string;
  }>('/api/profile/notification-preferences', {
    method: 'PATCH',
    token: session.token,
    body,
  });

  if (res.ok && res.data?.preferences) {
    await AsyncStorage.setItem(`${PREF_CACHE_PREFIX}${userId}`, JSON.stringify(res.data.preferences));
    return { ok: true, offlineQueued: false, preferences: res.data.preferences };
  }

  if (res.errorKind === 'network' || res.errorKind === 'timeout') {
    const raw = await AsyncStorage.getItem(`${PREF_PENDING_PREFIX}${userId}`);
    const queue: PendingPrefOp[] = raw ? JSON.parse(raw) : [];
    queue.push({ opId: idempotencyKey, idempotencyKey, payload: body });
    await AsyncStorage.setItem(`${PREF_PENDING_PREFIX}${userId}`, JSON.stringify(queue));
    return { ok: true, offlineQueued: true };
  }

  return {
    ok: false,
    offlineQueued: false,
    latest: res.data?.latest,
    errorCode: res.data?.code || 'SERVER_ERROR',
    message: res.message || 'Could not update notification preferences.',
  };
}

export async function resetNotificationPreferences(
  session: AuthSession
): Promise<{ ok: boolean; preferences?: NotificationPreferencesDto; message?: string }> {
  const res = await apiRequest<{ preferences?: NotificationPreferencesDto }>(
    '/api/profile/notification-preferences/reset',
    { method: 'POST', token: session.token, body: {} }
  );
  if (res.ok && res.data?.preferences) {
    await AsyncStorage.setItem(
      `${PREF_CACHE_PREFIX}${session.user.id}`,
      JSON.stringify(res.data.preferences)
    );
    return { ok: true, preferences: res.data.preferences };
  }
  return { ok: false, message: res.message || 'Could not reset notification preferences.' };
}

export async function registerNotificationDevice(
  session: AuthSession,
  payload: { installationId: string; expoPushToken: string; platform: 'android' | 'ios' | 'web' | 'unknown' }
): Promise<boolean> {
  const res = await apiRequest('/api/notifications/devices/register', {
    method: 'POST',
    token: session.token,
    body: payload,
  });
  return res.ok;
}

export async function unregisterNotificationDevice(
  session: AuthSession,
  installationId: string
): Promise<boolean> {
  const res = await apiRequest(
    `/api/notifications/devices/${encodeURIComponent(installationId)}`,
    { method: 'DELETE', token: session.token }
  );
  return res.ok;
}

export async function fetchNotifications(
  session: AuthSession,
  params: { category?: string; farmId?: string; unreadOnly?: boolean; limit?: number; cursor?: string } = {}
): Promise<{
  ok: boolean;
  notifications: NotificationRecordDto[];
  nextCursor: string | null;
  hasMore: boolean;
  fromCache?: boolean;
}> {
  const userId = session.user.id;
  const online = await checkIsOnline();
  if (!online) {
    const raw = await AsyncStorage.getItem(`${NOTIF_LIST_CACHE_PREFIX}${userId}`);
    const cached = raw ? (JSON.parse(raw) as NotificationRecordDto[]) : [];
    return { ok: true, notifications: cached, nextCursor: null, hasMore: false, fromCache: true };
  }

  const qs = new URLSearchParams();
  if (params.category) qs.set('category', params.category);
  if (params.farmId) qs.set('farmId', params.farmId);
  if (params.unreadOnly) qs.set('unreadOnly', 'true');
  if (params.limit) qs.set('limit', String(params.limit));
  if (params.cursor) qs.set('cursor', params.cursor);

  const res = await apiRequest<{
    notifications: NotificationRecordDto[];
    nextCursor: string | null;
    hasMore: boolean;
  }>(`/api/notifications?${qs.toString()}`, { method: 'GET', token: session.token });

  if (res.ok && Array.isArray(res.data?.notifications)) {
    if (!params.cursor && !params.category && !params.farmId && !params.unreadOnly) {
      await AsyncStorage.setItem(
        `${NOTIF_LIST_CACHE_PREFIX}${userId}`,
        JSON.stringify(res.data.notifications)
      ).catch(() => {});
    }
    return {
      ok: true,
      notifications: res.data.notifications,
      nextCursor: res.data.nextCursor || null,
      hasMore: Boolean(res.data.hasMore),
    };
  }

  const raw = await AsyncStorage.getItem(`${NOTIF_LIST_CACHE_PREFIX}${userId}`);
  const cached = raw ? (JSON.parse(raw) as NotificationRecordDto[]) : [];
  return { ok: false, notifications: cached, nextCursor: null, hasMore: false, fromCache: true };
}

export async function fetchUnreadCount(session: AuthSession): Promise<number> {
  const online = await checkIsOnline();
  if (!online) return 0;
  const res = await apiRequest<{ unreadCount: number }>('/api/notifications/unread-count', {
    method: 'GET',
    token: session.token,
  });
  return res.ok && typeof res.data?.unreadCount === 'number' ? res.data.unreadCount : 0;
}

export async function markNotificationRead(
  session: AuthSession,
  notificationId: string
): Promise<boolean> {
  const online = await checkIsOnline();
  if (!online) {
    const raw = await AsyncStorage.getItem(`${NOTIF_PENDING_ACTIONS_PREFIX}${session.user.id}`);
    const queue: PendingNotifAction[] = raw ? JSON.parse(raw) : [];
    queue.push({ opId: `read_${notificationId}_${Date.now()}`, kind: 'read', notificationId });
    await AsyncStorage.setItem(`${NOTIF_PENDING_ACTIONS_PREFIX}${session.user.id}`, JSON.stringify(queue));
    return true;
  }
  const res = await apiRequest(`/api/notifications/${encodeURIComponent(notificationId)}/read`, {
    method: 'PATCH',
    token: session.token,
  });
  return res.ok;
}

export async function markAllNotificationsRead(session: AuthSession): Promise<boolean> {
  const online = await checkIsOnline();
  if (!online) {
    const raw = await AsyncStorage.getItem(`${NOTIF_PENDING_ACTIONS_PREFIX}${session.user.id}`);
    const queue: PendingNotifAction[] = raw ? JSON.parse(raw) : [];
    queue.push({ opId: `read_all_${Date.now()}`, kind: 'read_all' });
    await AsyncStorage.setItem(`${NOTIF_PENDING_ACTIONS_PREFIX}${session.user.id}`, JSON.stringify(queue));
    return true;
  }
  const res = await apiRequest('/api/notifications/read-all', {
    method: 'PATCH',
    token: session.token,
    body: {},
  });
  return res.ok;
}

export async function dismissNotification(
  session: AuthSession,
  notificationId: string
): Promise<boolean> {
  const online = await checkIsOnline();
  if (!online) {
    const raw = await AsyncStorage.getItem(`${NOTIF_PENDING_ACTIONS_PREFIX}${session.user.id}`);
    const queue: PendingNotifAction[] = raw ? JSON.parse(raw) : [];
    queue.push({ opId: `dismiss_${notificationId}_${Date.now()}`, kind: 'dismiss', notificationId });
    await AsyncStorage.setItem(`${NOTIF_PENDING_ACTIONS_PREFIX}${session.user.id}`, JSON.stringify(queue));
    return true;
  }
  const res = await apiRequest(`/api/notifications/${encodeURIComponent(notificationId)}`, {
    method: 'DELETE',
    token: session.token,
  });
  return res.ok;
}
