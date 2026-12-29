const FeedStock = require('../../models/FeedStock');
const FeedUsageRecord = require('../../models/FeedUsageRecord');
const FeedInventoryAlert = require('../../models/FeedInventoryAlert');
const FeedNotificationPreference = require('../../models/FeedNotificationPreference');
const FeedReplenishmentReminder = require('../../models/FeedReplenishmentReminder');
const { dispatchFeedAlertNotification } = require('../notifications/notificationIntegrations');
const { loadFeedCatalogue } = require('./feedCatalogueService');

function getFeedById(ingredientId) {
  const catalogue = loadFeedCatalogue();
  return catalogue.feeds.find((f) => f.id === ingredientId) || null;
}

const OBSERVATION_DAYS = 14;
const MIN_DISTINCT_FEEDING_DAYS = 2;

function roundQty(val) {
  return Math.round(Number(val) * 1000) / 1000;
}

function getTodayIsoKolkata() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function shiftIsoDate(iso, deltaDays) {
  const d = new Date(`${iso}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return d.toISOString().slice(0, 10);
}

function isValidIsoDate(str) {
  return typeof str === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(str);
}

function makeError(statusCode, code, message) {
  const err = new Error(message);
  err.statusCode = statusCode;
  err.code = code;
  return err;
}

function calculateStockStatus(quantity, lowStockThreshold) {
  if (quantity === null || quantity === undefined) return 'not_recorded';
  const q = Number(quantity);
  if (q <= 0) return 'out_of_stock';
  if (
    lowStockThreshold !== null &&
    lowStockThreshold !== undefined &&
    Number(lowStockThreshold) >= 0 &&
    q <= Number(lowStockThreshold)
  ) {
    return 'low_stock';
  }
  return 'in_stock';
}

function defaultPrefs(userId, farmId) {
  return {
    user: userId,
    farmId,
    lowStockAlerts: true,
    outOfStockAlerts: true,
    estimatedShortageAlerts: true,
    replenishmentReminders: true,
    pushNotificationsEnabled: false,
    shortageThresholdDays: 3,
    expoPushToken: null,
  };
}

async function getNotificationSettings({ userId, farmId }) {
  const doc = await FeedNotificationPreference.findOne({ user: userId, farmId }).lean();
  if (!doc) return defaultPrefs(userId, farmId);
  return doc;
}

async function updateNotificationSettings({ userId, farmId, payload = {} }) {
  const update = {};
  const boolFields = [
    'lowStockAlerts',
    'outOfStockAlerts',
    'estimatedShortageAlerts',
    'replenishmentReminders',
    'pushNotificationsEnabled',
  ];
  for (const field of boolFields) {
    if (typeof payload[field] === 'boolean') {
      update[field] = payload[field];
    }
  }
  if (payload.shortageThresholdDays !== undefined) {
    const days = Number(payload.shortageThresholdDays);
    if (!Number.isFinite(days) || days < 1 || days > 30) {
      throw makeError(400, 'INVALID_SHORTAGE_DAYS', 'shortageThresholdDays must be between 1 and 30.');
    }
    update.shortageThresholdDays = Math.round(days);
  }
  if (payload.expoPushToken !== undefined) {
    update.expoPushToken = payload.expoPushToken ? String(payload.expoPushToken).trim() : null;
  }

  const doc = await FeedNotificationPreference.findOneAndUpdate(
    { user: userId, farmId },
    { $set: update, $setOnInsert: { user: userId, farmId } },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  ).lean();

  return doc;
}

/**
 * Compute estimated remaining coverage for a single ingredient using confirmed
 * FeedUsageRecord entries over the last 14 calendar days (Asia/Kolkata).
 * Never combines kg and liters.
 */
async function computeIngredientCoverage({ userId, farmId, ingredientId, currentQuantity, canonicalUnit }) {
  const today = getTodayIsoKolkata();
  const fromDate = shiftIsoDate(today, -(OBSERVATION_DAYS - 1));

  const usageDocs = await FeedUsageRecord.find({
    user: userId,
    farmId,
    processingStatus: 'completed',
    feedingDate: { $gte: fromDate, $lte: today },
    'ingredients.ingredientId': ingredientId,
  })
    .select('feedingDate ingredients')
    .lean();

  const distinctDates = new Set();
  let totalConsumed = 0;

  for (const doc of usageDocs) {
    const matching = (doc.ingredients || []).filter(
      (i) => i.ingredientId === ingredientId && i.canonicalUnit === canonicalUnit
    );
    if (matching.length > 0) {
      distinctDates.add(doc.feedingDate);
      for (const item of matching) {
        totalConsumed += Number(item.normalizedQuantity ?? item.canonicalQuantity) || 0;
      }
    }
  }

  const totalRounded = roundQty(totalConsumed);
  if (distinctDates.size < MIN_DISTINCT_FEEDING_DAYS || totalRounded <= 0) {
    return {
      ingredientId,
      canonicalUnit,
      observationDays: OBSERVATION_DAYS,
      minDistinctDaysRequired: MIN_DISTINCT_FEEDING_DAYS,
      observedFeedingDays: distinctDates.size,
      totalConsumed: totalRounded,
      averageDailyConsumption: null,
      estimatedRemainingDays: null,
      coverageAvailable: false,
      messageEn: 'Not enough feeding records to estimate remaining days.',
      messageTa: 'மீதமுள்ள நாட்களை மதிப்பிட போதுமான தீவனப் பதிவுகள் இல்லை.',
    };
  }

  const avgDaily = roundQty(totalRounded / OBSERVATION_DAYS);
  const estDays = avgDaily > 0 ? roundQty(Math.max(0, Number(currentQuantity || 0)) / avgDaily) : null;

  return {
    ingredientId,
    canonicalUnit,
    observationDays: OBSERVATION_DAYS,
    minDistinctDaysRequired: MIN_DISTINCT_FEEDING_DAYS,
    observedFeedingDays: distinctDates.size,
    totalConsumed: totalRounded,
    averageDailyConsumption: avgDaily,
    estimatedRemainingDays: estDays,
    coverageAvailable: estDays !== null,
    messageEn:
      estDays !== null
        ? `Estimated ${estDays} days remaining based on ${avgDaily} ${canonicalUnit}/day (${OBSERVATION_DAYS}-day average).`
        : 'Not enough feeding records to estimate remaining days.',
    messageTa:
      estDays !== null
        ? `${OBSERVATION_DAYS}-நாள் சராசரி (${avgDaily} ${canonicalUnit}/நாள்) அடிப்படையில் சுமார் ${estDays} நாட்கள் வரை இருப்பு இருக்கும்.`
        : 'மீதமுள்ள நாட்களை மதிப்பிட போதுமான தீவனப் பதிவுகள் இல்லை.',
  };
}

function buildAlertMessages({ feedName, feedNameTa, alertType, quantity, unit, threshold, estDays }) {
  const taName = feedNameTa || feedName;
  if (alertType === 'out_of_stock') {
    return {
      messageEn: `${feedName} is out of stock (0 ${unit}). Add stock soon.`,
      messageTa: `${taName} இருப்பு தீர்ந்துவிட்டது (0 ${unit}). விரைவில் இருப்பு சேர்க்கவும்.`,
    };
  }
  if (alertType === 'low_stock') {
    const thStr = threshold !== null && threshold !== undefined ? ` (threshold ${threshold} ${unit})` : '';
    const thStrTa = threshold !== null && threshold !== undefined ? ` (வரம்பு ${threshold} ${unit})` : '';
    return {
      messageEn: `${feedName} is running low: ${quantity} ${unit} remaining${thStr}.`,
      messageTa: `${taName} இருப்பு குறைவாக உள்ளது: ${quantity} ${unit} மட்டுமே உள்ளது${thStrTa}.`,
    };
  }
  return {
    messageEn: `${feedName} may run out in ~${estDays} days (${quantity} ${unit} remaining).`,
    messageTa: `${taName} சுமார் ${estDays} நாட்களில் தீர வாய்ப்புள்ளது (${quantity} ${unit} உள்ளது).`,
  };
}

async function upsertActiveAlert({
  userId,
  farmId,
  ingredientId,
  feedName,
  feedNameTa,
  category,
  alertCategory,
  alertType,
  severity,
  currentQuantity,
  canonicalUnit,
  configuredThreshold,
  estimatedRemainingDays,
  averageDailyConsumption,
  stockVersion,
}) {
  const messages = buildAlertMessages({
    feedName,
    feedNameTa,
    alertType,
    quantity: currentQuantity,
    unit: canonicalUnit,
    threshold: configuredThreshold,
    estDays: estimatedRemainingDays,
  });
  const dedupKey = `${userId}:${farmId}:${ingredientId}:${alertCategory}`;

  const existing = await FeedInventoryAlert.findOne({
    user: userId,
    farmId,
    ingredientId,
    alertCategory,
    status: 'active',
  });

  if (existing) {
    if (Number(existing.stockVersion || 0) > Number(stockVersion || 0)) {
      return existing;
    }
    const escalated = existing.alertType === 'low_stock' && alertType === 'out_of_stock';
    existing.alertType = alertType;
    existing.severity = severity;
    existing.currentQuantity = currentQuantity;
    existing.canonicalUnit = canonicalUnit;
    existing.configuredThreshold = configuredThreshold;
    existing.estimatedRemainingDays = estimatedRemainingDays;
    existing.averageDailyConsumption = averageDailyConsumption;
    existing.messageEn = messages.messageEn;
    existing.messageTa = messages.messageTa;
    existing.stockVersion = stockVersion;
    existing.lastEvaluatedAt = new Date();
    if (escalated) {
      existing.read = false;
      existing.readAt = null;
    }
    await existing.save();
    if (escalated) {
      dispatchFeedAlertNotification({ userId, farmId, alert: existing }).catch(() => { });
    }

    return existing;
  }

  try {
    const created = await FeedInventoryAlert.create({
      user: userId,
      farmId,
      ingredientId,
      feedName,
      feedNameTa,
      category,
      alertCategory,
      alertType,
      severity,
      status: 'active',
      currentQuantity,
      canonicalUnit,
      configuredThreshold,
      estimatedRemainingDays,
      averageDailyConsumption,
      messageEn: messages.messageEn,
      messageTa: messages.messageTa,
      read: false,
      readAt: null,
      dedupKey,
      stockVersion,
      lastEvaluatedAt: new Date(),
    });
    dispatchFeedAlertNotification({ userId, farmId, alert: created }).catch(() => { });
    return created;
  } catch (err) {
    if (err && err.code === 11000) {
      const winner = await FeedInventoryAlert.findOne({
        user: userId,
        farmId,
        ingredientId,
        alertCategory,
        status: 'active',
      });
      if (winner && Number(winner.stockVersion || 0) <= Number(stockVersion || 0)) {
        winner.alertType = alertType;
        winner.severity = severity;
        winner.currentQuantity = currentQuantity;
        winner.configuredThreshold = configuredThreshold;
        winner.estimatedRemainingDays = estimatedRemainingDays;
        winner.averageDailyConsumption = averageDailyConsumption;
        winner.messageEn = messages.messageEn;
        winner.messageTa = messages.messageTa;
        winner.stockVersion = stockVersion;
        winner.lastEvaluatedAt = new Date();
        await winner.save();
      }
      return winner;
    }
    throw err;
  }
}

async function resolveCategoryAlerts({ userId, farmId, ingredientId, alertCategory, stockVersion = null }) {
  const query = {
    user: userId,
    farmId,
    ingredientId,
    alertCategory,
    status: 'active',
  };
  const active = await FeedInventoryAlert.find(query);
  const now = new Date();
  for (const doc of active) {
    if (stockVersion !== null && Number(doc.stockVersion || 0) > Number(stockVersion)) {
      continue;
    }
    doc.status = 'resolved';
    doc.resolvedAt = now;
    doc.lastEvaluatedAt = now;
    if (stockVersion !== null) doc.stockVersion = stockVersion;
    await doc.save();
  }
}

/**
 * Evaluate confirmed FeedStock document and create/update/resolve alerts safely.
 * Never trusts client-provided quantities; reads confirmed FeedStock if not provided.
 */
async function evaluateIngredientAlert({ userId, farmId, ingredientId, stockDoc = null }) {
  const stock =
    stockDoc ||
    (await FeedStock.findOne({ user: userId, farmId, ingredientId }).lean());

  if (!stock) {
    await resolveCategoryAlerts({ userId, farmId, ingredientId, alertCategory: 'stock_condition' });
    await resolveCategoryAlerts({ userId, farmId, ingredientId, alertCategory: 'estimated_shortage' });
    return null;
  }

  const feedDef = getFeedById(ingredientId);
  const feedName = feedDef?.name?.en || feedDef?.nameEn || stock.feedName || ingredientId;
  const feedNameTa = feedDef?.name?.ta || feedDef?.nameTa || '';
  const category = feedDef?.category || stock.feedType || '';
  const canonicalUnit = stock.unit === 'liters' ? 'liters' : 'kg';
  const qty = roundQty(stock.quantity);
  const threshold =
    stock.lowStockThreshold !== null && stock.lowStockThreshold !== undefined
      ? roundQty(stock.lowStockThreshold)
      : null;
  const stockVersion = Number(stock.version || 1);
  const status = calculateStockStatus(qty, threshold);

  const prefs = await getNotificationSettings({ userId, farmId });
  const coverage = await computeIngredientCoverage({
    userId,
    farmId,
    ingredientId,
    currentQuantity: qty,
    canonicalUnit,
  });

  let resultingAlert = null;

  if (status === 'out_of_stock') {
    if (prefs.outOfStockAlerts) {
      resultingAlert = await upsertActiveAlert({
        userId,
        farmId,
        ingredientId,
        feedName,
        feedNameTa,
        category,
        alertCategory: 'stock_condition',
        alertType: 'out_of_stock',
        severity: 'critical',
        currentQuantity: qty,
        canonicalUnit,
        configuredThreshold: threshold,
        estimatedRemainingDays: coverage.estimatedRemainingDays,
        averageDailyConsumption: coverage.averageDailyConsumption,
        stockVersion,
      });
    }
    await resolveCategoryAlerts({
      userId,
      farmId,
      ingredientId,
      alertCategory: 'estimated_shortage',
      stockVersion,
    });
  } else if (status === 'low_stock') {
    if (prefs.lowStockAlerts) {
      resultingAlert = await upsertActiveAlert({
        userId,
        farmId,
        ingredientId,
        feedName,
        feedNameTa,
        category,
        alertCategory: 'stock_condition',
        alertType: 'low_stock',
        severity: 'warning',
        currentQuantity: qty,
        canonicalUnit,
        configuredThreshold: threshold,
        estimatedRemainingDays: coverage.estimatedRemainingDays,
        averageDailyConsumption: coverage.averageDailyConsumption,
        stockVersion,
      });
    }
    await resolveCategoryAlerts({
      userId,
      farmId,
      ingredientId,
      alertCategory: 'estimated_shortage',
      stockVersion,
    });
  } else {
    // in_stock
    await resolveCategoryAlerts({
      userId,
      farmId,
      ingredientId,
      alertCategory: 'stock_condition',
      stockVersion,
    });

    if (
      prefs.estimatedShortageAlerts &&
      coverage.coverageAvailable &&
      coverage.estimatedRemainingDays !== null &&
      coverage.estimatedRemainingDays <= Number(prefs.shortageThresholdDays || 3)
    ) {
      resultingAlert = await upsertActiveAlert({
        userId,
        farmId,
        ingredientId,
        feedName,
        feedNameTa,
        category,
        alertCategory: 'estimated_shortage',
        alertType: 'estimated_shortage',
        severity: 'warning',
        currentQuantity: qty,
        canonicalUnit,
        configuredThreshold: threshold,
        estimatedRemainingDays: coverage.estimatedRemainingDays,
        averageDailyConsumption: coverage.averageDailyConsumption,
        stockVersion,
      });
    } else {
      await resolveCategoryAlerts({
        userId,
        farmId,
        ingredientId,
        alertCategory: 'estimated_shortage',
        stockVersion,
      });
    }
  }

  return resultingAlert;
}

async function reconcileActiveFeedAlerts({ userId = null, farmId = null } = {}) {
  const stockFilter = {
    farmId: { $type: 'string' },
    ingredientId: { $type: 'string' },
  };
  if (userId) stockFilter.user = userId;
  if (farmId) stockFilter.farmId = farmId;

  const stocks = await FeedStock.find(stockFilter).lean();
  const seenKeys = new Set();
  for (const s of stocks) {
    seenKeys.add(`${s.user}:${s.farmId}:${s.ingredientId}`);
    await evaluateIngredientAlert({
      userId: s.user,
      farmId: s.farmId,
      ingredientId: s.ingredientId,
      stockDoc: s,
    });
  }

  // Resolve any orphaned active alerts whose FeedStock no longer exists
  const orphanFilter = { status: 'active' };
  if (userId) orphanFilter.user = userId;
  if (farmId) orphanFilter.farmId = farmId;
  const activeAlerts = await FeedInventoryAlert.find(orphanFilter);
  const now = new Date();
  for (const alert of activeAlerts) {
    const key = `${alert.user}:${alert.farmId}:${alert.ingredientId}`;
    if (!seenKeys.has(key)) {
      alert.status = 'resolved';
      alert.resolvedAt = now;
      alert.lastEvaluatedAt = now;
      await alert.save();
    }
  }

  return { reconciledCount: stocks.length, reconciledAt: now.toISOString() };
}

async function getFarmStockCoverage({ userId, farmId }) {
  const stocks = await FeedStock.find({
    user: userId,
    farmId,
    ingredientId: { $type: 'string' },
  }).lean();

  const items = [];
  for (const s of stocks) {
    const canonicalUnit = s.unit === 'liters' ? 'liters' : 'kg';
    const cov = await computeIngredientCoverage({
      userId,
      farmId,
      ingredientId: s.ingredientId,
      currentQuantity: s.quantity,
      canonicalUnit,
    });
    items.push(cov);
  }

  return {
    farmId,
    observationDays: OBSERVATION_DAYS,
    minDistinctDaysRequired: MIN_DISTINCT_FEEDING_DAYS,
    items,
  };
}

async function listFeedAlerts({
  userId,
  farmId,
  filter = 'all',
  readFilter = 'all',
  page = 1,
  limit = 25,
}) {
  const query = { user: userId, farmId };
  if (filter === 'out_of_stock') {
    query.status = 'active';
    query.alertType = 'out_of_stock';
  } else if (filter === 'low_stock') {
    query.status = 'active';
    query.alertType = 'low_stock';
  } else if (filter === 'estimated_shortage') {
    query.status = 'active';
    query.alertType = 'estimated_shortage';
  } else if (filter === 'resolved') {
    query.status = 'resolved';
  } else if (filter === 'active') {
    query.status = 'active';
  }

  if (readFilter === 'unread') query.read = false;
  if (readFilter === 'read') query.read = true;

  const p = Math.max(1, Number(page) || 1);
  const l = Math.min(100, Math.max(1, Number(limit) || 25));

  const [alerts, total] = await Promise.all([
    FeedInventoryAlert.find(query)
      .sort({ status: 1, updatedAt: -1 })
      .skip((p - 1) * l)
      .limit(l)
      .lean(),
    FeedInventoryAlert.countDocuments(query),
  ]);

  return {
    alerts,
    pagination: {
      page: p,
      limit: l,
      total,
      hasMore: p * l < total,
    },
  };
}

async function getFeedAlertSummary({ userId, farmId }) {
  const [outOfStockCount, lowStockCount, estimatedShortageCount, unreadCount, activeRemindersCount] =
    await Promise.all([
      FeedInventoryAlert.countDocuments({
        user: userId,
        farmId,
        status: 'active',
        alertType: 'out_of_stock',
      }),
      FeedInventoryAlert.countDocuments({
        user: userId,
        farmId,
        status: 'active',
        alertType: 'low_stock',
      }),
      FeedInventoryAlert.countDocuments({
        user: userId,
        farmId,
        status: 'active',
        alertType: 'estimated_shortage',
      }),
      FeedInventoryAlert.countDocuments({
        user: userId,
        farmId,
        status: 'active',
        read: false,
      }),
      FeedReplenishmentReminder.countDocuments({
        user: userId,
        farmId,
        status: 'scheduled',
        enabled: true,
      }),
    ]);

  return {
    farmId,
    outOfStockCount,
    lowStockCount,
    estimatedShortageCount,
    unreadCount,
    activeRemindersCount,
    totalActiveAlerts: outOfStockCount + lowStockCount + estimatedShortageCount,
    generatedAt: new Date().toISOString(),
  };
}

async function markFeedAlertRead({ userId, farmId, alertId }) {
  const doc = await FeedInventoryAlert.findOne({ _id: alertId, user: userId, farmId });
  if (!doc) throw makeError(404, 'ALERT_NOT_FOUND', 'Feed alert not found.');
  if (!doc.read) {
    doc.read = true;
    doc.readAt = new Date();
    await doc.save();
  }
  return doc.toObject();
}

async function markAllFeedAlertsRead({ userId, farmId }) {
  const now = new Date();
  const result = await FeedInventoryAlert.updateMany(
    { user: userId, farmId, read: false },
    { $set: { read: true, readAt: now } }
  );
  return { modifiedCount: result.modifiedCount || 0, readAt: now.toISOString() };
}

async function listReplenishmentReminders({ userId, farmId }) {
  const reminders = await FeedReplenishmentReminder.find({
    user: userId,
    farmId,
    status: { $ne: 'cancelled' },
  })
    .sort({ reminderDate: 1, reminderTime: 1 })
    .lean();
  return { reminders };
}

async function createReplenishmentReminder({ userId, farmId, payload = {} }) {
  const ingredientId = String(payload.ingredientId || '').trim();
  const feedDef = getFeedById(ingredientId);
  if (!feedDef) {
    throw makeError(400, 'INVALID_INGREDIENT', 'Valid ingredientId is required.');
  }

  const reminderDate = String(payload.reminderDate || '').trim();
  if (!isValidIsoDate(reminderDate)) {
    throw makeError(400, 'INVALID_REMINDER_DATE', 'reminderDate must be YYYY-MM-DD.');
  }

  const reminderTime = String(payload.reminderTime || '08:00').trim();
  if (!/^\d{2}:\d{2}$/.test(reminderTime)) {
    throw makeError(400, 'INVALID_REMINDER_TIME', 'reminderTime must be HH:mm.');
  }

  const repeatFrequency = ['none', 'daily', 'weekly', 'monthly'].includes(payload.repeatFrequency)
    ? payload.repeatFrequency
    : 'none';
  const notes = String(payload.notes || '').trim().slice(0, 300);
  const enabled = payload.enabled !== false;
  const idempotencyKey = payload.idempotencyKey ? String(payload.idempotencyKey).trim() : null;

  if (idempotencyKey) {
    const existing = await FeedReplenishmentReminder.findOne({
      user: userId,
      farmId,
      idempotencyKey,
    }).lean();
    if (existing) return { reminder: existing, idempotentHit: true };
  }

  const reminder = await FeedReplenishmentReminder.create({
    user: userId,
    farmId,
    ingredientId,
    feedName: feedDef?.name?.en || feedDef?.nameEn || ingredientId,
    feedNameTa: feedDef?.name?.ta || feedDef?.nameTa || '',
    reminderDate,
    reminderTime,
    repeatFrequency,
    notes,
    enabled,
    status: 'scheduled',
    idempotencyKey,
  });

  return { reminder: reminder.toObject(), idempotentHit: false };
}

async function updateReplenishmentReminder({ userId, farmId, reminderId, payload = {} }) {
  const doc = await FeedReplenishmentReminder.findOne({ _id: reminderId, user: userId, farmId });
  if (!doc) throw makeError(404, 'REMINDER_NOT_FOUND', 'Replenishment reminder not found.');

  if (payload.reminderDate !== undefined) {
    const d = String(payload.reminderDate).trim();
    if (!isValidIsoDate(d)) throw makeError(400, 'INVALID_REMINDER_DATE', 'Invalid reminderDate.');
    doc.reminderDate = d;
  }
  if (payload.reminderTime !== undefined) {
    const t = String(payload.reminderTime).trim();
    if (!/^\d{2}:\d{2}$/.test(t)) throw makeError(400, 'INVALID_REMINDER_TIME', 'Invalid reminderTime.');
    doc.reminderTime = t;
  }
  if (payload.repeatFrequency !== undefined) {
    if (['none', 'daily', 'weekly', 'monthly'].includes(payload.repeatFrequency)) {
      doc.repeatFrequency = payload.repeatFrequency;
    }
  }
  if (payload.notes !== undefined) {
    doc.notes = String(payload.notes).trim().slice(0, 300);
  }
  if (typeof payload.enabled === 'boolean') {
    doc.enabled = payload.enabled;
  }
  if (payload.status !== undefined && ['scheduled', 'completed', 'cancelled'].includes(payload.status)) {
    doc.status = payload.status;
  }

  await doc.save();
  return { reminder: doc.toObject() };
}

async function deleteReplenishmentReminder({ userId, farmId, reminderId }) {
  const doc = await FeedReplenishmentReminder.findOne({ _id: reminderId, user: userId, farmId });
  if (!doc) throw makeError(404, 'REMINDER_NOT_FOUND', 'Replenishment reminder not found.');
  doc.status = 'cancelled';
  doc.enabled = false;
  await doc.save();
  return { reminder: doc.toObject() };
}

module.exports = {
  OBSERVATION_DAYS,
  MIN_DISTINCT_FEEDING_DAYS,
  getNotificationSettings,
  updateNotificationSettings,
  computeIngredientCoverage,
  getFarmStockCoverage,
  evaluateIngredientAlert,
  reconcileActiveFeedAlerts,
  listFeedAlerts,
  getFeedAlertSummary,
  markFeedAlertRead,
  markAllFeedAlertsRead,
  listReplenishmentReminders,
  createReplenishmentReminder,
  updateReplenishmentReminder,
  deleteReplenishmentReminder,
};
