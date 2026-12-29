const mongoose = require('mongoose');
const crypto = require('crypto');

const soilAdvisorySchema = new mongoose.Schema(
  {
    advisoryId: { type: String, required: true, unique: true, default: () => crypto.randomUUID() },
    farmId: { type: String, required: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    testId: { type: String, default: null, index: true },
    cropName: { type: String, default: '', trim: true, maxlength: 80 },
    mode: { type: String, enum: ['soil_test', 'no_soil_test'], default: 'soil_test' },
    ruleBundleVersion: { type: String, required: true, default: '1.0.0' },
    evaluation: { type: mongoose.Schema.Types.Mixed, required: true },
    recommendations: { type: mongoose.Schema.Types.Mixed, required: true },
    idempotencyKey: { type: String, default: null },
  },
  { timestamps: true }
);

soilAdvisorySchema.index({ userId: 1, farmId: 1, createdAt: -1 });
soilAdvisorySchema.index(
  { userId: 1, farmId: 1, idempotencyKey: 1 },
  {
    unique: true,
    partialFilterExpression: { idempotencyKey: { $type: 'string' } },
  }
);

module.exports = mongoose.model('SoilAdvisory', soilAdvisorySchema);

