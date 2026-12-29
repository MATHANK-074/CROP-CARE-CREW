const mongoose = require('mongoose');
const crypto = require('crypto');

const nutrientAssessmentSchema = new mongoose.Schema(
  {
    assessmentId: {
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
    farmId: { type: String, default: null, index: true, trim: true },
    farmName: { type: String, default: '', trim: true },
    cultivationCycleId: { type: String, default: null, index: true, trim: true },
    cropId: { type: String, required: true, trim: true },
    cropNameSnapshot: { type: String, required: true, trim: true },
    growthStage: { type: String, default: '', trim: true },
    onsetAge: { type: String, default: 'unknown', trim: true },
    patterns: { type: [String], default: [] },
    support: { type: [String], default: [] },
    confounders: { type: [String], default: [] },
    notes: { type: String, default: '', trim: true, maxlength: 800 },
    photoReference: { type: String, default: null, trim: true },
    soilTestRecordId: { type: String, default: null, trim: true },
    soilEvidence: { type: mongoose.Schema.Types.Mixed, default: null },
    assessmentStatus: {
      type: String,
      enum: [
        'POSSIBLE_DEFICIENCY',
        'MULTIPLE_POSSIBLE_CONDITIONS',
        'INSUFFICIENT_EVIDENCE',
        'CONFLICTING_SYMPTOMS',
        'POSSIBLE_NON_NUTRIENT_STRESS',
        'UNSUPPORTED_CROP',
      ],
      required: true,
    },
    rawDecisionStatus: {
      type: String,
      enum: ['possible_nutrient_stress', 'inconclusive', 'unsupported_crop'],
      required: true,
    },
    possibleConditions: { type: [mongoose.Schema.Types.Mixed], default: [] },
    supportingEvidence: { type: [String], default: [] },
    conflictingEvidence: { type: [String], default: [] },
    missingInformation: { type: [String], default: [] },
    differentials: { type: [mongoose.Schema.Types.Mixed], default: [] },
    suggestDiseaseCheck: { type: Boolean, default: false },
    guidanceSnapshot: { type: mongoose.Schema.Types.Mixed, default: null },
    knowledgeVersion: { type: String, default: '1.0.0' },
    sourceReferences: { type: [mongoose.Schema.Types.Mixed], default: [] },
    idempotencyKey: { type: String, default: undefined, trim: true },
  },
  { timestamps: true }
);

nutrientAssessmentSchema.index(
  { userId: 1, idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } }
);

module.exports = mongoose.model('NutrientAssessment', nutrientAssessmentSchema);
