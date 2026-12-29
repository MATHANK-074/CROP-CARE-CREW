const FeedNotificationPreference = require('../../models/FeedNotificationPreference');
const Notification = require('../../models/Notification');
const { createAndDispatchNotification } = require('./notificationService');

async function dispatchFeedAlertNotification({ userId, farmId, alert }) {
  if (!alert) return { created: false, suppressedReason: 'missing_alert' };

  const feedPref = await FeedNotificationPreference.findOne({ user: userId, farmId }).lean();
  if (feedPref) {
    if (alert.alertType === 'low_stock' && feedPref.lowStockAlerts === false) {
      return { created: false, suppressedReason: 'feed_pref_low_stock_disabled' };
    }
    if (alert.alertType === 'out_of_stock' && feedPref.outOfStockAlerts === false) {
      return { created: false, suppressedReason: 'feed_pref_out_of_stock_disabled' };
    }
  }

  const isOut = alert.alertType === 'out_of_stock';
  return createAndDispatchNotification({
    userId,
    farmId,
    category: 'feed_inventory',
    eventType: alert.alertType || 'low_stock',
    sourceModule: 'feed_inventory',
    sourceEntityId: String(alert.alertId || alert._id),
    sourceEventId: `feed_alert:${alert.alertId || alert._id}:${alert.alertType}`,
    deduplicationKey: `feed_alert:${alert.dedupKey || alert.alertId}:${alert.alertType}`,
    templateKey: isOut ? 'feed_out_of_stock' : 'feed_low_stock',
    messageParams: {
      feedName: alert.feedName || alert.ingredientId,
      feedNameTa: alert.feedNameTa || alert.feedName || alert.ingredientId,
      quantity: alert.currentQuantity,
      unit: alert.canonicalUnit || 'kg',
    },
    priority: isOut ? 'high' : 'normal',
    actionRoute: '/livestock/feed-inventory',
    actionParams: { farmId, ingredientId: alert.ingredientId },
  });
}

async function dispatchDairyPaymentReminder({ userId, farmId, entry, dueDate }) {
  if (!entry || entry.recordStatus === 'voided' || !(entry.outstandingAmountPaise > 0)) {
    return { created: false, suppressedReason: 'settled_or_voided' };
  }
  return createAndDispatchNotification({
    userId,
    farmId,
    category: 'dairy_finance',
    eventType: 'payment_reminder',
    sourceModule: 'dairy_finance',
    sourceEntityId: entry.entryId,
    sourceEventId: `dairy_pay_rem:${entry.entryId}:${dueDate || entry.transactionDate}`,
    deduplicationKey: `dairy_pay_rem:${entry.entryId}:${dueDate || entry.transactionDate}`,
    templateKey: 'dairy_payment_due',
    messageParams: {
      title: entry.title || 'Dairy payment reminder',
      direction: entry.type === 'income' ? 'inflow' : 'outflow',
    },
    priority: 'normal',
    actionRoute: '/livestock/finances',
    actionParams: { farmId, transactionId: entry.entryId },
  });
}

async function invalidateDairyPaymentReminders({ userId, entryId }) {
  if (!userId || !entryId) return { modifiedCount: 0 };
  const res = await Notification.updateMany(
    { userId, category: 'dairy_finance', sourceEntityId: entryId, archivedAt: null },
    { $set: { archivedAt: new Date() } }
  );
  return { modifiedCount: res.modifiedCount || 0 };
}

async function dispatchTaskReminderNotification({ userId, farmId, task, isOverdue = false }) {
  if (!task || ['done', 'completed', 'deleted', 'cancelled'].includes(String(task.status || '').toLowerCase())) {
    return { created: false, suppressedReason: 'task_inactive' };
  }
  const dueDate = task.dueDate ? new Date(task.dueDate).toISOString().slice(0, 10) : 'today';
  const isIrrigation = String(task.category || '').toLowerCase().includes('irrigat');
  return createAndDispatchNotification({
    userId,
    farmId,
    category: isIrrigation ? 'irrigation' : 'tasks',
    eventType: isOverdue ? 'task_overdue' : 'task_reminder',
    sourceModule: isIrrigation ? 'irrigation' : 'tasks',
    sourceEntityId: String(task.taskId || task._id),
    sourceEventId: `task_rem:${task.taskId || task._id}:${dueDate}`,
    deduplicationKey: `task_rem:${task.taskId || task._id}:${dueDate}`,
    templateKey: isIrrigation ? 'irrigation_reminder' : 'task_reminder',
    messageParams: {
      taskTitle: task.title || 'Farm Task',
      taskTitleTa: task.titleTa || task.title || 'பண்ணை பணி',
      dueDate,
    },
    priority: isOverdue ? 'high' : 'normal',
    actionRoute: isIrrigation ? '/my-farm/water' : '/tasks',
    actionParams: { farmId, taskId: String(task.taskId || task._id) },
  });
}

