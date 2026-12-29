const mongoose = require('mongoose');

const feedReplenishmentReminderSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    farmId: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    ingredientId: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    feedName: {
      type: String,
      required: true,
      trim: true,
    },
    feedNameTa: {
      type: String,
      default: '',
      trim: true,
    },
    reminderDate: {
      type: String, // YYYY-MM-DD (Asia/Kolkata)
      required: true,
      trim: true,
    },
    reminderTime: {
      type: String, // HH:mm
      required: true,
      trim: true,
    },
    repeatFrequency: {
      type: String,
      enum: ['none', 'daily', 'weekly', 'monthly'],
      default: 'none',
    },
    notes: {
      type: String,
      default: '',
      trim: true,
    },
    enabled: {
      type: Boolean,
      default: true,
    },
    status: {
      type: String,
      enum: ['scheduled', 'completed', 'cancelled'],
      default: 'scheduled',
      index: true,
    },
    idempotencyKey: {
      type: String,
      default: null,
      trim: true,
    },
  },
  { timestamps: true }
);

feedReplenishmentReminderSchema.index(
  { user: 1, farmId: 1, idempotencyKey: 1 },
  {
    unique: true,
    partialFilterExpression: { idempotencyKey: { $type: 'string' } },
  }
);

module.exports = mongoose.model('FeedReplenishmentReminder', feedReplenishmentReminderSchema);
