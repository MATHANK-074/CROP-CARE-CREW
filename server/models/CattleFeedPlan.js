const mongoose = require('mongoose');

const feedPlanEntrySchema = new mongoose.Schema(
  {
    entryId: { type: String, required: true, trim: true },
    feedId: { type: String, required: true, trim: true },
    feedName: {
      en: { type: String, required: true, trim: true },
      ta: { type: String, required: true, trim: true },
    },
    category: { type: String, required: true, trim: true },
    quantity: { type: Number, required: true },
    unit: { type: String, enum: ['kg', 'g', 'L', 'ml'], required: true },
    session: {
      type: String,
      enum: ['morning', 'afternoon', 'evening', 'custom'],
      required: true,
    },
    customSessionLabel: { type: String, trim: true, default: null },
    pricePerUnit: { type: Number, default: null },
    priceUnit: { type: String, default: null },
    priceSource: {
      type: String,
      enum: ['farmer_entered', 'inventory', 'own_grown_not_priced', 'unknown'],
      default: 'unknown',
    },
    quantitySource: {
      type: String,
      enum: ['farmer_entered', 'farmer_reported_veterinary_advice'],
      default: 'farmer_entered',
    },
    isOwnGrown: { type: Boolean, default: false },
    notes: { type: String, trim: true, default: null },
  },
  { _id: false }
);

const cattleFeedPlanSchema = new mongoose.Schema(
  {
    planId: { type: String, required: true, unique: true, trim: true, index: true },
    planGroupId: { type: String, required: true, trim: true, index: true },
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    farmId: { type: String, required: true, trim: true, index: true },
    animalId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Livestock',
      required: true,
      index: true,
    },
    planName: { type: String, required: true, trim: true },
    planVersion: { type: Number, required: true, default: 1 },
    previousVersionPlanId: { type: String, trim: true, default: null },
    idempotencyKey: { type: String, trim: true, default: undefined },
    planSource: {
      type: String,
      enum: ['f3_guided', 'manual_farmer_practice', 'copied_from_plan'],
      default: 'f3_guided',
    },
    copiedFromPlanId: { type: String, trim: true, default: null },
    copiedFromAnimalId: { type: String, trim: true, default: null },
    incompatibleCopiedFeedIds: [{ type: String }],
    classificationSnapshot: {
      lifeStage: { type: String, default: null },
      sex: { type: String, default: null },
      lactationStatus: { type: String, default: null },
      pregnancyStatus: { type: String, default: null },
      feedProfiles: [{ type: String }],
      classificationVersion: { type: String, default: null },
      bodyWeightKg: { type: Number, default: null },
      milkYieldLPerDay: { type: Number, default: null },
      healthConsideration: { type: String, default: null },
    },
    entries: { type: [feedPlanEntrySchema], default: [] },
    effectiveStartDate: { type: String, required: true, trim: true },
    effectiveEndDate: { type: String, trim: true, default: null },
    status: {
      type: String,
      enum: ['draft', 'scheduled', 'active', 'paused', 'superseded', 'archived'],
      default: 'draft',
      index: true,
    },
    engineVersion: { type: String, default: '1.0.0' },
    warnings: [{ type: String }],
    scientificallyValidatedRation: { type: Boolean, default: false },
    farmerConfirmedAt: { type: Date, default: null },
    requiresReview: { type: Boolean, default: false },
    reviewReasonCodes: [{ type: String }],
    costSummarySnapshot: {
      dailyEstimatedCostINR: { type: Number, default: null },
      monthlyEstimatedCostINR: { type: Number, default: null },
      partialCost: { type: Boolean, default: false },
      missingPriceCount: { type: Number, default: 0 },
      sessionCosts: {
        morning: { type: Number, default: null },
        afternoon: { type: Number, default: null },
        evening: { type: Number, default: null },
        custom: { type: Number, default: null },
      },
    },
  },
  { timestamps: true }
);

// Enforce at most ONE active feeding plan per animal at any time
cattleFeedPlanSchema.index(
  { ownerId: 1, animalId: 1, status: 1 },
  { unique: true, partialFilterExpression: { status: 'active' } }
);

// Idempotency key uniqueness per owner when provided
cattleFeedPlanSchema.index(
  { ownerId: 1, idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } }
);

cattleFeedPlanSchema.index({ ownerId: 1, farmId: 1, status: 1 });
cattleFeedPlanSchema.index({ ownerId: 1, animalId: 1, planVersion: -1 });

module.exports = mongoose.model('CattleFeedPlan', cattleFeedPlanSchema);
