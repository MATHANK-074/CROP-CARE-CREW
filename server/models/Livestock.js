const mongoose = require('mongoose');

const livestockSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  farmId: {
    type: String,
    trim: true,
    default: null,
    index: true
  },
  cowId: {
    type: String,
    trim: true,
    index: true
  },
  idempotencyKey: {
    type: String,
    trim: true,
    default: undefined
  },
  name: {
    type: String,
    trim: true
  },
  earTag: {
    type: String,
    trim: true,
    default: null
  },
  tagId: {
    type: String,
    required: true,
    trim: true
  },
  species: {
    type: String,
    enum: ['Cattle', 'Poultry', 'Goat', 'Sheep'],
    default: 'Cattle'
  },
  trackingType: {
    type: String,
    enum: ['Individual', 'Flock'],
    default: 'Individual'
  },
  flockSize: {
    type: Number,
    default: 1
  },
  category: {
    type: String,
    enum: ['Cow', 'Buffalo', 'Calf', 'Bull', 'Goat', 'Sheep', 'Chicken (Layers)', 'Chicken (Broilers)', 'Ducks', 'Turkeys'],
    required: true
  },
  breed: {
    type: String,
    trim: true
  },
  birthDate: {
    type: Date
  },
  gender: {
    type: String,
    enum: ['Male', 'Female', 'Mixed'],
    default: 'Female'
  },
  status: {
    type: String,
    enum: ['Milking', 'Pregnant', 'Dry', 'Heifer', 'Growing', 'Sold', 'Deceased', 'Laying', 'Brooding', 'Molting', 'Lactating', 'Dry Cow'],
    default: 'Growing'
  },
  weight: {
    type: Number // in kg
  },
  birthWeight: {
    type: Number // in kg
  },
  currentWeight: {
    type: Number // in kg
  },
  source: {
    type: String,
    enum: ['Farm-born', 'Farm-born (AI)', 'Purchased', 'Other'],
    default: 'Purchased'
  },
  motherTagId: {
    type: String,
    trim: true
  },
  fatherTagId: {
    type: String,
    trim: true
  },
  lifeStage: {
    type: String,
    enum: ['Calf', 'Growing Heifer', 'Growing Bull', 'Adult', 'Adult Non-Lactating', 'Special Care'],
    default: 'Adult'
  },
  buyingPrice: {
    type: Number // in currency
  },
  ageString: {
    type: String // e.g. "3 years 2 months"
  },
  vaccinations: [{ name: String, date: Date, nextDueDate: Date }],
  aiHealthEvaluation: {
    recommendation: { type: String, enum: ['Keep', 'Monitor', 'Sell/Cull'], default: 'Monitor' },
    healthScore: { type: Number, min: 0, max: 100 },
    reasoning: { type: String },
    lastEvaluated: { type: Date }
  },
  notes: {
    type: String
  },
  breedOption: {
    type: String,
    trim: true,
    default: 'not_sure'
  },
  cattleStage: {
    type: String,
    enum: ['newborn_calf', 'growing_calf', 'adult_cow'],
    default: 'adult_cow'
  },
  sex: {
    type: String,
    enum: ['female', 'male', 'unknown'],
    default: 'female'
  },
  motherCowId: {
    type: String,
    trim: true,
    default: null
  },
  ageInputType: {
    type: String,
    enum: ['dob', 'approx', 'unknown'],
    default: 'unknown'
  },
  approxAgeYears: {
    type: Number,
    default: null
  },
  approxAgeMonths: {
    type: Number,
    default: null
  },
  lactationStatus: {
    type: String,
    enum: ['lactating', 'dry', 'heifer', 'not_sure'],
    default: 'not_sure'
  },
  baselineMorningMilkLiters: {
    type: Number,
    default: null
  },
  baselineEveningMilkLiters: {
    type: Number,
    default: null
  },
  breedingSummary: {
    pregnancyStatus: {
      type: String,
      enum: ['confirmed_pregnant', 'not_pregnant', 'not_sure', 'not_recorded'],
      default: 'not_recorded'
    },
    lastCalvingDate: { type: String, default: null },
    previousCalvingsCount: { type: Number, default: null },
    lastInseminationDate: { type: String, default: null }
  },
  healthSummary: {
    farmerReportedStatus: { type: String, default: 'not_recorded' },
    knownConcerns: { type: String, default: null },
    previousVaccination: { type: String, default: null },
    ongoingTreatment: { type: String, default: null }
  },
  weaningStatus: {
    type: String,
    enum: ['milk_dependent', 'weaning', 'weaned', 'not_applicable', 'unknown'],
    default: 'unknown'
  },
  malePurpose: {
    type: String,
    enum: ['growing', 'maintenance', 'breeding', 'agricultural_work', 'not_applicable', 'unknown'],
    default: 'unknown'
  },
  dietaryRestriction: {
    status: {
      type: String,
      enum: ['none_recorded', 'review_required', 'veterinary_restriction', 'unknown'],
      default: 'unknown'
    },
    note: { type: String, default: null }
  },
  classificationSnapshot: {
    classificationVersion: { type: String, default: null },
    lifeStage: { type: String, default: null },
    feedProfiles: [{ type: String }],
    classificationStatus: { type: String, default: null },
    requiresFeedPlanReview: { type: Boolean, default: false },
    reasonCodes: [{ type: String }],
    lastClassifiedAt: { type: Date, default: null }
  },
  isArchived: {
    type: Boolean,
    default: false,
    index: true
  },
  archivedAt: {
    type: Date,
    default: null
  },
  careRoutineConfig: {
    type: Map,
    of: Boolean,
    default: {}
  },
  veterinaryReminders: {
    type: [
      {
        reminderId: { type: String, default: () => `vet_${Date.now()}_${Math.random().toString(36).slice(2, 6)}` },
        templateId: { type: String, required: true },
        confirmedBy: { type: String, default: '' },
        scheduledDate: { type: String, required: true },
        notes: { type: String, default: '' },
        sourceClassification: { type: String, default: 'farmer_reported_veterinary_instruction' },
        status: { type: String, enum: ['active', 'cancelled', 'superseded'], default: 'active' },
        cancelledAt: { type: Date, default: null },
        recordedAt: { type: Date, default: Date.now }
      }
    ],
    default: []
  },
  profile_img: {
    type: String,
    default: ''
  }
}, { timestamps: true });

// Ensure a user cannot have duplicate tag IDs
livestockSchema.index({ user: 1, tagId: 1 }, { unique: true });
livestockSchema.index(
  { user: 1, idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } }
);
livestockSchema.index({ user: 1, farmId: 1, category: 1 });
livestockSchema.index({ user: 1, status: 1 }); // Phase 4 index

module.exports = mongoose.model('Livestock', livestockSchema);
