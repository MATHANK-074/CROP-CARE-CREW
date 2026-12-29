const mongoose = require('mongoose');
const crypto = require('crypto');

const irrigationLogSchema = new mongoose.Schema(
  {
    logId: { type: String, required: true, unique: true, default: () => crypto.randomUUID() },
    farmId: { type: String, required: true, index: true },
    plotId: { type: String, default: null, index: true },
    cycleId: { type: String, default: null, index: true },
    cropName: { type: String, default: '', trim: true, maxlength: 80 },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    date: { type: Date, required: true, default: Date.now },
    method: {
      type: String,
      enum: ['drip', 'sprinkler', 'surface', 'rain_dependent', 'manual', 'other'],
      default: 'drip',
    },
    source: { type: String, default: '', trim: true, maxlength: 60 },
    irrigatedArea: { type: Number, default: null, min: 0 },
    irrigatedAreaUnit: {
      type: String,
      enum: ['acres', 'cents', 'hectares'],
      default: 'acres',
    },
    durationMinutes: { type: Number, default: null, min: 0 },
    flowRateLitersPerMin: { type: Number, default: null, min: 0 },
    waterVolumeLiters: { type: Number, default: null, min: 0 },
    measurementType: {
      type: String,
      enum: ['measured', 'estimated', 'unrecorded'],
      default: 'unrecorded',
    },
    costInr: { type: Number, default: null, min: 0 },
    linkedFinanceEntryId: { type: String, default: null },
    notes: { type: String, default: '', trim: true, maxlength: 300 },
    idempotencyKey: { type: String, default: null },
  },
  { timestamps: true }
);

irrigationLogSchema.index({ userId: 1, farmId: 1, date: -1 });
irrigationLogSchema.index(
  { userId: 1, farmId: 1, idempotencyKey: 1 },
  {
    unique: true,
    partialFilterExpression: { idempotencyKey: { $type: 'string' } },
  }
);

module.exports = mongoose.model('IrrigationLog', irrigationLogSchema);
