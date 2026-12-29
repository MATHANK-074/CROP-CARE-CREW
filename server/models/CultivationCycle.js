const mongoose = require('mongoose');
const crypto = require('crypto');
const { VALID_AREA_UNITS } = require('../utils/areaUnits');

const harvestRecordSchema = new mongoose.Schema(
  {
    harvestId: { type: String, required: true, default: () => crypto.randomUUID() },
    harvestDate: { type: Date, required: true, default: Date.now },
    yieldQty: { type: Number, required: true, min: 0 },
    yieldUnit: { type: String, enum: ['kg', 'quintal', 'ton', 'crates', 'bags'], default: 'kg' },
    quality: { type: String, enum: ['excellent', 'good', 'average', 'poor'], default: 'good' },
    soldQty: { type: Number, default: 0, min: 0 },
    sellingPricePerUnit: { type: Number, default: 0, min: 0 },
    marketValueInr: { type: Number, default: 0, min: 0 },
    buyerOrChannel: { type: String, default: '', trim: true, maxlength: 100 },
    notes: { type: String, default: '', trim: true, maxlength: 300 },
    idempotencyKey: { type: String, default: undefined, trim: true },
  },
  { _id: false }
);

const stageHistorySchema = new mongoose.Schema(
  {
    stage: { type: String, required: true, trim: true },
    confirmedByFarmer: { type: Boolean, default: true },
    updatedAt: { type: Date, default: Date.now },
    notes: { type: String, default: '', trim: true, maxlength: 200 },
  },
  { _id: false }
);

const cultivationCycleSchema = new mongoose.Schema(
  {
    cycleId: {
      type: String,
      required: true,
      unique: true,
      default: () => crypto.randomUUID(),
      index: true,
    },
    farmId: { type: String, required: true, index: true, trim: true },
    plotId: { type: String, default: null, index: true, trim: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    cropName: { type: String, required: true, trim: true, maxlength: 80 },
    variety: { type: String, default: '', trim: true, maxlength: 80 },
    plantingDate: { type: Date, required: true, default: Date.now },
    expectedHarvestDate: { type: Date, default: null },
    actualHarvestDate: { type: Date, default: null },
    area: { type: Number, default: null },
    areaUnit: { type: String, enum: VALID_AREA_UNITS, default: 'acres' },
    canonicalAreaAcres: { type: Number, default: null },
    cultivationPattern: {
      type: String,
      enum: ['sole', 'intercrop', 'mixed'],
      default: 'sole',
    },
    stage: {
      type: String,
      default: 'seedling',
      trim: true,
      maxlength: 60,
    },
    stageConfirmedByFarmer: { type: Boolean, default: false },
    stageHistory: { type: [stageHistorySchema], default: [] },
    status: {
      type: String,
      enum: ['active', 'harvesting', 'completed', 'failed', 'cancelled'],
      default: 'active',
      index: true,
    },
    landReleased: { type: Boolean, default: false },
    failureReason: { type: String, default: '', trim: true, maxlength: 300 },
    outcomeNotes: { type: String, default: '', trim: true, maxlength: 400 },
    harvestRecords: { type: [harvestRecordSchema], default: [] },
    totalYieldQty: { type: Number, default: 0 },
    totalRevenueInr: { type: Number, default: 0 },
    notes: { type: String, default: '', trim: true, maxlength: 500 },
    idempotencyKey: { type: String, default: undefined, trim: true },
  },
  { timestamps: true }
);

cultivationCycleSchema.index({ userId: 1, farmId: 1, status: 1 });
cultivationCycleSchema.index({ userId: 1, plotId: 1, plantingDate: -1 });
cultivationCycleSchema.index(
  { userId: 1, farmId: 1, idempotencyKey: 1 },
  {
    unique: true,
    partialFilterExpression: { idempotencyKey: { $type: 'string' } },
  }
);

module.exports = mongoose.model('CultivationCycle', cultivationCycleSchema);
