// server/models/FertilizerRecommendation.js
const mongoose = require('mongoose');

const fertilizerRecommendationSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: false
  },
  farmerId: { type: String, default: null },
  fieldId: { type: String, default: null },

  crop: { type: String, required: true, trim: true },
  variety: { type: String, default: null },
  growthStage: { type: String, required: true, trim: true },

  soilContext: { type: String, default: 'Irugur' },
  irrigation: { type: String, default: 'rainfed' },
  yieldTarget: { type: Number, default: 50 },

  farmArea: {
    value: { type: Number, default: 1 },
    unit: { type: String, default: 'acres' },
    areaHa: { type: Number, default: 0.404686 }
  },
  totalEstimatedCostInr: { type: Number, default: 0 },

  soilSource: {
    type: String,
    enum: ['REAL_ESP32', 'sensor', 'AUTHORIZED_MANUAL', 'manual', 'unmeasured', 'simulation'],
    default: 'unmeasured'
  },
  sensorId: { type: String, default: null },
  sensorReadingId: { type: String, default: null },
  sensorCalibrationId: { type: String, default: null },

  nutrientInputs: {
    nitrogen: { type: Number, default: null },
    phosphorus: { type: Number, default: null },
    potassium: { type: Number, default: null },
    ph: { type: Number, default: null },
    moisture: { type: Number, default: null }
  },

  requiredNutrients: {
    N: { type: Number, default: 0 },
    P2O5: { type: Number, default: 0 },
    K2O: { type: Number, default: 0 }
  },

  pathway: {
    type: String,
    enum: ['organic', 'chemical', 'integrated'],
    required: true
  },

  fertilizerProducts: [{
    id: String,
    name: String,
    rateKgPerHa: Number,
    quantity_kg_ha: Number,
    fieldQuantityKg: Number,
    estimatedCostInr: Number,
    suppliedNutrients: mongoose.Schema.Types.Mixed,
    purpose: String
  }],

  nutrientBalance: {
    required: mongoose.Schema.Types.Mixed,
    supplied: mongoose.Schema.Types.Mixed,
    remaining: mongoose.Schema.Types.Mixed
  },

  calculationMethod: { type: String, default: 'TNAU_STCR_IPNS' },
  formulaUsed: mongoose.Schema.Types.Mixed,
  formulaVersion: { type: String, default: 'TNAU-MAIZE-RAINFED-IRUGUR-v1' },

  sourceReferences: [{
    name: String,
    url: String,
    version: String
  }],

  diseaseSnapshot: {
    name: { type: String, default: null },
    confidenceLabel: { type: String, default: null }
  },

  status: {
    type: String,
    default: 'CALCULATED'
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  createdBy: { type: String, default: null }
});

fertilizerRecommendationSchema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.model('FertilizerRecommendation', fertilizerRecommendationSchema);
