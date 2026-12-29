const mongoose = require('mongoose');
const crypto = require('crypto');

const feedUsageIngredientSchema = new mongoose.Schema({
  ingredientId: { type: String, required: true, trim: true },
  feedName: { type: String, required: true, trim: true },
  feedNameTa: { type: String, default: '', trim: true },
  category: { type: String, default: 'commercial_feed', trim: true },
  enteredQuantity: { type: Number, required: true },
  enteredUnit: { type: String, required: true, trim: true },
  normalizedQuantity: { type: Number, required: true },
  canonicalUnit: { type: String, enum: ['kg', 'liters'], required: true },
  balanceBefore: { type: Number, required: true },
  balanceAfter: { type: Number, required: true },
  movementId: { type: String, required: true },
  notes: { type: String, default: '', trim: true },
}, { _id: false });

const feedUsageRecordSchema = new mongoose.Schema({
  usageId: {
    type: String,
    default: () => crypto.randomUUID(),
    index: true,
  },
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
  recipientType: {
    type: String,
    enum: ['individual', 'multiple', 'group'],
    required: true,
    default: 'individual',
  },
  cattleIds: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Livestock',
  }],
  cattleNamesSnapshot: [{
    type: String,
    trim: true,
  }],
  groupId: {
    type: String,
    trim: true,
    default: null,
  },
  groupName: {
    type: String,
    trim: true,
    default: null,
  },
  ingredients: {
    type: [feedUsageIngredientSchema],
    default: [],
  },
  feedingDate: {
    type: String,
    required: true,
    trim: true,
  },
  feedingTime: {
    type: String,
    required: true,
    trim: true,
  },
  feedingTimestamp: {
    type: Date,
    required: true,
  },
  feedingSession: {
    type: String,
    enum: ['Morning', 'Afternoon', 'Evening', 'Other'],
    required: true,
    default: 'Morning',
  },
  notes: {
    type: String,
    trim: true,
    default: '',
    maxlength: 300,
  },
  idempotencyKey: {
    type: String,
    required: true,
    trim: true,
  },
  requestHash: {
    type: String,
    required: true,
  },
  processingStatus: {
    type: String,
    enum: ['pending', 'deducting', 'completed', 'compensating', 'failed'],
    default: 'pending',
    index: true,
  },
  appliedDeductions: [{
    ingredientId: String,
    inventoryItemId: mongoose.Schema.Types.ObjectId,
    canonicalQty: Number,
    movementIdempotencyKey: String,
  }],
}, { timestamps: true });

feedUsageRecordSchema.index(
  { user: 1, farmId: 1, idempotencyKey: 1 },
  { unique: true }
);
feedUsageRecordSchema.index({ user: 1, farmId: 1, feedingDate: -1, createdAt: -1 });

module.exports = mongoose.model('FeedUsageRecord', feedUsageRecordSchema);
