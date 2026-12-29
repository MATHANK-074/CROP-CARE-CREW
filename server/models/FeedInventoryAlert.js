const mongoose = require('mongoose');

const feedInventoryAlertSchema = new mongoose.Schema(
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
    category: {
      type: String,
      default: '',
      trim: true,
    },
    alertCategory: {
      type: String,
      enum: ['stock_condition', 'estimated_shortage'],
      default: 'stock_condition',
    },
    alertType: {
      type: String,
      enum: ['low_stock', 'out_of_stock', 'estimated_shortage'],
      required: true,
    },
    severity: {
      type: String,
      enum: ['warning', 'critical'],
      default: 'warning',
    },
    status: {
      type: String,
      enum: ['active', 'resolved'],
      default: 'active',
      index: true,
    },
    currentQuantity: {
      type: Number,
      required: true,
      min: 0,
    },
    canonicalUnit: {
      type: String,
      enum: ['kg', 'liters'],
      required: true,
    },
    configuredThreshold: {
      type: Number,
      default: null,
    },
    estimatedRemainingDays: {
      type: Number,
      default: null,
    },
    averageDailyConsumption: {
      type: Number,
      default: null,
    },
    messageEn: {
      type: String,
      required: true,
    },
    messageTa: {
      type: String,
      required: true,
    },
    read: {
      type: Boolean,
      default: false,
    },
    readAt: {
      type: Date,
      default: null,
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
    dedupKey: {
      type: String,
      required: true,
      trim: true,
    },
    stockVersion: {
      type: Number,
      default: 0,
    },
    lastEvaluatedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

// Only one active alert per (user, farmId, ingredientId, alertCategory) at a time.
feedInventoryAlertSchema.index(
  { user: 1, farmId: 1, ingredientId: 1, alertCategory: 1, status: 1 },
  {
    unique: true,
    partialFilterExpression: { status: 'active' },
  }
);

feedInventoryAlertSchema.index({ user: 1, farmId: 1, status: 1, updatedAt: -1 });

module.exports = mongoose.model('FeedInventoryAlert', feedInventoryAlertSchema);
