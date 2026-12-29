const mongoose = require('mongoose');

const feedNotificationPreferenceSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    farmId: {
      type: String,
      required: true,
      trim: true,
    },
    lowStockAlerts: {
      type: Boolean,
      default: true,
    },
    outOfStockAlerts: {
      type: Boolean,
      default: true,
    },
    estimatedShortageAlerts: {
      type: Boolean,
      default: true,
    },
    replenishmentReminders: {
      type: Boolean,
      default: true,
    },
    pushNotificationsEnabled: {
      type: Boolean,
      default: false,
    },
    shortageThresholdDays: {
      type: Number,
      default: 3,
      min: 1,
      max: 30,
    },
    expoPushToken: {
      type: String,
      default: null,
      trim: true,
    },
  },
  { timestamps: true }
);

feedNotificationPreferenceSchema.index({ user: 1, farmId: 1 }, { unique: true });

module.exports = mongoose.model('FeedNotificationPreference', feedNotificationPreferenceSchema);
