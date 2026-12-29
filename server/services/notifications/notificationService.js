const crypto = require('crypto');
const Notification = require('../../models/Notification');
const { NOTIFICATION_CATEGORIES } = require('../../models/Notification');
const NotificationPreference = require('../../models/NotificationPreference');
const { DEFAULT_CATEGORIES } = require('../../models/NotificationPreference');
const NotificationDevice = require('../../models/NotificationDevice');
const NotificationDelivery = require('../../models/NotificationDelivery');
const FarmPlot = require('../../models/FarmPlot');
const User = require('../../models/User');
const { renderLocalizedNotification } = require('./notificationTemplates');

const ALLOWED_ACTION_ROUTES = new Set([
  '/home',
  '/tasks',
  '/market',
  '/livestock',
  '/livestock/feed-inventory',
  '/livestock/milk-production',
  '/livestock/finances',
  '/livestock/health',
  '/livestock/notifications',
  '/my-farm/crops',
  '/my-farm/water',
  '/profile/notifications',
  '/notifications',
]);

const ALLOWED_UPDATE_KEYS = new Set([
  'enabled',
  'pushEnabled',
  'inAppEnabled',
  'categories',
  'sound',
  'vibration',
  'quietHours',
  'language',
  'farmScope',
  'selectedFarmIds',
  'version',
  'idempotencyKey',
]);

function makeError(statusCode, code, message, extra = {}) {
  const err = new Error(message);
  err.statusCode = statusCode;
  err.code = code;
  Object.assign(err, extra);
  return err;
}

function hasUnsafeKeys(obj) {
  if (!obj || typeof obj !== 'object') return false;
  return Object.keys(obj).some((k) => k.startsWith('$') || k.includes('.'));
}

function isValidTimeHHmm(val) {
  return typeof val === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(val);
}

function isValidTimezone(tz) {
  if (typeof tz !== 'string' || !tz.trim()) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz.trim() }).format(new Date());
    return true;
  } catch {
    return false;
  }
}

function getLocalMinutesInTimezone(date, timezone = 'Asia/Kolkata') {
  const tz = isValidTimezone(timezone) ? timezone : 'Asia/Kolkata';
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: tz,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date);
  const h = Number(parts.find((p) => p.type === 'hour')?.value || 0) % 24;
  const m = Number(parts.find((p) => p.type === 'minute')?.value || 0);
  return h * 60 + m;
}

function parseHHmmToMinutes(hhmm) {
  const [h, m] = String(hhmm).split(':').map(Number);
  return h * 60 + m;
}

function isWithinQuietHours(quietHours, now = new Date()) {
  if (!quietHours || !quietHours.enabled) return false;
  if (!isValidTimeHHmm(quietHours.startTime) || !isValidTimeHHmm(quietHours.endTime)) return false;
  const start = parseHHmmToMinutes(quietHours.startTime);
  const end = parseHHmmToMinutes(quietHours.endTime);
  if (start === end) return false;

  const cur = getLocalMinutesInTimezone(now, quietHours.timezone || 'Asia/Kolkata');
  if (start < end) {
    return cur >= start && cur < end;
  }
  // Overnight schedule crossing midnight (e.g. 22:00 to 06:00)
  return cur >= start || cur < end;
}

function computeQuietHoursResumeAt(quietHours, now = new Date()) {
  const end = parseHHmmToMinutes(quietHours?.endTime || '06:00');
  const cur = getLocalMinutesInTimezone(now, quietHours?.timezone || 'Asia/Kolkata');
  let deltaMinutes = end - cur;
  if (deltaMinutes <= 0) deltaMinutes += 1440;
  return new Date(now.getTime() + deltaMinutes * 60_000);
}

