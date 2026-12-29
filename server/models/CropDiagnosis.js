const mongoose = require('mongoose');
const crypto = require('crypto');

const topPredictionSchema = new mongoose.Schema(
  {
    classIndex: { type: Number, required: true },
    disease: { type: String, required: true, trim: true },
    rawScore: { type: Number, required: true },
  },
  { _id: false }
);

const cropDiagnosisSchema = new mongoose.Schema(
  {
    diagnosisId: {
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
    farmId: { type: String, required: true, index: true, trim: true },
    farmName: { type: String, default: '', trim: true },
    cultivationId: { type: String, required: true, index: true, trim: true },
    cropId: { type: String, required: true, trim: true },
    cropName: { type: String, required: true, trim: true },
    cropStage: { type: String, default: '', trim: true },
    imageReference: { type: String, default: null, trim: true },
    affectedPlantPart: { type: String, default: '', trim: true, maxlength: 80 },
    symptomDescription: { type: String, default: '', trim: true, maxlength: 500 },
    predictedDisease: { type: String, default: null, trim: true },
    canonicalDiseaseId: { type: String, default: null, trim: true },
    detectionType: { type: String, default: null, trim: true },
    modelId: { type: String, default: null, trim: true },
    provider: { type: String, enum: ['gemini', 'local_fastapi', 'mesabo_local_resnet50'], default: 'local_fastapi', trim: true },
    modelName: { type: String, default: null, trim: true },
    imageSha256: { type: String, default: null, index: true, trim: true },
    assessmentCertainty: { type: String, enum: ['low', 'medium', 'high', null], default: null },
    cachedResponse: { type: Boolean, default: false },
    fallbackUsed: { type: Boolean, default: false },
    promptVersion: { type: String, default: null, trim: true },
    schemaVersion: { type: String, default: null, trim: true },
    bilingualAnalysis: { type: mongoose.Schema.Types.Mixed, default: null },
    primaryModelId: { type: String, default: null, trim: true },
    fallbackModelIds: { type: [String], default: [] },
    modelVersion: { type: String, default: null, trim: true },
    rawModelScore: { type: Number, default: null },
    originalModelScore: { type: Number, default: null },
    topPredictions: { type: [topPredictionSchema], default: [] },
    cropSpecificCandidates: { type: [topPredictionSchema], default: [] },
    cropMismatch: { type: Boolean, default: false },
    selectedCrop: { type: String, default: null, trim: true },
    rawPredictedCrop: { type: String, default: null, trim: true },
    rawPredictedDisease: { type: String, default: null, trim: true },
    candidateDisease: { type: String, default: null, trim: true },
    recognitionMethod: { type: String, default: null, trim: true },
    crossCropMappingApplied: { type: Boolean, default: false },
    compatibilityRuleId: { type: String, default: null, trim: true },
    compatibleDiseaseEvidence: { type: Number, default: null },
    predictionMargin: { type: Number, default: null },
    screeningStatus: { type: String, default: null, trim: true },
    decisionReason: { type: String, default: null, trim: true },
    compatibilityRegistryVersion: { type: String, default: null, trim: true },
    uncertaintyReason: { type: String, default: null, trim: true },
    modelAgreement: { type: String, default: null, trim: true },
    predictionStatus: {
      type: String,
      enum: [
        'possible_disease',
        'no_obvious_disease',
        'inconclusive',
        'success',
        'healthy',
        'uncertain',
        'crop_mismatch',
        'unsupported_crop',
        'invalid_image',
        'model_unavailable',
        'service_unavailable',
        'error',
      ],
      required: true,
      index: true,
    },
    uncertaintyStatus: { type: String, default: null, trim: true },
    validationStatus: { type: String, default: 'ACCURACY_UNVALIDATED', trim: true },
    expertReferralRequired: { type: Boolean, default: true },
    warnings: { type: [String], default: [] },
    advisoryReference: { type: mongoose.Schema.Types.Mixed, default: null },
    symptomAssessment: { type: mongoose.Schema.Types.Mixed, default: null },
    inferenceTimeMs: { type: Number, default: 0 },
  },
  { timestamps: true }
);

cropDiagnosisSchema.index({ userId: 1, farmId: 1, createdAt: -1 });
cropDiagnosisSchema.index(
  { userId: 1, idempotencyKey: 1 },
  {
    unique: true,
    partialFilterExpression: { idempotencyKey: { $type: 'string' } },
  }
);

module.exports = mongoose.model('CropDiagnosis', cropDiagnosisSchema);
