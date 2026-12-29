const mongoose = require('mongoose');
const crypto = require('crypto');

const soilTestRecordSchema = new mongoose.Schema(
  {
    testId: { type: String, required: true, unique: true, default: () => crypto.randomUUID() },
    farmId: { type: String, required: true, index: true },
    plotId: { type: String, default: null, index: true },
    cycleId: { type: String, default: null },
    cropName: { type: String, default: '', trim: true, maxlength: 80 },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    sampleDate: { type: Date, required: true, default: Date.now },
    sampleLocation: { type: String, default: '', trim: true, maxlength: 120 },
    sampleDepthCm: { type: Number, default: null, min: 0, max: 300 },
    ph: { type: Number, default: null, min: 0, max: 14 },
    moisturePercent: { type: Number, default: null, min: 0, max: 100 },
    ec: { type: Number, default: null, min: 0 },
    ecUnit: { type: String, enum: ['dS/m', 'mS/cm'], default: 'dS/m' },
    organicCarbon: { type: Number, default: null, min: 0 },
    nitrogenKgHa: { type: Number, default: null, min: 0 },
    phosphorusKgHa: { type: Number, default: null, min: 0 },
    potassiumKgHa: { type: Number, default: null, min: 0 },
    npkUnit: { type: String, enum: ['kg/ha', 'ppm', 'mg/kg'], default: 'kg/ha' },
    micronutrients: {
      zincPpm: { type: Number, default: null, min: 0 },
      boronPpm: { type: Number, default: null, min: 0 },
      ironPpm: { type: Number, default: null, min: 0 },
      sulphurPpm: { type: Number, default: null, min: 0 },
      manganesePpm: { type: Number, default: null, min: 0 },
      copperPpm: { type: Number, default: null, min: 0 },
    },
    soilTexture: { type: String, default: '', trim: true, maxlength: 60 },
    labName: { type: String, default: '', trim: true, maxlength: 100 },
    soilHealthCardNumber: { type: String, default: '', trim: true, maxlength: 80 },
    labInterpretation: { type: mongoose.Schema.Types.Mixed, default: {} },
    labFertilizerPrescription: { type: String, default: '', trim: true, maxlength: 1000 },
    measurementMethod: {
      type: String,
      enum: ['lab_standard', 'soil_health_card', 'kit_colorimetric', 'iot_probe', 'manual_estimate'],
      default: 'lab_standard',
    },
    source: {
      type: String,
      enum: ['lab_report', 'govt_soil_health_card', 'field_kit', 'iot_sensor', 'farmer_estimate'],
      default: 'lab_report',
    },
    notes: { type: String, default: '', trim: true, maxlength: 400 },
    idempotencyKey: { type: String, default: null },
  },
  { timestamps: true }
);

soilTestRecordSchema.index({ userId: 1, farmId: 1, sampleDate: -1 });
soilTestRecordSchema.index(
  { userId: 1, farmId: 1, idempotencyKey: 1 },
  {
    unique: true,
    partialFilterExpression: { idempotencyKey: { $type: 'string' } },
  }
);

module.exports = mongoose.model('SoilTestRecord', soilTestRecordSchema);
