const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const http = require('node:http');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');

const User = require('../models/User');
const FarmPlot = require('../models/FarmPlot');
const FeedNotificationPreference = require('../models/FeedNotificationPreference');
const Notification = require('../models/Notification');
const NotificationPreference = require('../models/NotificationPreference');
const NotificationDevice = require('../models/NotificationDevice');
const NotificationDelivery = require('../models/NotificationDelivery');
const profilePreferencesRoutes = require('../routes/profilePreferences');
const notificationsRoutes = require('../routes/notifications');
const {
  createAndDispatchNotification,
  isWithinQuietHours,
} = require('../services/notifications/notificationService');
const { processDuePushDeliveries } = require('../services/notifications/notificationWorker');
const {
  dispatchFeedAlertNotification,
  dispatchDairyPaymentReminder,
  invalidateDairyPaymentReminders,
  dispatchTaskReminderNotification,
  dispatchLivestockReminderNotification,
  dispatchWeatherAlert,
  dispatchCropDiseaseAlert,
  dispatchMarketPriceAlert,
  dispatchSyncAttentionAlert,
} = require('../services/notifications/notificationIntegrations');

const TEST_URI = 'mongodb://127.0.0.1:27017/krishiguard_notifications_test';
const JWT_SECRET = process.env.JWT_SECRET || 'test_secret_key_for_notif';

let server;
let baseUrl;
let user1Id;
let user2Id;
let token1;
let token2;
const farmAId = 'farm_notif_a';
const farmBId = 'farm_notif_b';
const farmU2Id = 'farm_notif_u2';

async function api(method, path, body, token = token1) {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { raw: text };
  }
  return { status: res.status, json };
}

test.before(async () => {
  process.env.JWT_SECRET = JWT_SECRET;
  await mongoose.connect(TEST_URI);
  await Promise.all([
    Notification.syncIndexes(),
    NotificationPreference.syncIndexes(),
    NotificationDevice.syncIndexes(),
    NotificationDelivery.syncIndexes(),
    FeedNotificationPreference.syncIndexes(),
  ]);
  await Promise.all([
    NotificationDelivery.deleteMany({}),
    NotificationDevice.deleteMany({}),
    NotificationPreference.deleteMany({}),
    Notification.deleteMany({}),
    FeedNotificationPreference.deleteMany({}),
    FarmPlot.deleteMany({ farmId: { $in: [farmAId, farmBId, farmU2Id] } }),
    User.deleteMany({ email: { $in: ['notif_1@example.com', 'notif_2@example.com'] } }),
  ]);

  const [u1, u2] = await User.create([
    { name: 'Notif Farmer 1', phone: '9999991001', email: 'notif_1@example.com', password: 'pw1', preferred_language: 'en' },
    { name: 'Notif Farmer 2', phone: '9999991002', email: 'notif_2@example.com', password: 'pw2', preferred_language: 'ta' },
  ]);
  user1Id = u1._id;
  user2Id = u2._id;
  token1 = jwt.sign({ id: user1Id.toString() }, JWT_SECRET);
  token2 = jwt.sign({ id: user2Id.toString() }, JWT_SECRET);

  await FarmPlot.create([
    { farmId: farmAId, userId: user1Id, name: 'Farm A', area: 3, areaUnit: 'acres', cultivationStatus: 'active' },
    { farmId: farmBId, userId: user1Id, name: 'Farm B', area: 2, areaUnit: 'acres', cultivationStatus: 'active' },
    { farmId: farmU2Id, userId: user2Id, name: 'User2 Farm', area: 4, areaUnit: 'acres', cultivationStatus: 'active' },
  ]);

  const app = express();
  app.use(express.json());
  app.use('/api/profile', profilePreferencesRoutes);
  app.use('/api/notifications', notificationsRoutes);

  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  await mongoose.disconnect();
});

