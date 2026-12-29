const mongoose = require('mongoose');
const crypto = require('crypto');

const pestIdentificationSchema = new mongoose.Schema(
  {
    pestRecordId: {
      type: String,
      required: true,
      unique: true,
      default: () => crypto.randomUUID(),
      index: true,
    },
    requestId: { type: String, default: null, trim: true },
    idempotencyKey: { type: String, default: undefined, trim: true },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    farmId: { type: String, required: false, default: null, index: true, trim: true },
    farmName: { type: String, default: '', trim: true },
    cultivationId: { type: String, default: null, index: true, trim: true },
    cropId: { type: String, default: null, trim: true },
    cropName: { type: String, default: null, trim: true },
    cropStage: { type: String, default: '', trim: true },
    assessmentMethod: {
      type: String,
      enum: ['gemini', 'symptom_based'],
      default: 'gemini',
      index: true,
    },
    canonicalPestId: { type: String, default: null, index: true, trim: true },
    knowledgeBaseVersion: { type: String, default: null, trim: true },
    cropCompatibility: {
      type: String,
      enum: ['compatible', 'incompatible', 'unknown', 'not_applicable'],
      default: 'unknown',
    },
    regionalStatus: { type: String, default: null, trim: true },
    regionalNotice: {
      en: { type: String, default: '' },
      ta: { type: String, default: '' },
    },
    localManagementEligible: { type: Boolean, default: false },
    overview: {
      en: { type: String, default: '' },
      ta: { type: String, default: '' },
    },
    possibleImpact: {
      en: { type: String, default: '' },
      ta: { type: String, default: '' },
    },
    kbSymptoms: {
      en: { type: [String], default: [] },
      ta: { type: [String], default: [] },
    },
    referenceOnly: { type: Boolean, default: false },
    verifiedGuidanceAvailable: { type: Boolean, default: false },
    imageReference: { type: String, default: null, trim: true },
    imageSha256: { type: String, default: null, index: true, trim: true },
    affectedPlantPart: { type: String, default: '', trim: true, maxlength: 80 },
    damageType: { type: String, default: '', trim: true, maxlength: 80 },
    symptomNotes: { type: String, default: '', trim: true, maxlength: 500 },
    status: {
      type: String,
      enum: [
        'possible_pest',
        'beneficial_insect',
        'non_pest',
        'possible_pest_damage',
        'inconclusive',
        'invalid_image',
      ],
      required: true,
      index: true,
    },
    pestName: {
      en: { type: String, default: '' },
      ta: { type: String, default: '' },
    },
    scientificName: { type: String, default: null, trim: true },
    organismCategory: {
      type: String,
      enum: [
        'harmful_pest',
        'beneficial_insect',
        'pollinator',
        'natural_predator',
        'non_pest',
        'unknown',
      ],
      default: 'unknown',
    },
    assessmentCertainty: {
      type: String,
      enum: ['low', 'medium', 'high'],
      default: 'low',
    },
    visibleCharacteristics: {
      en: { type: [String], default: [] },
      ta: { type: [String], default: [] },
    },
    observedCropDamage: {
      en: { type: [String], default: [] },
      ta: { type: [String], default: [] },
    },
    alternativeIdentifications: { type: [mongoose.Schema.Types.Mixed], default: [] },
    recommendedNextSteps: {
      en: { type: [String], default: [] },
      ta: { type: [String], default: [] },
    },
    ipmGuidance: { type: mongoose.Schema.Types.Mixed, default: null },
    managementGuidance: { type: mongoose.Schema.Types.Mixed, default: null },
    sourceReferences: { type: [mongoose.Schema.Types.Mixed], default: [] },
    originalAiPrediction: { type: mongoose.Schema.Types.Mixed, default: null },
    symptomObservations: { type: mongoose.Schema.Types.Mixed, default: null },
    provider: { type: String, default: 'gemini', trim: true },
    modelName: { type: String, default: null, trim: true },
    cachedResponse: { type: Boolean, default: false },
    promptVersion: { type: String, default: null, trim: true },
    schemaVersion: { type: String, default: null, trim: true },
    requiresExpertConfirmation: { type: Boolean, default: true },
  },
  { timestamps: true }
);

pestIdentificationSchema.index({ userId: 1, farmId: 1, createdAt: -1 });
pestIdentificationSchema.index(
  { userId: 1, idempotencyKey: 1 },
  {
    unique: true,
    partialFilterExpression: { idempotencyKey: { $type: 'string' } },
  }
);

module.exports = mongoose.model('PestIdentification', pestIdentificationSchema);