async function dispatchLivestockReminderNotification({
  userId,
  farmId,
  cattleId,
  cattleName,
  reminderTitle,
  reminderTitleTa,
  dueDate,
  sourceEventId,
  priority = 'normal',
}) {
  if (!cattleId || !sourceEventId) return { created: false, suppressedReason: 'missing_cattle_ref' };
  return createAndDispatchNotification({
    userId,
    farmId,
    category: 'livestock',
    eventType: 'livestock_reminder',
    sourceModule: 'livestock',
    sourceEntityId: String(cattleId),
    sourceEventId,
    deduplicationKey: `livestock:${sourceEventId}`,
    templateKey: 'livestock_reminder',
    messageParams: { cattleName, reminderTitle, reminderTitleTa, dueDate },
    priority,
    actionRoute: '/livestock/health',
    actionParams: { farmId, cattleId: String(cattleId) },
  });
}

async function dispatchWeatherAlert({ userId, farmId, condition, conditionTa, summary, summaryTa, periodKey, priority = 'high' }) {
  return createAndDispatchNotification({
    userId,
    farmId,
    category: 'weather',
    eventType: 'weather_alert',
    sourceModule: 'weather',
    sourceEventId: `weather:${farmId}:${condition}:${periodKey}`,
    deduplicationKey: `weather:${farmId}:${condition}:${periodKey}`,
    templateKey: 'weather_alert',
    messageParams: { condition, conditionTa, summary, summaryTa },
    priority,
    actionRoute: '/home',
    actionParams: { farmId },
  });
}

async function dispatchCropDiseaseAlert({ userId, farmId, cropName, cropNameTa, diseaseName, diseaseNameTa, detectionId }) {
  return createAndDispatchNotification({
    userId,
    farmId,
    category: 'crop_disease',
    eventType: 'disease_detected',
    sourceModule: 'disease',
    sourceEntityId: String(detectionId),
    sourceEventId: `disease:${detectionId}`,
    deduplicationKey: `disease:${detectionId}`,
    templateKey: 'crop_disease_alert',
    messageParams: { cropName, cropNameTa, diseaseName, diseaseNameTa },
    priority: 'high',
    actionRoute: '/my-farm/crops',
    actionParams: { farmId, detectionId: String(detectionId) },
  });
}

async function dispatchMarketPriceAlert({ userId, farmId, commodity, commodityTa, modalPrice, market, dateKey }) {
  return createAndDispatchNotification({
    userId,
    farmId,
    category: 'market',
    eventType: 'market_price_update',
    sourceModule: 'market',
    sourceEventId: `market:${commodity}:${market}:${dateKey}`,
    deduplicationKey: `market:${commodity}:${market}:${dateKey}`,
    templateKey: 'market_price_alert',
    messageParams: { commodity, commodityTa, modalPrice, market },
    priority: 'low',
    actionRoute: '/market',
    actionParams: { farmId, commodity },
  });
}

async function dispatchSyncAttentionAlert({ userId, farmId = null, pendingCount, errorKey }) {
  return createAndDispatchNotification({
    userId,
    farmId,
    category: 'system_sync',
    eventType: 'sync_attention',
    sourceModule: 'sync',
    sourceEventId: `sync:${errorKey}`,
    deduplicationKey: `sync:${errorKey}`,
    templateKey: 'sync_attention',
    messageParams: { pendingCount },
    priority: 'normal',
    actionRoute: '/profile/notifications',
  });
}

module.exports = {
  dispatchFeedAlertNotification,
  dispatchDairyPaymentReminder,
  invalidateDairyPaymentReminders,
  dispatchTaskReminderNotification,
  dispatchLivestockReminderNotification,
  dispatchWeatherAlert,
  dispatchCropDiseaseAlert,
  dispatchMarketPriceAlert,
  dispatchSyncAttentionAlert,
};