async function ensureNotificationPreference(userId) {
  let pref = await NotificationPreference.findOne({ userId });
  if (!pref) {
    pref = await NotificationPreference.create({
      userId,
      enabled: true,
      pushEnabled: true,
      inAppEnabled: true,
      categories: { ...DEFAULT_CATEGORIES },
      sound: 'default',
      vibration: true,
      quietHours: { enabled: false, startTime: '22:00', endTime: '06:00', timezone: 'Asia/Kolkata' },
      language: 'app',
      farmScope: 'all',
      selectedFarmIds: [],
      version: 1,
    });
  }
  return pref;
}

function serializePreference(pref) {
  return {
    enabled: Boolean(pref.enabled),
    pushEnabled: Boolean(pref.pushEnabled),
    inAppEnabled: Boolean(pref.inAppEnabled),
    categories: {
      crop_disease: pref.categories?.crop_disease !== false,
      weather: pref.categories?.weather !== false,
      tasks: pref.categories?.tasks !== false,
      irrigation: pref.categories?.irrigation !== false,
      livestock: pref.categories?.livestock !== false,
      feed_inventory: pref.categories?.feed_inventory !== false,
      dairy_finance: pref.categories?.dairy_finance !== false,
      market: pref.categories?.market !== false,
      system_sync: pref.categories?.system_sync !== false,
    },
    sound: pref.sound === 'silent' ? 'silent' : 'default',
    vibration: pref.vibration !== false,
    quietHours: {
      enabled: Boolean(pref.quietHours?.enabled),
      startTime: pref.quietHours?.startTime || '22:00',
      endTime: pref.quietHours?.endTime || '06:00',
      timezone: pref.quietHours?.timezone || 'Asia/Kolkata',
    },
    language: ['app', 'en', 'ta'].includes(pref.language) ? pref.language : 'app',
    farmScope: pref.farmScope === 'selected' ? 'selected' : 'all',
    selectedFarmIds: Array.isArray(pref.selectedFarmIds) ? pref.selectedFarmIds : [],
    version: pref.version || 1,
    updatedAt: pref.updatedAt || null,
  };
}

async function getNotificationPreferences({ userId }) {
  const pref = await ensureNotificationPreference(userId);
  return { preferences: serializePreference(pref) };
}

