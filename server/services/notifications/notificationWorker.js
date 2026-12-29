const crypto = require('crypto');
const Notification = require('../../models/Notification');
const NotificationPreference = require('../../models/NotificationPreference');
const NotificationDevice = require('../../models/NotificationDevice');
const NotificationDelivery = require('../../models/NotificationDelivery');
const { isWithinQuietHours, computeQuietHoursResumeAt } = require('./notificationService');

const MAX_RETRY_ATTEMPTS = 5;
const LEASE_DURATION_MS = 60_000;

async function defaultSendExpoPush(messages) {
  const res = await fetch('https://exp.host/--/api/v2/push/send', {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(messages),
  });
  if (!res.ok) {
    const err = new Error(`Expo push HTTP ${res.status}`);
    err.transient = res.status >= 500 || res.status === 429;
    throw err;
  }
  const json = await res.json();
  return Array.isArray(json?.data) ? json.data : [];
}

/**
 * Atomically claim due push delivery jobs using MongoDB lease fields,
 * recheck live user preferences / quiet hours / expiration, and dispatch.
 */
async function processDuePushDeliveries({
  now = new Date(),
  batchSize = 25,
  workerId = `worker-${crypto.randomUUID().slice(0, 8)}`,
  sendPushFn = defaultSendExpoPush,
} = {}) {
  const stats = { claimed: 0, accepted: 0, deferred: 0, suppressed: 0, expired: 0, failed: 0 };

  for (let i = 0; i < batchSize; i++) {
    const leaseExpiresAt = new Date(now.getTime() + LEASE_DURATION_MS);
    const job = await NotificationDelivery.findOneAndUpdate(
      {
        channel: 'push',
        $or: [
          { status: { $in: ['pending', 'deferred'] }, nextRetryAt: { $lte: now } },
          { status: 'processing', leaseExpiresAt: { $lte: now } }, // Recover abandoned worker leases
        ],
      },
      {
        $set: {
          status: 'processing',
          leaseOwner: workerId,
          leaseExpiresAt,
        },
      },
      { sort: { nextRetryAt: 1 }, new: true }
    );

    if (!job) break;
    stats.claimed += 1;

    try {
      const [notif, pref, device] = await Promise.all([
        Notification.findOne({ notificationId: job.notificationId }).lean(),
        NotificationPreference.findOne({ userId: job.userId }).lean(),
        NotificationDevice.findOne({
          userId: job.userId,
          installationId: job.deviceId,
          enabled: true,
          revokedAt: null,
        }).lean(),
      ]);

      if (!notif || notif.archivedAt || (notif.expiresAt && new Date(notif.expiresAt) <= now)) {
        job.status = 'expired';
        job.leaseOwner = null;
        job.leaseExpiresAt = null;
        await job.save();
        stats.expired += 1;
        continue;
      }

      if (
        !pref ||
        !pref.enabled ||
        !pref.pushEnabled ||
        (notif.category && pref.categories?.[notif.category] === false)
      ) {
        job.status = 'suppressed';
        job.leaseOwner = null;
        job.leaseExpiresAt = null;
        await job.save();
        stats.suppressed += 1;
        continue;
      }

      if (notif.priority !== 'critical' && isWithinQuietHours(pref.quietHours, now)) {
        job.status = 'deferred';
        job.nextRetryAt = computeQuietHoursResumeAt(pref.quietHours, now);
        job.leaseOwner = null;
        job.leaseExpiresAt = null;
        await job.save();
        stats.deferred += 1;
        continue;
      }

      if (!device || !device.expoPushToken) {
        job.status = 'suppressed';
        job.lastErrorCode = 'NO_ACTIVE_DEVICE';
        job.leaseOwner = null;
        job.leaseExpiresAt = null;
        await job.save();
        stats.suppressed += 1;
        continue;
      }

      const ticketList = await sendPushFn([
        {
          to: device.expoPushToken,
          title: notif.title,
          body: notif.message,
          sound: pref.sound === 'silent' ? null : 'default',
          data: {
            notificationId: notif.notificationId,
            actionRoute: notif.actionRoute || '/home',
            actionParams: notif.actionParams || null,
          },
        },
      ]);

      const ticket = ticketList[0] || {};
      if (ticket.status === 'ok') {
        job.status = 'accepted';
        job.providerTicketId = ticket.id || null;
        job.providerReceiptStatus = 'accepted';
        job.leaseOwner = null;
        job.leaseExpiresAt = null;
        await job.save();
        await NotificationDevice.updateOne(
          { _id: device._id },
          { $set: { lastSuccessfulDeliveryAt: now } }
        );
        stats.accepted += 1;
      } else {
        const errCode = ticket.details?.error || ticket.message || 'PROVIDER_ERROR';
        if (errCode === 'DeviceNotRegistered') {
          await NotificationDevice.updateOne(
            { _id: device._id },
            { $set: { enabled: false, revokedAt: now } }
          );
          job.status = 'failed';
          job.lastErrorCode = errCode;
          job.leaseOwner = null;
          job.leaseExpiresAt = null;
          await job.save();
          stats.failed += 1;
        } else {
          const nextAttempts = (job.attemptCount || 0) + 1;
          job.attemptCount = nextAttempts;
          job.lastErrorCode = errCode;
          job.leaseOwner = null;
          job.leaseExpiresAt = null;
          if (nextAttempts >= MAX_RETRY_ATTEMPTS) {
            job.status = 'failed';
            stats.failed += 1;
          } else {
            job.status = 'pending';
            job.nextRetryAt = new Date(now.getTime() + Math.pow(2, nextAttempts) * 30_000);
          }
          await job.save();
        }
      }
    } catch (err) {
      const nextAttempts = (job.attemptCount || 0) + 1;
      job.attemptCount = nextAttempts;
      job.lastErrorCode = err.message || 'DELIVERY_EXCEPTION';
      job.leaseOwner = null;
      job.leaseExpiresAt = null;
      if (err.transient === false || nextAttempts >= MAX_RETRY_ATTEMPTS) {
        job.status = 'failed';
        stats.failed += 1;
      } else {
        job.status = 'pending';
        job.nextRetryAt = new Date(now.getTime() + Math.pow(2, nextAttempts) * 30_000);
      }
      await job.save();
    }
  }

  return stats;
}

module.exports = {
  processDuePushDeliveries,
  MAX_RETRY_ATTEMPTS,
};
