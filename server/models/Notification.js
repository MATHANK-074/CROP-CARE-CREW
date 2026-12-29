const mongoose = require('mongoose');
const crypto = require('crypto');

const NOTIFICATION_CATEGORIES = [
  'crop_disease',
  'weather',
  'tasks',
  'irrigation',
  'livestock',
  'feed_inventory',
  'dairy_finance',
  'market',
  'system_sync',
];

const notificationSchema = new mongoose.Schema(
  {
    notificationId: {
      type: String,
      default: () => crypto.randomUUID(),
      unique: true,
      sparse: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      index: true,
    },
    farmId: {
      type: String,
      default: null,
      trim: true,
    },
    category: {
      type: String,
      enum: [...NOTIFICATION_CATEGORIES, null],
      default: null,
    },
    eventType: {
      type: String,
      default: 'general',
      trim: true,
    },
    sourceModule: {
      type: String,
      default: null,
      trim: true,
    },
    sourceEntityId: {
      type: String,
      default: null,
      trim: true,
    },
    sourceEventId: {
      type: String,
      default: null,
      trim: true,
    },
    deduplicationKey: {
      type: String,
      default: null,
      trim: true,
    },
    title: {
      type: String,
      required: true,
    },
    message: {
      type: String,
      required: true,
    },
    titleKey: {
      type: String,
      default: null,
    },
    messageKey: {
      type: String,
      default: null,
    },
    messageParams: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    localizedTitle: {
      en: { type: String, default: null },
      ta: { type: String, default: null },
    },
    localizedMessage: {
      en: { type: String, default: null },
      ta: { type: String, default: null },
    },
    type: {
      type: String,
      enum: [
        'Heat Alert',
        'Breeding Alert',
        'Pregnancy Alert',
        'Follow-up Alert',
        'Calving Reminder',
        'System',
      ],
      default: 'System',
    },
    priority: {
      type: String,
      enum: [
        'low',
        'normal',
        'high',
        'critical',
        'High Priority',
        'Attention Required',
        'Reminder',
        'Information',
      ],
      default: 'normal',
    },
    actionRoute: {
      type: String,
      default: null,
    },
    actionParams: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    relatedLivestock: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Livestock',
    },
    read: {
      type: Boolean,
      default: false,
    },
    reviewed: {
      type: Boolean,
      default: false,
    },
    readAt: {
      type: Date,
      default: null,
    },
    archivedAt: {
      type: Date,
      default: null,
    },
    scheduledAt: {
      type: Date,
      default: Date.now,
    },
    expiresAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

notificationSchema.pre('validate', function syncUserField() {
  if (!this.userId && this.user) this.userId = this.user;
  if (!this.user && this.userId) this.user = this.userId;
});

notificationSchema.index({ userId: 1, createdAt: -1 });
notificationSchema.index({ userId: 1, farmId: 1, createdAt: -1 });
notificationSchema.index({ userId: 1, readAt: 1, archivedAt: 1 });
notificationSchema.index({ scheduledAt: 1, expiresAt: 1 });
notificationSchema.index(
  { userId: 1, deduplicationKey: 1 },
  {
    unique: true,
    partialFilterExpression: { deduplicationKey: { $type: 'string' } },
  }
);

module.exports = mongoose.model('Notification', notificationSchema);
module.exports.NOTIFICATION_CATEGORIES = NOTIFICATION_CATEGORIES;