async function updateNotificationPreferences({ userId, payload = {} }) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload) || hasUnsafeKeys(payload)) {
    throw makeError(400, 'INVALID_PAYLOAD', 'Invalid notification preferences payload.');
  }
  for (const k of Object.keys(payload)) {
    if (!ALLOWED_UPDATE_KEYS.has(k)) {
      throw makeError(400, 'UNSUPPORTED_FIELD', `Unsupported field: ${k}`);
    }
  }

  const pref = await ensureNotificationPreference(userId);
  const idempotencyKey = payload.idempotencyKey ? String(payload.idempotencyKey).trim() : null;
  if (idempotencyKey && pref.lastIdempotencyKey === idempotencyKey) {
    return { preferences: serializePreference(pref), idempotentHit: true };
  }

  if (payload.version !== undefined && payload.version !== null) {
    const v = Number(payload.version);
    if (!Number.isInteger(v) || v < 1) {
      throw makeError(400, 'INVALID_VERSION', 'version must be a positive integer.');
    }
    if (v !== (pref.version || 1)) {
      throw makeError(409, 'NOTIFICATION_PREFS_VERSION_CONFLICT', 'Preferences were updated elsewhere.', {
        latest: serializePreference(pref),
      });
    }
  }

  for (const boolKey of ['enabled', 'pushEnabled', 'inAppEnabled', 'vibration']) {
    if (payload[boolKey] !== undefined) {
      if (typeof payload[boolKey] !== 'boolean') {
        throw makeError(400, 'INVALID_BOOLEAN', `${boolKey} must be a boolean.`);
      }
      pref[boolKey] = payload[boolKey];
    }
  }

  if (payload.categories !== undefined) {
    if (!payload.categories || typeof payload.categories !== 'object' || Array.isArray(payload.categories)) {
      throw makeError(400, 'INVALID_CATEGORIES', 'categories must be an object.');
    }
    for (const [catKey, catVal] of Object.entries(payload.categories)) {
      if (!NOTIFICATION_CATEGORIES.includes(catKey)) {
        throw makeError(400, 'INVALID_CATEGORY', `Unsupported notification category: ${catKey}`);
      }
      if (typeof catVal !== 'boolean') {
        throw makeError(400, 'INVALID_BOOLEAN', `Category ${catKey} must be a boolean.`);
      }
      pref.categories[catKey] = catVal;
    }
  }

  if (payload.sound !== undefined) {
    if (!['default', 'silent'].includes(payload.sound)) {
      throw makeError(400, 'INVALID_SOUND', 'sound must be default or silent.');
    }
    pref.sound = payload.sound;
  }

  if (payload.language !== undefined) {
    if (!['app', 'en', 'ta'].includes(payload.language)) {
      throw makeError(400, 'INVALID_LANGUAGE', 'language must be app, en, or ta.');
    }
    pref.language = payload.language;
  }

  if (payload.quietHours !== undefined) {
    const qh = payload.quietHours;
    if (!qh || typeof qh !== 'object' || Array.isArray(qh)) {
      throw makeError(400, 'INVALID_QUIET_HOURS', 'quietHours must be an object.');
    }
    const nextEnabled = qh.enabled !== undefined ? qh.enabled : pref.quietHours.enabled;
    if (typeof nextEnabled !== 'boolean') {
      throw makeError(400, 'INVALID_BOOLEAN', 'quietHours.enabled must be a boolean.');
    }
    const nextStart = qh.startTime !== undefined ? String(qh.startTime).trim() : pref.quietHours.startTime;
    const nextEnd = qh.endTime !== undefined ? String(qh.endTime).trim() : pref.quietHours.endTime;
    const nextTz = qh.timezone !== undefined ? String(qh.timezone).trim() : pref.quietHours.timezone;
    if (!isValidTimeHHmm(nextStart) || !isValidTimeHHmm(nextEnd)) {
      throw makeError(400, 'INVALID_TIME_FORMAT', 'Quiet hours times must be HH:mm (24h).');
    }
    if (nextEnabled && nextStart === nextEnd) {
      throw makeError(400, 'IDENTICAL_QUIET_HOURS', 'Quiet hours start and end times cannot be identical.');
    }
    if (!isValidTimezone(nextTz)) {
      throw makeError(400, 'INVALID_TIMEZONE', 'Invalid IANA timezone.');
    }
    pref.quietHours = { enabled: nextEnabled, startTime: nextStart, endTime: nextEnd, timezone: nextTz };
  }

  if (payload.farmScope !== undefined || payload.selectedFarmIds !== undefined) {
    const nextScope = payload.farmScope !== undefined ? payload.farmScope : pref.farmScope;
    if (!['all', 'selected'].includes(nextScope)) {
      throw makeError(400, 'INVALID_FARM_SCOPE', 'farmScope must be all or selected.');
    }
    let nextIds = pref.selectedFarmIds || [];
    if (payload.selectedFarmIds !== undefined) {
      if (!Array.isArray(payload.selectedFarmIds)) {
        throw makeError(400, 'INVALID_FARM_IDS', 'selectedFarmIds must be an array.');
      }
      const cleanIds = Array.from(new Set(payload.selectedFarmIds.map((v) => String(v || '').trim()).filter(Boolean)));
      if (cleanIds.length > 0) {
        const owned = await FarmPlot.find({
          userId,
          farmId: { $in: cleanIds },
          cultivationStatus: { $ne: 'archived' },
        })
          .select('farmId')
          .lean();
        if (owned.length !== cleanIds.length) {
          throw makeError(403, 'UNAUTHORIZED_FARM', 'One or more selected farms are inaccessible.');
        }
      }
      nextIds = cleanIds;
    }
    if (nextScope === 'selected' && nextIds.length === 0) {
      throw makeError(400, 'FARM_SELECTION_REQUIRED', 'At least one valid farm must be selected.');
    }
    pref.farmScope = nextScope;
    pref.selectedFarmIds = nextIds;
  }

  pref.version = (pref.version || 1) + 1;
  if (idempotencyKey) pref.lastIdempotencyKey = idempotencyKey;
  await pref.save();

  return { preferences: serializePreference(pref), idempotentHit: false };
}