test('1. Preferences API, validation, security & optimistic concurrency', async () => {
  const unauth = await api('GET', '/api/profile/notification-preferences', undefined, null);
  assert.equal(unauth.status, 401);

  const def = await api('GET', '/api/profile/notification-preferences');
  assert.equal(def.status, 200);
  assert.equal(def.json.preferences.enabled, true);
  assert.equal(def.json.preferences.quietHours.timezone, 'Asia/Kolkata');

  // Invalid category rejected
  const badCat = await api('PATCH', '/api/profile/notification-preferences', {
    categories: { bogus_cat: false },
  });
  assert.equal(badCat.status, 400);

  // Identical quiet hours rejected
  const badQh = await api('PATCH', '/api/profile/notification-preferences', {
    quietHours: { enabled: true, startTime: '22:00', endTime: '22:00', timezone: 'Asia/Kolkata' },
  });
  assert.equal(badQh.status, 400);

  // Unauthorized farm in selectedFarmIds rejected
  const badFarm = await api('PATCH', '/api/profile/notification-preferences', {
    farmScope: 'selected',
    selectedFarmIds: [farmU2Id],
  });
  assert.equal(badFarm.status, 403);

  // Selected scope with empty farms rejected
  const emptyFarm = await api('PATCH', '/api/profile/notification-preferences', {
    farmScope: 'selected',
    selectedFarmIds: [],
  });
  assert.equal(emptyFarm.status, 400);

  // Stale version rejected
  const stale = await api('PATCH', '/api/profile/notification-preferences', {
    version: 99,
    sound: 'silent',
  });
  assert.equal(stale.status, 409);
  assert.equal(stale.json.code, 'NOTIFICATION_PREFS_VERSION_CONFLICT');
});

test('2. Section 39 functional scenario: Tamil, Quiet Hours, Farm Scope, Dedup & Master Toggle', async () => {
  // Register device for user1
  const devRes = await api('POST', '/api/notifications/devices/register', {
    installationId: 'inst-u1-1',
    expoPushToken: 'ExponentPushToken[u1-token-1]',
    platform: 'android',
  });
  assert.equal(devRes.status, 200);

  // Configure preferences per Section 39
  const cur = await api('GET', '/api/profile/notification-preferences');
  const upd = await api('PATCH', '/api/profile/notification-preferences', {
    enabled: true,
    pushEnabled: true,
    inAppEnabled: true,
    categories: { feed_inventory: true, weather: false, dairy_finance: true },
    farmScope: 'selected',
    selectedFarmIds: [farmAId],
    quietHours: { enabled: true, startTime: '22:00', endTime: '06:00', timezone: 'Asia/Kolkata' },
    language: 'ta',
    version: cur.json.preferences.version,
  });
  assert.equal(upd.status, 200);

  // 23:15 IST (17:45 UTC) is inside 22:00–06:00 quiet hours
  const quietNow = new Date('2026-12-25T17:45:00.000Z');
  assert.equal(isWithinQuietHours(upd.json.preferences.quietHours, quietNow), true);

  // 1. Farm A low feed stock -> eligible, Tamil, push deferred
  const n1 = await createAndDispatchNotification({
    userId: user1Id,
    farmId: farmAId,
    category: 'feed_inventory',
    sourceEventId: 'scen-feed-a-1',
    templateKey: 'feed_low_stock',
    messageParams: { feedName: 'Groundnut Cake', feedNameTa: 'நிலக்கடலை புண்ணாக்கு', quantity: 5, unit: 'kg' },
    priority: 'normal',
    actionRoute: '/livestock/feed-inventory',
    now: quietNow,
  });
  assert.equal(n1.created, true);
  assert.ok(n1.notification.title.includes('தீவன இருப்பு குறைவாக உள்ளது'), n1.notification.title);

  // 2. Farm A weather warning -> suppressed (weather disabled)
  const n2 = await createAndDispatchNotification({
    userId: user1Id,
    farmId: farmAId,
    category: 'weather',
    sourceEventId: 'scen-weather-a-1',
    templateKey: 'weather_alert',
    messageParams: { condition: 'Heavy Rain' },
    now: quietNow,
  });
  assert.equal(n2.created, false);
  assert.equal(n2.suppressedReason, 'category_disabled');

  // 3. Farm B low feed stock -> suppressed (Farm B out of scope)
  const n3 = await createAndDispatchNotification({
    userId: user1Id,
    farmId: farmBId,
    category: 'feed_inventory',
    sourceEventId: 'scen-feed-b-1',
    templateKey: 'feed_low_stock',
    messageParams: { feedName: 'Rice Bran', quantity: 4, unit: 'kg' },
    now: quietNow,
  });
  assert.equal(n3.created, false);
  assert.equal(n3.suppressedReason, 'farm_out_of_scope');

  // 4. Farm A dairy payment reminder -> eligible, Tamil
  const n4 = await createAndDispatchNotification({
    userId: user1Id,
    farmId: farmAId,
    category: 'dairy_finance',
    sourceEventId: 'scen-dairy-a-1',
    templateKey: 'dairy_payment_due',
    messageParams: { direction: 'inflow' },
    actionRoute: '/livestock/finances',
    now: quietNow,
  });
  assert.equal(n4.created, true);
  assert.ok(n4.notification.title.includes('பால் பண்ணை'));

  // 5. Replay Farm A low feed stock -> deduplicated
  const n5 = await createAndDispatchNotification({
    userId: user1Id,
    farmId: farmAId,
    category: 'feed_inventory',
    sourceEventId: 'scen-feed-a-1',
    templateKey: 'feed_low_stock',
    messageParams: { feedName: 'Groundnut Cake', quantity: 5, unit: 'kg' },
    now: quietNow,
  });
  assert.equal(n5.created, false);
  assert.equal(n5.deduplicated, true);

  // Verify push deliveries are deferred during quiet hours
  const deferredCount = await NotificationDelivery.countDocuments({ userId: user1Id, channel: 'push', status: 'deferred' });
  assert.equal(deferredCount, 2);

  // Simulate post-quiet-hours (07:00 IST = 01:30 UTC next morning) -> worker dispatches deferred push
  const morningNow = new Date('2026-12-26T01:30:00.000Z');
  const sentTokens = [];
  const workerRes = await processDuePushDeliveries({
    now: morningNow,
    sendPushFn: async (msgs) => {
      msgs.forEach((m) => sentTokens.push(m.to));
      return msgs.map((_, idx) => ({ status: 'ok', id: `ticket-${idx}` }));
    },
  });
  assert.equal(workerRes.accepted, 2);
  assert.equal(sentTokens.length, 2);

  // Disable master notifications -> future optional notifications suppressed, categories & history preserved
  const disRes = await api('PATCH', '/api/profile/notification-preferences', { enabled: false });
  assert.equal(disRes.status, 200);
  assert.equal(disRes.json.preferences.categories.weather, false);
  assert.equal(disRes.json.preferences.categories.feed_inventory, true);

  const nWhileOff = await createAndDispatchNotification({
    userId: user1Id,
    farmId: farmAId,
    category: 'feed_inventory',
    sourceEventId: 'scen-while-off',
    templateKey: 'feed_low_stock',
    messageParams: { feedName: 'Silage', quantity: 2, unit: 'kg' },
  });
  assert.equal(nWhileOff.created, false);
  assert.equal(nWhileOff.suppressedReason, 'master_disabled');

  const hist = await api('GET', '/api/notifications');
  assert.equal(hist.status, 200);
  assert.equal(hist.json.notifications.length, 2);

  // Re-enable master notifications -> previous categories preserved
  const reEn = await api('PATCH', '/api/profile/notification-preferences', { enabled: true });
  assert.equal(reEn.json.preferences.categories.weather, false);
  assert.equal(reEn.json.preferences.categories.feed_inventory, true);
});

