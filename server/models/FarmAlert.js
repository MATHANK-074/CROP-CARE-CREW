const mongoose = require('mongoose');
const crypto = require('crypto');

const farmAlertSchema = new mongoose.Schema(
  {
    alertId: {
      type: String,
      required: true,
      unique: true,
      default: () => crypto.randomUUID(),
      index: true,
    },
    farmId: { type: String, required: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    dedupKey: { type: String, required: true, unique: true },
    ruleId: { type: String, required: true },
    severity: { type: String, enum: ['INFO', 'WARNING', 'HIGH'], default: 'WARNING' },
    titleEn: { type: String, required: true },
    titleTa: { type: String, required: true },
    actionEn: { type: String, required: true },
    actionTa: { type: String, required: true },
    status: { type: String, enum: ['OPEN', 'ACKNOWLEDGED', 'RESOLVED'], default: 'OPEN' },
    resolvedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model('FarmAlert', farmAlertSchema);