async function resetNotificationPreferences({ userId }) {
  const pref = await ensureNotificationPreference(userId);
  pref.enabled = true;
  pref.pushEnabled = true;
  pref.inAppEnabled = true;
  pref.categories = { ...DEFAULT_CATEGORIES };
  pref.sound = 'default';
  pref.vibration = true;
  pref.quietHours = { enabled: false, startTime: '22:00', endTime: '06:00', timezone: 'Asia/Kolkata' };
  pref.language = 'app';
  pref.farmScope = 'all';
  pref.selectedFarmIds = [];
  pref.version = (pref.version || 1) + 1;
  await pref.save();
  return { preferences: serializePreference(pref) };
}

async function registerNotificationDevice({ userId, payload = {} }) {
  const installationId = String(payload.installationId || '').trim();
  const expoPushToken = String(payload.expoPushToken || '').trim();
  const platform = ['android', 'ios', 'web', 'unknown'].includes(payload.platform)
    ? payload.platform
    : 'unknown';

  if (!installationId) throw makeError(400, 'INSTALLATION_ID_REQUIRED', 'installationId is required.');
  if (!expoPushToken) throw makeError(400, 'PUSH_TOKEN_REQUIRED', 'expoPushToken is required.');

  // Revoke this push token from any other user (prevents cross-account token leakage)
  await NotificationDevice.updateMany(
    { expoPushToken, userId: { $ne: userId }, enabled: true },
    { $set: { enabled: false, revokedAt: new Date() } }
  );

  const device = await NotificationDevice.findOneAndUpdate(
    { userId, installationId },
    {
      $set: {
        expoPushToken,
        platform,
        enabled: true,
        revokedAt: null,
        lastRegisteredAt: new Date(),
      },
    },
    { upsert: true, new: true }
  ).lean();

  return {
    device: {
      installationId: device.installationId,
      platform: device.platform,
      enabled: device.enabled,
      lastRegisteredAt: device.lastRegisteredAt,
    },
  };
}

async function unregisterNotificationDevice({ userId, installationId }) {
  const cleanId = String(installationId || '').trim();
  if (!cleanId) throw makeError(400, 'INSTALLATION_ID_REQUIRED', 'installationId is required.');
  const updated = await NotificationDevice.findOneAndUpdate(
    { userId, installationId: cleanId },
    { $set: { enabled: false, revokedAt: new Date() } },
    { new: true }
  ).lean();
  return { revoked: Boolean(updated) };
}

async function resolveTargetLanguage(userId, pref) {
  if (pref.language === 'en' || pref.language === 'ta') return pref.language;
  const user = await User.findById(userId).select('preferred_language').lean();
  return user?.preferred_language === 'ta' ? 'ta' : 'en';
}

/**
 * Centralized notification event creation & delivery outbox scheduling.
 */
