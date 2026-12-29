const mongoose = require('mongoose');
const crypto = require('crypto');

const feedStockMovementSchema = new mongoose.Schema({
  movementId: {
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
  inventoryItem: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'FeedStock',
    required: true,
    index: true,
  },
  ingredientId: {
    type: String,
    required: true,
    trim: true,
    index: true,
  },
  movementType: {
    type: String,
    enum: ['opening_stock', 'stock_addition', 'feed_usage', 'wastage', 'stock_correction'],
    required: true,
  },
  stockSource: {
    type: String,
    enum: ['purchased', 'own_farm', 'opening_stock', 'usage', 'wastage', 'correction'],
    required: true,
  },
  quantityAdded: {
    type: Number,
    required: true,
  },
  canonicalUnit: {
    type: String,
    enum: ['kg', 'liters'],
    required: true,
  },
  enteredQuantity: {
    type: Number,
    required: true,
  },
  enteredUnit: {
    type: String,
    required: true,
  },
  balanceBefore: {
    type: Number,
    required: true,
  },
  balanceAfter: {
    type: Number,
    required: true,
  },
  unitPrice: {
    type: Number,
    default: null,
  },
  totalPurchaseCost: {
    type: Number,
    default: null,
  },
  supplier: {
    type: String,
    trim: true,
    default: '',
  },
  priceBasisUnit: {
    type: String,
    trim: true,
    default: '',
  },
  paymentMethod: {
    type: String,
    enum: ['cash', 'upi', 'bank_transfer', 'credit', 'other', null],
    default: null,
  },
  paymentStatus: {
    type: String,
    enum: ['paid', 'pending', 'partial', null],
    default: null,
  },
  billNumber: {
    type: String,
    trim: true,
    default: '',
  },
  recordInFarmFinance: {
    type: Boolean,
    default: false,
  },
  financeStatus: {
    type: String,
    enum: ['not_applicable', 'not_recorded', 'cost_unavailable', 'pending_sync', 'recorded', 'needs_attention'],
    default: 'not_applicable',
    index: true,
  },
  linkedFinanceEntryId: {
    type: String,
    default: null,
    index: true,
  },
  financeError: {
    type: String,
    trim: true,
    default: '',
  },
  financeSyncedAt: {
    type: Date,
    default: null,
  },
  recordedDate: {
    type: String,
    required: true,
    trim: true,
  },
  recordedTime: {
    type: String,
    trim: true,
    default: '',
  },
  reason: {
    type: String,
    trim: true,
    default: '',
  },
  expectedVersion: {
    type: Number,
    default: null,
  },
  notes: {
    type: String,
    trim: true,
    default: '',
  },
  usageRecord: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'FeedUsageRecord',
    default: null,
    index: true,
  },
  recipientSummary: {
    type: String,
    trim: true,
    default: '',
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
}, { timestamps: true });

feedStockMovementSchema.index(
  { user: 1, farmId: 1, idempotencyKey: 1 },
  { unique: true }
);
feedStockMovementSchema.index({ user: 1, farmId: 1, recordedDate: -1, createdAt: -1 });

module.exports = mongoose.model('FeedStockMovement', feedStockMovementSchema);
