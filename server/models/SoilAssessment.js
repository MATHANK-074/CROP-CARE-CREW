// server/models/SoilAssessment.js
const mongoose = require('mongoose');

const soilAssessmentSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: false
  },
  farmerId: {
    type: String,
    required: false
  },
  crop: {
    type: String,
    required: true,
    trim: true
  },
  growthStage: {
    type: String,
    required: true,
    trim: true
  },
  source: {
    type: String,
    enum: ['sensor', 'manual', 'simulation', 'soil_report', 'questionnaire'],
    required: true
  },
  deviceId: {
    type: String,
    default: null
  },
  enteredBy: {
    type: String,
    default: null
  },
  location: {
    type: String,
    default: null
  },
  village: {
    type: String,
    default: null
  },
  field: {
    type: String,
    default: null
  },
  soil: {
    nitrogen: { type: Number, default: null },
    phosphorus: { type: Number, default: null },
    potassium: { type: Number, default: null },
    ph: { type: Number, default: null },
    organicMatter: { type: Number, default: null },
    organicCarbon: { type: Number, default: null },
    moisture: { type: Number, default: null },
    magnesium: { type: Number, default: null }
  },
  labRecommendations: {
    limestone: { type: String, default: null },
    targetPh: { type: Number, default: null },
    magnesium: { type: String, default: null },
    cropContext: { type: String, default: null },
    recommendationsText: { type: String, default: null }
  },
  fertilizerHistory: {
    type: { type: String, default: '' },
    lastApplied: { type: String, default: '' }
  },
  symptoms: [{
    type: String
  }],
  diseaseContext: {
    crop: String,
    disease: String,
    confidence: Number
  },
  recommendations: {
    soilCondition: { type: String, default: '' },
    possibleDeficiencies: [{ type: String }],
    deficiencyReasons: [{ type: String }],
    fertilizerGuidance: { type: String, default: '' },
    organicAlternatives: [{ type: String }],
    irrigationGuidance: { type: String, default: '' },
    warnings: [{ type: String }],
    soilTestingRecommended: { type: Boolean, default: false }
  },
  confidence: {
    type: String,
    enum: ['High', 'Medium', 'Limited'],
    required: true
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

soilAssessmentSchema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.model('SoilAssessment', soilAssessmentSchema);
