const mongoose = require('mongoose');

const revisionEntrySchema = new mongoose.Schema(
  {
    revision: { type: Number, required: true },
    minPrice: { type: Number, default: null },
    maxPrice: { type: Number, default: null },
    modalPrice: { type: Number, required: true },
    changedAt: { type: Date, required: true },
    runId: { type: String, required: true },
    reason: { type: String, default: 'verified_correction' },
  },
  { _id: false }
);

const marketPriceSchema = new mongoose.Schema(
  {
    recordKey: {
      type: String,
      required: true,
      unique: true,
    },
    sourceId: { type: String, required: true, trim: true },
    sourceName: { type: String, required: true, trim: true },
    resourceId: { type: String, required: true, trim: true },
    sourceVerificationStatus: {
      type: String,
      enum: ['verified_source', 'unverified_source'],
      default: 'verified_source',
    },
    productCategory: {
      type: String,
      enum: ['crop', 'egg', 'poultry_broiler', 'poultry_country', 'dairy_milk', 'livestock'],
      default: 'crop',
    },
    marketPriceType: {
      type: String,
      enum: ['wholesale_mandi', 'farm_gate', 'retail', 'procurement'],
      default: 'wholesale_mandi',
    },
    state: { type: String, required: true, trim: true },
    stateKey: { type: String, required: true, trim: true },
    district: { type: String, required: true, trim: true },
    districtKey: { type: String, required: true, trim: true },
    market: { type: String, required: true, trim: true },
    marketKey: { type: String, required: true, trim: true },
    commodity: { type: String, required: true, trim: true },
    commodityKey: { type: String, required: true, trim: true },
    cropId: { type: String, default: null },
    commodityMappingStatus: {
      type: String,
      enum: ['mapped', 'unmapped'],
      default: 'unmapped',
    },
    variety: { type: String, default: '', trim: true },
    varietyKey: { type: String, default: '', trim: true },
    grade: { type: String, default: '', trim: true },
    minPrice: { type: Number, default: null },
    maxPrice: { type: Number, default: null },
    modalPrice: { type: Number, required: true },
    originalMinPrice: { type: Number, default: null },
    originalMaxPrice: { type: Number, default: null },
    originalModalPrice: { type: Number, default: null },
    sourceUnit: { type: String, default: 'unverified' },
    displayUnit: { type: String, default: 'unverified' },
    conversionFactor: { type: Number, default: null },
    priceUnit: { type: String, default: 'unverified' },
    unitVerified: { type: Boolean, default: false },
    unitVerificationSource: { type: String, default: null },
    unitConverted: { type: Boolean, default: false },
    arrivalDateKey: { type: String, required: true },
    effectiveDateKey: { type: String, required: true },
    arrivalDate: { type: Date, required: true },
    arrivalDateRaw: { type: String, required: true },
    raw: { type: mongoose.Schema.Types.Mixed, required: true },
    firstFetchedAt: { type: Date, required: true },
    lastSeenAt: { type: Date, required: true },
    lastUpdatedAt: { type: Date, required: true },
    revision: { type: Number, default: 1, min: 1 },
    revisionHistory: { type: [revisionEntrySchema], default: [] },
    hasConflict: { type: Boolean, default: false },
    snapshotRunId: { type: String, required: true },
    publishedAt: { type: Date, default: null },
    isInvalidated: { type: Boolean, default: false },
    invalidatedAt: { type: Date, default: null },
  },
  {
    collection: 'market_prices',
    timestamps: true,
  }
);

marketPriceSchema.index({ stateKey: 1, arrivalDateKey: -1, _id: 1 });
marketPriceSchema.index({ stateKey: 1, publishedAt: 1, arrivalDateKey: -1, _id: 1 });
marketPriceSchema.index({ stateKey: 1, districtKey: 1, arrivalDateKey: -1 });
marketPriceSchema.index({ districtKey: 1, commodityKey: 1, arrivalDateKey: -1 });
marketPriceSchema.index({ commodityKey: 1, arrivalDateKey: -1 });
marketPriceSchema.index({ marketKey: 1, arrivalDateKey: -1 });
marketPriceSchema.index({ updatedAt: 1, _id: 1 });

module.exports = mongoose.model('MarketPrice', marketPriceSchema);