async function createAndDispatchNotification({
  userId,
  farmId = null,
  category,
  eventType = 'alert',
  sourceModule = null,
  sourceEntityId = null,
  sourceEventId = null,
  deduplicationKey = null,
  templateKey,
  messageParams = {},
  priority = 'normal',
  actionRoute = '/home',
  actionParams = null,
  scheduledAt = new Date(),
  expiresAt = null,
  now = new Date(),
}) {
  if (!NOTIFICATION_CATEGORIES.includes(category)) {
    throw makeError(400, 'INVALID_CATEGORY', `Unsupported notification category: ${category}`);
  }

  const pref = await ensureNotificationPreference(userId);
  if (!pref.enabled) {
    return { created: false, suppressedReason: 'master_disabled' };
  }
  if (pref.categories?.[category] === false) {
    return { created: false, suppressedReason: 'category_disabled' };
  }
  if (!pref.inAppEnabled && !pref.pushEnabled) {
    return { created: false, suppressedReason: 'all_channels_disabled' };
  }

  // Farm scope & ownership validation
  let farmName = messageParams.farmName || '';
  if (farmId) {
    const farm = await FarmPlot.findOne({
      userId,
      farmId,
      cultivationStatus: { $ne: 'archived' },
    })
      .select('farmId name')
      .lean();
    if (!farm) {
      return { created: false, suppressedReason: 'farm_inaccessible' };
    }
    if (!farmName) farmName = farm.name;
    if (pref.farmScope === 'selected' && !(pref.selectedFarmIds || []).includes(farmId)) {
      return { created: false, suppressedReason: 'farm_out_of_scope' };
    }
  }

  const safeRoute = ALLOWED_ACTION_ROUTES.has(actionRoute) ? actionRoute : '/home';
  const safePriority = ['low', 'normal', 'high', 'critical'].includes(priority) ? priority : 'normal';
  const lang = await resolveTargetLanguage(userId, pref);
  const rendered = renderLocalizedNotification(templateKey, { ...messageParams, farmName });
  const chosen = rendered[lang] || rendered.en;

  const dedupKey = deduplicationKey || (sourceEventId ? `${category}:${sourceEventId}` : null);
  let doc;
  try {
    doc = await Notification.create({
      notificationId: crypto.randomUUID(),
      user: userId,
      userId,
      farmId,
      category,
      eventType,
      sourceModule,
      sourceEntityId,
      sourceEventId,
      deduplicationKey: dedupKey,
      title: chosen.title,
      message: chosen.message,
      titleKey: templateKey,
      messageKey: templateKey,
      messageParams: { ...messageParams, farmName },
      localizedTitle: { en: rendered.en.title, ta: rendered.ta.title },
      localizedMessage: { en: rendered.en.message, ta: rendered.ta.message },
      type: 'System',
      priority: safePriority,
      actionRoute: safeRoute,
      actionParams,
      scheduledAt,
      expiresAt,
    });
  } catch (err) {
    if (err && err.code === 11000) {
      return { created: false, deduplicated: true };
    }
    throw err;
  }

  // Create In-App delivery tracking record
  await NotificationDelivery.create({
    notificationId: doc.notificationId,
    notificationRef: doc._id,
    userId,
    deviceId: 'in_app',
    channel: 'in_app',
    status: pref.inAppEnabled ? 'accepted' : 'suppressed',
    nextRetryAt: scheduledAt,
  }).catch(() => {});

  // Create Push delivery outbox records per enabled device
  if (pref.pushEnabled) {
    const devices = await NotificationDevice.find({ userId, enabled: true, revokedAt: null }).lean();
    const inQuiet = safePriority !== 'critical' && isWithinQuietHours(pref.quietHours, now);
    const nextAt = inQuiet ? computeQuietHoursResumeAt(pref.quietHours, now) : scheduledAt;

    for (const dev of devices) {
      await NotificationDelivery.create({
        notificationId: doc.notificationId,
        notificationRef: doc._id,
        userId,
        deviceId: dev.installationId,
        channel: 'push',
        status: inQuiet ? 'deferred' : 'pending',
        nextRetryAt: nextAt,
      }).catch(() => {});
    }
  }

  return { created: true, notification: serializeNotification(doc.toObject()) };
}

function serializeNotification(doc) {
  return {
    notificationId: doc.notificationId || String(doc._id),
    farmId: doc.farmId || null,
    category: doc.category || 'system_sync',
    eventType: doc.eventType || 'general',
    sourceModule: doc.sourceModule || null,
    sourceEntityId: doc.sourceEntityId || null,
    title: doc.title,
    message: doc.message,
    localizedTitle: doc.localizedTitle || null,
    localizedMessage: doc.localizedMessage || null,
    priority: doc.priority || 'normal',
    actionRoute: ALLOWED_ACTION_ROUTES.has(doc.actionRoute) ? doc.actionRoute : '/home',
    actionParams: doc.actionParams || null,
    read: Boolean(doc.readAt || doc.read),
    readAt: doc.readAt || null,
    createdAt: doc.createdAt,
  };
}

