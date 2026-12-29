const mongoose = require('mongoose');
const crypto = require('crypto');

const riskAssessmentSchema = new mongoose.Schema(
  {
    assessmentId: {
      type: String,
      required: true,
      unique: true,
      default: () => crypto.randomUUID(),
      index: true,
    },
    farmId: { type: String, required: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    cropId: { type: String, required: true },
    mode: { type: String, enum: ['PREVENTIVE', 'DIAGNOSTIC_SUPPORT', 'RECOVERY'], default: 'PREVENTIVE' },
    status: { type: String, required: true },
    matchedRules: { type: Array, default: [] },
    recommendedActions: { type: Array, default: [] },
    missingInformation: { type: Array, default: [] },
    warnings: { type: Array, default: [] },
  },
  { timestamps: true }
);

module.exports = mongoose.model('RiskAssessment', riskAssessmentSchema);
