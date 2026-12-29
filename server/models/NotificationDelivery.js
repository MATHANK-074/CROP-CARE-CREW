const mongoose = require('mongoose');

const DELIVERY_STATUSES = [
  'pending',
  'deferred',
  'processing',
  'accepted',
  'failed',
  'suppressed',
  'expired',
];

const notificationDeliverySchema = new mongoose.Schema(
  {
    notificationId: {
      type: String,
      required: true,
      trim: true,
    },
    notificationRef: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Notification',
      required: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    deviceId: {
      type: String,
      default: 'in_app',
      trim: true,
    },
    channel: {
      type: String,
      enum: ['push', 'in_app'],
      required: true,
    },
    status: {
      type: String,
      enum: DELIVERY_STATUSES,
      default: 'pending',
    },
    attemptCount: {
      type: Number,
      default: 0,
    },
    nextRetryAt: {
      type: Date,
      default: Date.now,
    },
    providerTicketId: {
      type: String,
      default: null,
    },
    providerReceiptStatus: {
      type: String,
      default: null,
    },
    lastErrorCode: {
      type: String,
      default: null,
    },
    leaseOwner: {
      type: String,
      default: null,
    },
    leaseExpiresAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

notificationDeliverySchema.index(
  { notificationId: 1, channel: 1, deviceId: 1 },
  { unique: true }
);
notificationDeliverySchema.index({ status: 1, nextRetryAt: 1 });

module.exports = mongoose.model('NotificationDelivery', notificationDeliverySchema);
module.exports.DELIVERY_STATUSES = DELIVERY_STATUSES;
