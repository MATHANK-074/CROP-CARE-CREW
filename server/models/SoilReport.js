const mongoose = require('mongoose');
const crypto = require('crypto');

const paramSchema = new mongoose.Schema(
  {
    value: { type: Number, required: true },
    unit: { type: String, required: true, trim: true },
  },
  { _id: false }
);

const soilReportSchema = new mongoose.Schema(
  {
    soilReportId: {
      type: String,
      required: true,
      unique: true,
      default: () => crypto.randomUUID(),
      index: true,
    },
    farmId: { type: String, required: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    measurementDate: { type: Date, default: Date.now },
    samplingDepthCm: { type: Number, default: 15 },
    sourceType: {
      type: String,
      enum: ['LABORATORY_TEST', 'IOT_SENSOR', 'REGIONAL_REFERENCE'],
      required: true,
    },
    sourceDetails: { type: String, default: '', trim: true },
    verificationStatus: {
      type: String,
      enum: ['VERIFIED', 'UNVERIFIED', 'REFERENCE_ONLY'],
      default: 'UNVERIFIED',
    },
    measurementQuality: { type: String, default: 'STANDARD', trim: true },
    parameters: {
      n: paramSchema,
      p: paramSchema,
      k: paramSchema,
      ph: paramSchema,
      moisture: paramSchema,
      ec: paramSchema,
      organicCarbon: paramSchema,
      sulphur: paramSchema,
      zinc: paramSchema,
      boron: paramSchema,
      iron: paramSchema,
      manganese: paramSchema,
      copper: paramSchema,
      temperature: paramSchema,
    },
  },
  { timestamps: true }
);

soilReportSchema.index({ farmId: 1, measurementDate: -1 });

module.exports = mongoose.model('SoilReport', soilReportSchema);