test('3. Device lifecycle, token rotation, cross-account revocation, worker concurrency & retries', async () => {
  // User 2 registers the same physical token -> revokes User 1's device with that token
  const regU2 = await api(
    'POST',
    '/api/notifications/devices/register',
    { installationId: 'inst-u2-1', expoPushToken: 'ExponentPushToken[u1-token-1]', platform: 'android' },
    token2
  );
  assert.equal(regU2.status, 200);

  const u1Dev = await NotificationDevice.findOne({ userId: user1Id, installationId: 'inst-u1-1' }).lean();
  assert.equal(u1Dev.enabled, false);
  assert.ok(u1Dev.revokedAt);

  // Re-register fresh token for User 1, disable quiet hours on User 1
  await api('POST', '/api/notifications/devices/register', {
    installationId: 'inst-u1-1',
    expoPushToken: 'ExponentPushToken[u1-token-2]',
    platform: 'android',
  });
  await api('PATCH', '/api/profile/notification-preferences', {
    quietHours: { enabled: false, startTime: '22:00', endTime: '06:00', timezone: 'Asia/Kolkata' },
    farmScope: 'all',
  });

  // Create notification & test concurrent workers claiming same delivery
  const n = await createAndDispatchNotification({
    userId: user1Id,
    farmId: farmAId,
    category: 'tasks',
    sourceEventId: 'conc-task-1',
    templateKey: 'task_reminder',
    messageParams: { taskTitle: 'Weeding', dueDate: '2026-12-25' },
  });
  assert.equal(n.created, true);

  let sendCount = 0;
  const mockSend = async (msgs) => {
    sendCount += msgs.length;
    return msgs.map(() => ({ status: 'ok', id: 't-conc' }));
  };

  const [w1, w2] = await Promise.all([
    processDuePushDeliveries({ workerId: 'w1', sendPushFn: mockSend }),
    processDuePushDeliveries({ workerId: 'w2', sendPushFn: mockSend }),
  ]);
  assert.equal(w1.accepted + w2.accepted, 1);
  assert.equal(sendCount, 1);

  // Logout revocation
  const unreg = await api('DELETE', '/api/notifications/devices/inst-u1-1');
  assert.equal(unreg.status, 200);
  assert.equal(unreg.json.revoked, true);
});

