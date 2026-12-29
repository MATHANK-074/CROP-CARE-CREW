const mongoose = require('mongoose');

const FARMING_METHODS = ['conventional', 'organic', 'natural', 'integrated', 'other'];
const IRRIGATION_METHODS = ['drip', 'sprinkler', 'flood', 'furrow', 'rainfed', 'other'];

const farmPreferenceSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    farmId: {
      type: String,
      required: true,
      trim: true,
    },
    preferredCropId: {
      type: String,
      default: null,
      trim: true,
    },
    defaultFieldId: {
      type: String,
      default: null,
      trim: true,
    },
    farmingMethod: {
      type: String,
      enum: [...FARMING_METHODS, null],
      default: null,
    },
    irrigationMethod: {
      type: String,
      enum: [...IRRIGATION_METHODS, null],
      default: null,
    },
    version: {
      type: Number,
      default: 1,
    },
    lastIdempotencyKey: {
      type: String,
      default: null,
      trim: true,
    },
  },
  { timestamps: true }
);

farmPreferenceSchema.index({ userId: 1, farmId: 1 }, { unique: true });

module.exports = mongoose.model('FarmPreference', farmPreferenceSchema);
module.exports.FARMING_METHODS = FARMING_METHODS;
module.exports.IRRIGATION_METHODS = IRRIGATION_METHODS;
