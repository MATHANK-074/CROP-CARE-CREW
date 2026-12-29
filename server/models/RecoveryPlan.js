const mongoose = require('mongoose');
const crypto = require('crypto');

const RECOVERY_STATUSES = [
  'not_started',
  'under_treatment',
  'improving',
  'no_improvement',
  'worsening',
  'recovered',
  'archived',
];

const statusHistorySchema = new mongoose.Schema(
  {
    fromStatus: { type: String, default: null },
    toStatus: { type: String, enum: RECOVERY_STATUSES, required: true },
    reason: { type: String, default: '' },
    changedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const recoveryPlanSchema = new mongoose.Schema(
  {
    recoveryPlanId: {
      type: String,
      required: true,
      unique: true,
      default: () => crypto.randomUUID(),
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    farmId: { type: String, required: true, index: true, trim: true },
    farmName: { type: String, default: '', trim: true },
    cultivationCycleId: { type: String, required: true, index: true, trim: true },
    cropId: { type: String, required: true, trim: true },
    cropNameSnapshot: { type: String, required: true, trim: true },
    sourceType: {
      type: String,
      enum: ['disease_scan', 'symptom_assessment', 'manual'],
      required: true,
      default: 'manual',
    },
    diagnosisId: { type: String, default: null, index: true, trim: true },
    conditionId: { type: String, default: 'unknown_condition', trim: true },
    conditionName: { type: String, required: true, trim: true },
    conditionVerificationStatus: {
      type: String,
      enum: [
        'ai_screened_suspected',
        'symptom_assisted_suspected',
        'unverified_monitoring',
        'farmer_reported',
      ],
      default: 'farmer_reported',
    },
    problemCategory: {
      type: String,
      enum: [
        'disease',
        'pest_attack',
        'nutrient_deficiency',
        'environmental_stress',
        'unknown_condition',
        'other',
      ],
      default: 'disease',
    },
    observedSeverity: {
      type: String,
      enum: ['low', 'moderate', 'high', 'unknown'],
      default: 'moderate',
    },
    firstObservedAt: { type: String, required: true, trim: true },
    affectedArea: {
      value: { type: Number, default: null, min: 0 },
      unit: { type: String, default: '', trim: true, maxlength: 24 },
    },
    symptoms: { type: [String], default: [] },
    notes: { type: String, default: '', trim: true, maxlength: 1000 },
    initialPhotoReferences: { type: [String], default: [] },
    managementApproach: {
      type: String,
      enum: ['organic', 'chemical', 'integrated', 'observation_only'],
      default: 'observation_only',
    },
    status: {
      type: String,
      enum: RECOVERY_STATUSES,
      default: 'not_started',
      index: true,
    },
    statusHistory: { type: [statusHistorySchema], default: [] },
    nextFollowUpDate: { type: String, default: null, trim: true },
    advisorySnapshot: { type: mongoose.Schema.Types.Mixed, default: null },
    advisorySourceReferences: { type: [String], default: [] },
    guidance: { type: mongoose.Schema.Types.Mixed, default: null },
    version: { type: Number, default: 1 },
    idempotencyKey: { type: String, default: undefined, trim: true },
    completedAt: { type: Date, default: null },
    archivedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

recoveryPlanSchema.index(
  { userId: 1, idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } }
);
recoveryPlanSchema.index({ userId: 1, farmId: 1, cultivationCycleId: 1, status: 1 });

module.exports = mongoose.model('RecoveryPlan', recoveryPlanSchema);
module.exports.RECOVERY_STATUSES = RECOVERY_STATUSES;
