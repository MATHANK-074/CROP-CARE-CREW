const mongoose = require('mongoose');
const crypto = require('crypto');

const feedQualityInspectionSchema = new mongoose.Schema(
  {
    inspectionId: {
      type: String,
      default: () => crypto.randomUUID(),
      index: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    farmId: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    animalId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Livestock',
      default: null,
      index: true,
    },
    animalName: {
      type: String,
      default: '',
      trim: true,
    },
    feedId: {
      type: String,
      default: '',
      trim: true,
    },
    feedName: {
      type: String,
      default: '',
      trim: true,
    },
    inspectionDate: {
      type: String,
      required: true,
      trim: true,
    },
    inspectedAt: {
      type: Date,
      default: Date.now,
    },
    freshness: {
      type: String,
      enum: ['fresh', 'fair', 'stale'],
      required: true,
    },
    visibleMold: {
      type: Boolean,
      required: true,
    },
    unusualSmell: {
      type: Boolean,
      required: true,
    },
    moistureObservation: {
      type: String,
      enum: ['dry', 'slightly_damp', 'wet'],
      required: true,
    },
    storageCondition: {
      type: String,
      enum: ['clean_dry', 'needs_ventilation', 'exposed_damp'],
      required: true,
    },
    inspectionResult: {
      type: String,
      enum: ['safe_to_feed', 'use_with_caution', 'do_not_feed'],
      required: true,
    },
    notes: {
      type: String,
      default: '',
      trim: true,
      maxlength: 500,
    },
    linkedTaskId: {
      type: String,
      default: null,
      trim: true,
    },
    idempotencyKey: {
      type: String,
      default: undefined,
      trim: true,
    },
  },
  { timestamps: true }
);

feedQualityInspectionSchema.index({ user: 1, farmId: 1, inspectionDate: -1, createdAt: -1 });
feedQualityInspectionSchema.index(
  { user: 1, idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } }
);

module.exports = mongoose.model('FeedQualityInspection', feedQualityInspectionSchema);
