const mongoose = require('mongoose');

const marketPriceConflictSchema = new mongoose.Schema(
  {
    runId: { type: String, required: true, index: true },
    recordKey: { type: String, required: true, index: true },
    sourceId: { type: String, required: true },
    identity: {
      state: String,
      district: String,
      market: String,
      commodity: String,
      variety: String,
      grade: String,
      arrivalDateKey: String,
    },
    variants: [
      {
        minPrice: { type: Number, default: null },
        maxPrice: { type: Number, default: null },
        modalPrice: { type: Number, required: true },
        observedAt: { type: Date, default: Date.now },
        raw: { type: mongoose.Schema.Types.Mixed },
      },
    ],
    resolutionStatus: {
      type: String,
      enum: ['unresolved', 'resolved'],
      default: 'unresolved',
    },
    detectedAt: { type: Date, default: Date.now },
  },
  {
    collection: 'market_price_conflicts',
    timestamps: true,
  }
);

module.exports = mongoose.model('MarketPriceConflict', marketPriceConflictSchema);
