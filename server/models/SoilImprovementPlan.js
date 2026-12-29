const mongoose = require('mongoose');
const crypto = require('crypto');

const stepSchema = new mongoose.Schema(
  {
    stepId: { type: String, required: true, default: () => crypto.randomUUID() },
    titleEn: { type: String, required: true, trim: true, maxlength: 200 },
    titleTa: { type: String, required: true, trim: true, maxlength: 240 },
    category: { type: String, default: 'soil_improvement', trim: true },
    status: {
      type: String,
      enum: ['pending', 'in_progress', 'completed', 'skipped'],
      default: 'pending',
    },
    completedAt: { type: Date, default: null },
    notes: { type: String, default: '', trim: true, maxlength: 500 },
  },
  { _id: false }
);

const progressLogSchema = new mongoose.Schema(
  {
    logId: { type: String, required: true, default: () => crypto.randomUUID() },
    date: { type: Date, required: true, default: Date.now },
    note: { type: String, required: true, trim: true, maxlength: 500 },
    completedCount: { type: Number, default: 0 },
  },
  { _id: false }
);

const soilImprovementPlanSchema = new mongoose.Schema(
  {
    planId: { type: String, required: true, unique: true, default: () => crypto.randomUUID() },
    farmId: { type: String, required: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    advisoryId: { type: String, default: null, index: true },
    testId: { type: String, default: null },
    cropName: { type: String, default: '', trim: true, maxlength: 80 },
    titleEn: { type: String, required: true, trim: true, maxlength: 160 },
    titleTa: { type: String, required: true, trim: true, maxlength: 200 },
    status: { type: String, enum: ['active', 'completed', 'paused'], default: 'active' },
    steps: { type: [stepSchema], default: [] },
    progressLogs: { type: [progressLogSchema], default: [] },
    idempotencyKey: { type: String, default: null },
  },
  { timestamps: true }
);

soilImprovementPlanSchema.index({ userId: 1, farmId: 1, updatedAt: -1 });
soilImprovementPlanSchema.index(
  { userId: 1, farmId: 1, idempotencyKey: 1 },
  {
    unique: true,
    partialFilterExpression: { idempotencyKey: { $type: 'string' } },
  }
);

module.exports = mongoose.model('SoilImprovementPlan', soilImprovementPlanSchema);

