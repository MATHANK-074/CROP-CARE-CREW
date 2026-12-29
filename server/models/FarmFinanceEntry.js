const mongoose = require('mongoose');
const crypto = require('crypto');

const farmFinanceEntrySchema = new mongoose.Schema(
  {
    entryId: { type: String, required: true, unique: true, default: () => crypto.randomUUID() },
    farmId: { type: String, required: true, index: true },
    plotId: { type: String, default: null },
    cycleId: { type: String, default: null },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    enterpriseType: {
      type: String,
      enum: ['crop', 'dairy', 'other'],
      default: 'crop',
      index: true,
    },
    type: { type: String, enum: ['income', 'expense', 'labour'], required: true },
    category: {
      type: String,
      enum: [
        'seeds',
        'fertilizer',
        'pesticide',
        'irrigation',
        'labour',
        'equipment',
        'harvest_sale',
        'feed_purchase',
        'milk_sale',
        'milk_sales',
        'cattle_sales',
        'manure_sales',
        'subsidies',
        'other_income',
        'feed_fodder',
        'veterinary',
        'medicines',
        'vaccination',
        'breeding_ai',
        'water_electricity',
        'cattle_purchase',
        'shed_maintenance',
        'transport',
        'other_expenses',
        'other',
      ],
      default: 'other',
    },
    customCategory: { type: String, default: '', trim: true, maxlength: 80 },
    workerId: { type: String, default: null, index: true },
    workerName: { type: String, default: '', trim: true, maxlength: 80 },
    wageRecordId: { type: String, default: null, index: true },
    amountInr: { type: Number, required: true, min: 0 },
    date: { type: Date, required: true, default: Date.now },
    workerCount: { type: Number, default: null, min: 0 },
    hoursWorked: { type: Number, default: null, min: 0 },
    description: { type: String, default: '', trim: true, maxlength: 250 },
    sourceModule: { type: String, default: null, trim: true },
    sourceMovementId: { type: String, default: null, trim: true },
    sourceIngredientId: { type: String, default: null, trim: true },
    sourceIngredientName: { type: String, default: '', trim: true, maxlength: 120 },
    sourceQuantity: { type: Number, default: null },
    sourceUnit: { type: String, default: '', trim: true, maxlength: 24 },
    supplier: { type: String, default: '', trim: true, maxlength: 120 },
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
    billNumber: { type: String, default: '', trim: true, maxlength: 80 },
    isLockedFromInventory: { type: Boolean, default: false },
    title: { type: String, default: '', trim: true, maxlength: 160 },
    totalAmountPaise: { type: Number, default: null, min: 0 },
    settledAmountPaise: { type: Number, default: null, min: 0 },
    outstandingAmountPaise: { type: Number, default: null, min: 0 },
    transactionDate: { type: String, default: null, trim: true, index: true },
    dairyPaymentStatus: {
      type: String,
      enum: ['received', 'partially_received', 'pending', 'paid', 'partially_paid', 'unpaid', null],
      default: null,
    },
    cattleIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Livestock' }],
    cattleNamesSnapshot: [{ type: String, trim: true }],
    sourceType: { type: String, default: null, trim: true },
    sourceEventId: { type: String, default: null, trim: true },
    requestHash: { type: String, default: null },
    version: { type: Number, default: 1 },
    recordStatus: {
      type: String,
      enum: ['active', 'corrected', 'voided'],
      default: 'active',
      index: true,
    },
    voidReason: { type: String, default: '', trim: true, maxlength: 200 },
    voidedAt: { type: Date, default: null },
    correctionHistory: [
      {
        previousTotalPaise: { type: Number, required: true },
        newTotalPaise: { type: Number, required: true },
        reason: { type: String, required: true, trim: true },
        correctedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        correctedAt: { type: Date, default: Date.now },
      },
    ],
    idempotencyKey: { type: String, default: null },
  },
  { timestamps: true }
);

farmFinanceEntrySchema.index({ userId: 1, farmId: 1, date: -1 });
farmFinanceEntrySchema.index(
  { userId: 1, farmId: 1, idempotencyKey: 1 },
  {
    unique: true,
    partialFilterExpression: { idempotencyKey: { $type: 'string' } },
  }
);
farmFinanceEntrySchema.index(
  { userId: 1, farmId: 1, sourceMovementId: 1 },
  {
    unique: true,
    partialFilterExpression: { sourceMovementId: { $type: 'string' } },
  }
);
farmFinanceEntrySchema.index(
  { userId: 1, farmId: 1, sourceEventId: 1 },
  {
    unique: true,
    partialFilterExpression: { sourceEventId: { $type: 'string' } },
  }
);
farmFinanceEntrySchema.index({ userId: 1, farmId: 1, enterpriseType: 1, transactionDate: -1 });

module.exports = mongoose.model('FarmFinanceEntry', farmFinanceEntrySchema);
