const mongoose = require('mongoose');
const crypto = require('crypto');

const correctionHistorySchema = new mongoose.Schema(
  {
    previousQuantityLiters: { type: Number, required: true },
    newQuantityLiters: { type: Number, required: true },
    reason: { type: String, required: true, trim: true, maxlength: 200 },
    correctedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const milkProductionRecordSchema = new mongoose.Schema(
  {
    recordId: {
      type: String,
      required: true,
      unique: true,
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
    cattleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Livestock',
      required: true,
      index: true,
    },
    cattleNameSnapshot: { type: String, required: true, trim: true },
    cattleTagId: { type: String, default: '', trim: true },
    cattleBreed: { type: String, default: '', trim: true },
    recordingDate: {
      type: String, // YYYY-MM-DD (Asia/Kolkata)
      required: true,
      trim: true,
      index: true,
    },
    milkingTimestamp: {
      type: Date,
      required: true,
      default: Date.now,
    },
    session: {
      type: String,
      enum: ['Morning', 'Evening', 'Other'],
      required: true,
    },
    additionalSessionId: {
      type: String,
      default: null,
      trim: true,
      maxlength: 60,
    },
    additionalSessionLabel: {
      type: String,
      default: '',
      trim: true,
      maxlength: 60,
    },
    quantityMl: {
      type: Number,
      required: true,
      min: 0,
    },
    quantityLiters: {
      type: Number,
      required: true,
      min: 0,
    },
    recordingUnit: {
      type: String,
      enum: ['L'],
      default: 'L',
    },
    fatPercentage: {
      type: Number,
      default: null,
      min: 0,
      max: 15,
    },
    snfPercentage: {
      type: Number,
      default: null,
      min: 0,
      max: 15,
    },
    qualityStatus: {
      type: String,
      enum: ['normal', 'colostrum', 'unsafe_withdrawal', 'spoiled'],
      default: 'normal',
    },
    zeroProductionReason: {
      type: String,
      default: '',
      trim: true,
      maxlength: 200,
    },
    notes: {
      type: String,
      default: '',
      trim: true,
      maxlength: 250,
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
    recordStatus: {
      type: String,
      enum: ['active', 'corrected'],
      default: 'active',
    },
    version: {
      type: Number,
      default: 1,
    },
    correctionHistory: {
      type: [correctionHistorySchema],
      default: [],
    },
  },
  { timestamps: true }
);

milkProductionRecordSchema.index(
  { user: 1, farmId: 1, cattleId: 1, recordingDate: 1, session: 1 },
  {
    unique: true,
    partialFilterExpression: { session: { $in: ['Morning', 'Evening'] } },
  }
);
milkProductionRecordSchema.index(
  { user: 1, farmId: 1, cattleId: 1, recordingDate: 1, additionalSessionId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      session: 'Other',
      additionalSessionId: { $type: 'string' },
    },
  }
);

milkProductionRecordSchema.index({ user: 1, farmId: 1, idempotencyKey: 1 }, { unique: true });
milkProductionRecordSchema.index({ user: 1, farmId: 1, recordingDate: -1 });

module.exports = mongoose.model('MilkProductionRecord', milkProductionRecordSchema);
