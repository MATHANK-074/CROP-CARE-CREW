const mongoose = require('mongoose');

const milkLogSchema = new mongoose.Schema({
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
  livestock: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Livestock',
    required: true
  },
  date: {
    type: Date,
    required: true,
    default: Date.now
  },
  recordingDate: {
    type: String,
    trim: true,
    default: null,
    index: true
  },
  session: {
    type: String,
    enum: ['Morning', 'Evening', 'Other'],
    default: 'Morning'
  },
  yieldLiters: {
    type: Number,
    required: true,
    min: 0
  },
  quantityUnit: {
    type: String,
    enum: ['L'],
    default: 'L'
  },
  fatPercentage: {
    type: Number
  },
  snfPercentage: {
    type: Number // Solid Not Fat
  },
  notes: {
    type: String,
    trim: true,
    maxlength: 200
  },
  linkedTaskId: {
    type: String,
    trim: true,
    default: null
  },
  idempotencyKey: {
    type: String,
    trim: true,
    default: undefined
  }
}, { timestamps: true });

milkLogSchema.index({ user: 1, livestock: 1, date: -1 }); // Phase 4 index
milkLogSchema.index(
  { user: 1, livestock: 1, recordingDate: 1, session: 1 },
  { unique: true, partialFilterExpression: { recordingDate: { $type: 'string' } } }
);
milkLogSchema.index(
  { user: 1, idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } }
);

module.exports = mongoose.model('MilkLog', milkLogSchema);
