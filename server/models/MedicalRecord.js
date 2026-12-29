const mongoose = require('mongoose');

const medicalRecordSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  farmId: { type: String, trim: true, default: null, index: true },
  livestock: { type: mongoose.Schema.Types.ObjectId, ref: 'Livestock', required: true },
  type: {
    type: String,
    enum: ['Vaccine', 'Treatment', 'Vitamin', 'HealthObservation', 'Other'],
    required: true,
    default: 'HealthObservation',
  },
  name: { type: String, required: true },
  treatmentName: { type: String }, // specific drug/vaccine name
  dose: { type: String },
  route: { type: String }, // e.g. IM, SubQ
  reason: { type: String },
  status: { type: String, enum: ['UPCOMING', 'COMPLETED', 'SKIPPED'], default: 'COMPLETED' },
  date: { type: Date, default: Date.now },
  observationDate: { type: String, trim: true, default: null }, // YYYY-MM-DD local date
  generalCondition: {
    type: String,
    enum: ['no_concerns', 'showing_symptoms', 'not_sure', null],
    default: null,
  },
  appetite: {
    type: String,
    enum: ['normal', 'reduced', 'not_eating', 'unknown', null],
    default: null,
  },
  activityLevel: {
    type: String,
    enum: ['active', 'less_active', 'weak', 'unknown', null],
    default: null,
  },
  observedSymptoms: { type: [String], default: [] },
  otherSymptomNotes: { type: String, trim: true, default: '' },
  temperatureValue: { type: Number, default: null },
  temperatureUnit: { type: String, enum: ['C', null], default: null },
  weightValue: { type: Number, default: null },
  weightUnit: { type: String, enum: ['kg', null], default: null },
  photos: { type: [String], default: [] },
  vetConsulted: {
    type: String,
    enum: ['yes', 'no', 'not_recorded', null],
    default: 'not_recorded',
  },
  vetDetails: {
    nameOrContact: { type: String, trim: true, default: '' },
    advice: { type: String, trim: true, default: '' },
  },
  followUpDate: { type: String, trim: true, default: null },
  hasUrgentConcern: { type: Boolean, default: false },
  linkedTaskId: { type: String, trim: true, default: null },
  idempotencyKey: { type: String, trim: true, default: undefined },
  cost: { type: Number, default: 0 },
  nextDueDate: { type: Date }, // For recurring treatments or vaccines
  expectedResponseDate: { type: Date }, // When to check for response
  administeredBy: { type: String },
  notes: { type: String }
}, { timestamps: true });

medicalRecordSchema.index({ user: 1, livestock: 1, date: -1 }); // Phase 4 index
medicalRecordSchema.index({ user: 1, farmId: 1, livestock: 1, date: -1 });
medicalRecordSchema.index(
  { user: 1, idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } }
);

module.exports = mongoose.model('MedicalRecord', medicalRecordSchema);
