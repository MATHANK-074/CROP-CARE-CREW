const mongoose = require('mongoose');

const notificationDeviceSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    installationId: {
      type: String,
      required: true,
      trim: true,
    },
    expoPushToken: {
      type: String,
      required: true,
      trim: true,
    },
    platform: {
      type: String,
      enum: ['android', 'ios', 'web', 'unknown'],
      default: 'unknown',
    },
    enabled: {
      type: Boolean,
      default: true,
    },
    lastRegisteredAt: {
      type: Date,
      default: Date.now,
    },
    lastSuccessfulDeliveryAt: {
      type: Date,
      default: null,
    },
    revokedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

notificationDeviceSchema.index({ userId: 1, installationId: 1 }, { unique: true });
notificationDeviceSchema.index({ expoPushToken: 1 });

module.exports = mongoose.model('NotificationDevice', notificationDeviceSchema);
