const mongoose = require('mongoose');
const crypto = require('crypto');

const recoveryTreatmentRecordSchema = new mongoose.Schema(
  {
    treatmentRecordId: {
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
    treatmentDate: { type: String, required: true, trim: true },
    treatmentType: {
      type: String,
      enum: ['organic', 'chemical', 'cultural', 'mechanical', 'other'],
      required: true,
    },
    productName: { type: String, required: true, trim: true, maxlength: 160 },
    quantity: { type: Number, default: null, min: 0 },
    unit: { type: String, default: '', trim: true, maxlength: 32 },
    applicationMethod: { type: String, default: '', trim: true, maxlength: 120 },
    treatedArea: {
      value: { type: Number, default: null, min: 0 },
      unit: { type: String, default: '', trim: true, maxlength: 24 },
    },
    notes: { type: String, default: '', trim: true, maxlength: 800 },
    expenseAmountInr: { type: Number, default: null, min: 0 },
    expenseAmountPaise: { type: Number, default: null, min: 0 },
    linkedFinanceEntryId: { type: String, default: null, trim: true },
    photoReference: { type: String, default: null, trim: true },
    idempotencyKey: { type: String, default: undefined, trim: true },
  },
  { timestamps: true }
);

recoveryTreatmentRecordSchema.index(
  { userId: 1, idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } }
);

module.exports = mongoose.model('RecoveryTreatmentRecord', recoveryTreatmentRecordSchema);
