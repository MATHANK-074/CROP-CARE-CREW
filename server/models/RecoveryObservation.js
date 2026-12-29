const mongoose = require('mongoose');
const crypto = require('crypto');

const recoveryObservationSchema = new mongoose.Schema(
  {
    observationId: {
      type: String,
      required: true,
      unique: true,
      default: () => crypto.randomUUID(),
      index: true,
    },
    recoveryPlanId: { type: String, required: true, index: true, trim: true },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    farmId: { type: String, required: true, index: true, trim: true },
    cultivationCycleId: { type: String, required: true, trim: true },
    observationDate: { type: String, required: true, trim: true },
    currentSymptoms: { type: [String], default: [] },
    newSymptoms: { type: [String], default: [] },
    observedSeverity: {
      type: String,
      enum: ['low', 'moderate', 'high', 'unknown'],
      default: 'moderate',
    },
    conditionChange: {
      type: String,
      enum: ['improving', 'no_improvement', 'worsening', 'recovered', 'not_sure'],
      required: true,
    },
    newAffectedCount: { type: Number, default: null, min: 0 },
    photoReferences: { type: [String], default: [] },
    notes: { type: String, default: '', trim: true, maxlength: 800 },
    expertAssistanceNeeded: { type: Boolean, default: false },
    idempotencyKey: { type: String, default: undefined, trim: true },
  },
  { timestamps: true }
);

recoveryObservationSchema.index(
  { userId: 1, idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } }
);

module.exports = mongoose.model('RecoveryObservation', recoveryObservationSchema);