test('4. Notification Center APIs, cross-user isolation & source module integrations', async () => {
  // User 2 cannot read or mark User 1's notifications
  const u1List = await api('GET', '/api/notifications');
  const targetId = u1List.json.notifications[0].notificationId;

  const crossRead = await api('PATCH', `/api/notifications/${targetId}/read`, undefined, token2);
  assert.equal(crossRead.status, 404);

  const markRead = await api('PATCH', `/api/notifications/${targetId}/read`);
  assert.equal(markRead.status, 200);
  assert.equal(markRead.json.notification.read, true);

  const unreadBefore = await api('GET', '/api/notifications/unread-count');
  assert.ok(unreadBefore.json.unreadCount >= 1);

  await api('PATCH', '/api/notifications/read-all', {});
  const unreadAfter = await api('GET', '/api/notifications/unread-count');
  assert.equal(unreadAfter.json.unreadCount, 0);

  // Source module integrations (all 9 categories)
  await api('PATCH', '/api/profile/notification-preferences', {
    categories: {
      crop_disease: true,
      weather: true,
      tasks: true,
      irrigation: true,
      livestock: true,
      feed_inventory: true,
      dairy_finance: true,
      market: true,
      system_sync: true,
    },
  });

  const [fi, df, tkDone, tkActive, lv, wt, cd, mk, sy] = await Promise.all([
    dispatchFeedAlertNotification({
      userId: user1Id,
      farmId: farmAId,
      alert: { alertId: 'fa-1', alertType: 'low_stock', ingredientId: 'rice_bran', feedName: 'Rice Bran', currentQuantity: 3, canonicalUnit: 'kg', dedupKey: 'dk-1' },
    }),
    dispatchDairyPaymentReminder({
      userId: user1Id,
      farmId: farmAId,
      entry: { entryId: 'df-ent-1', type: 'income', title: 'Aavin Milk', outstandingAmountPaise: 30000, transactionDate: '2026-12-25', recordStatus: 'active' },
      dueDate: '2026-12-25',
    }),
    dispatchTaskReminderNotification({ userId: user1Id, farmId: farmAId, task: { taskId: 't-done', status: 'done', title: 'Done Task' } }),
    dispatchTaskReminderNotification({ userId: user1Id, farmId: farmAId, task: { taskId: 't-irr', status: 'pending', category: 'irrigation', title: 'Drip Cycle', dueDate: '2026-12-25' } }),
    dispatchLivestockReminderNotification({ userId: user1Id, farmId: farmAId, cattleId: 'cow-1', cattleName: 'Lakshmi', reminderTitle: 'FMD Vaccine', dueDate: '2026-12-26', sourceEventId: 'vax-1' }),
    dispatchWeatherAlert({ userId: user1Id, farmId: farmAId, condition: 'Heatwave', summary: '40C forecast', periodKey: '2026-12-25' }),
    dispatchCropDiseaseAlert({ userId: user1Id, farmId: farmAId, cropName: 'Tomato', diseaseName: 'Early Blight', detectionId: 'det-1' }),
    dispatchMarketPriceAlert({ userId: user1Id, farmId: farmAId, commodity: 'Onion', modalPrice: 46.5, market: 'Erode', dateKey: '2026-12-25' }),
    dispatchSyncAttentionAlert({ userId: user1Id, pendingCount: 2, errorKey: 'sync-err-1' }),
  ]);

  assert.equal(fi.created, true);
  assert.equal(df.created, true);
  assert.equal(tkDone.created, false);
  assert.equal(tkActive.created, true);
  assert.equal(tkActive.notification.category, 'irrigation');
  assert.equal(lv.created, true);
  assert.equal(wt.created, true);
  assert.equal(cd.created, true);
  assert.equal(mk.created, true);
  assert.equal(sy.created, true);

  // Settled dairy reminder invalidation
  const inv = await invalidateDairyPaymentReminders({ userId: user1Id, entryId: 'df-ent-1' });
  assert.equal(inv.modifiedCount, 1);

  // Untrusted actionRoute falls back to safe route '/home'
  const unsafe = await createAndDispatchNotification({
    userId: user1Id,
    farmId: farmAId,
    category: 'system_sync',
    sourceEventId: 'unsafe-route-1',
    templateKey: 'sync_attention',
    messageParams: { pendingCount: 1 },
    actionRoute: 'https://evil.example.com/phish',
  });
  assert.equal(unsafe.created, true);
  assert.equal(unsafe.notification.actionRoute, '/home');
});
