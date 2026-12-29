const mongoose = require('mongoose');

const feedStockSchema = new mongoose.Schema({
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
  ingredientId: {
    type: String,
    trim: true,
    default: null,
    index: true
  },
  feedType: {
    type: String, // e.g., 'green_fodder', 'dry_fodder', 'protein_feed', etc.
    required: true
  },
  feedName: {
    type: String, // e.g., 'Napier CO 4', 'Paddy Straw'
    required: true
  },
  quantity: {
    type: Number, // Current stock available in canonical unit
    required: true,
    default: 0
  },
  unit: {
    type: String,
    enum: ['kg', 'tons', 'bags', 'liters'],
    default: 'kg'
  },
  costPerUnit: {
    type: Number,
    default: null
  },
  supplier: {
    type: String,
    default: ''
  },
  suitableAnimalCategories: [{
    type: String
  }],
  isActive: {
    type: Boolean,
    default: true
  },
  lowStockThreshold: {
    type: Number, // Optional farmer-configured threshold in canonical unit
    default: null
  },
  safetyStockLevel: {
    type: Number,
    default: null
  },
  stockStatus: {
    type: String,
    enum: ['not_recorded', 'out_of_stock', 'low_stock', 'in_stock'],
    default: 'not_recorded'
  },
  supplierLeadTimeDays: {
    type: Number,
    default: 2
  },
  averageDailyConsumption: {
    type: Number,
    default: 0
  },
  lastRestocked: {
    type: Date,
    default: Date.now
  },
  version: {
    type: Number,
    default: 1
  }
}, { timestamps: true });

feedStockSchema.index(
  { user: 1, farmId: 1, ingredientId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      farmId: { $type: 'string' },
      ingredientId: { $type: 'string' },
    },
  }
);

module.exports = mongoose.model('FeedStock', feedStockSchema);