async function listUserNotifications({
  userId,
  category = null,
  farmId = null,
  unreadOnly = false,
  limit = 30,
  cursor = null,
}) {
  const activeFarms = await FarmPlot.find({ userId, cultivationStatus: { $ne: 'archived' } })
    .select('farmId')
    .lean();
  const allowedFarmIds = activeFarms.map((f) => f.farmId);

  const filter = {
    userId,
    archivedAt: null,
    $or: [{ farmId: null }, { farmId: { $in: allowedFarmIds } }],
  };
  if (category && NOTIFICATION_CATEGORIES.includes(category)) {
    filter.category = category;
  }
  if (farmId) {
    if (!allowedFarmIds.includes(farmId)) {
      return { notifications: [], nextCursor: null, hasMore: false };
    }
    filter.farmId = farmId;
  }
  if (unreadOnly) {
    filter.readAt = null;
    filter.read = { $ne: true };
  }
  if (cursor) {
    const cDate = new Date(cursor);
    if (!Number.isNaN(cDate.getTime())) {
      filter.createdAt = { $lt: cDate };
    }
  }

  const lim = Math.min(100, Math.max(1, Number(limit) || 30));
  const rows = await Notification.find(filter)
    .sort({ createdAt: -1 })
    .limit(lim + 1)
    .lean();

  const hasMore = rows.length > lim;
  const page = hasMore ? rows.slice(0, lim) : rows;
  const nextCursor = hasMore ? page[page.length - 1].createdAt.toISOString() : null;

  return {
    notifications: page.map(serializeNotification),
    nextCursor,
    hasMore,
  };
}

async function getUnreadCount({ userId }) {
  const activeFarms = await FarmPlot.find({ userId, cultivationStatus: { $ne: 'archived' } })
    .select('farmId')
    .lean();
  const allowedFarmIds = activeFarms.map((f) => f.farmId);

  const count = await Notification.countDocuments({
    userId,
    archivedAt: null,
    readAt: null,
    read: { $ne: true },
    $or: [{ farmId: null }, { farmId: { $in: allowedFarmIds } }],
  });
  return { unreadCount: count };
}

async function markNotificationRead({ userId, notificationId }) {
  const now = new Date();
  const updated = await Notification.findOneAndUpdate(
    { userId, notificationId, archivedAt: null },
    { $set: { read: true, readAt: now } },
    { new: true }
  ).lean();
  if (!updated) throw makeError(404, 'NOTIFICATION_NOT_FOUND', 'Notification not found.');
  return { notification: serializeNotification(updated) };
}

async function markAllNotificationsRead({ userId, farmId = null, category = null }) {
  const filter = { userId, archivedAt: null, readAt: null };
  if (farmId) filter.farmId = farmId;
  if (category && NOTIFICATION_CATEGORIES.includes(category)) filter.category = category;
  const res = await Notification.updateMany(filter, { $set: { read: true, readAt: new Date() } });
  return { modifiedCount: res.modifiedCount || 0 };
}

async function dismissNotification({ userId, notificationId }) {
  const updated = await Notification.findOneAndUpdate(
    { userId, notificationId },
    { $set: { archivedAt: new Date() } },
    { new: true }
  ).lean();
  if (!updated) throw makeError(404, 'NOTIFICATION_NOT_FOUND', 'Notification not found.');
  return { dismissed: true, notificationId };
}

module.exports = {
  ALLOWED_ACTION_ROUTES,
  isWithinQuietHours,
  computeQuietHoursResumeAt,
  getNotificationPreferences,
  updateNotificationPreferences,
  resetNotificationPreferences,
  registerNotificationDevice,
  unregisterNotificationDevice,
  createAndDispatchNotification,
  listUserNotifications,
  getUnreadCount,
  markNotificationRead,
  markAllNotificationsRead,
  dismissNotification,
};
