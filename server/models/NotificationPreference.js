const mongoose = require('mongoose');
const { NOTIFICATION_CATEGORIES } = require('./Notification');

const DEFAULT_CATEGORIES = NOTIFICATION_CATEGORIES.reduce((acc, key) => {
  acc[key] = true;
  return acc;
}, {});

const notificationPreferenceSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    enabled: {
      type: Boolean,
      default: true,
    },
    pushEnabled: {
      type: Boolean,
      default: true,
    },
    inAppEnabled: {
      type: Boolean,
      default: true,
    },
    categories: {
      crop_disease: { type: Boolean, default: true },
      weather: { type: Boolean, default: true },
      tasks: { type: Boolean, default: true },
      irrigation: { type: Boolean, default: true },
      livestock: { type: Boolean, default: true },
      feed_inventory: { type: Boolean, default: true },
      dairy_finance: { type: Boolean, default: true },
      market: { type: Boolean, default: true },
      system_sync: { type: Boolean, default: true },
    },
    sound: {
      type: String,
      enum: ['default', 'silent'],
      default: 'default',
    },
    vibration: {
      type: Boolean,
      default: true,
    },
    quietHours: {
      enabled: { type: Boolean, default: false },
      startTime: { type: String, default: '22:00', trim: true },
      endTime: { type: String, default: '06:00', trim: true },
      timezone: { type: String, default: 'Asia/Kolkata', trim: true },
    },
    language: {
      type: String,
      enum: ['app', 'en', 'ta'],
      default: 'app',
    },
    farmScope: {
      type: String,
      enum: ['all', 'selected'],
      default: 'all',
    },
    selectedFarmIds: {
      type: [String],
      default: [],
    },
    version: {
      type: Number,
      default: 1,
    },
    lastIdempotencyKey: {
      type: String,
      default: null,
      trim: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('NotificationPreference', notificationPreferenceSchema);
module.exports.DEFAULT_CATEGORIES = DEFAULT_CATEGORIES;
