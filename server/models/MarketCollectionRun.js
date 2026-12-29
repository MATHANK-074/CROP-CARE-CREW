const mongoose = require('mongoose');

const marketCollectionRunSchema = new mongoose.Schema(
  {
    runId: { type: String, required: true, unique: true },
    sourceId: { type: String, required: true, index: true },
    filters: { type: mongoose.Schema.Types.Mixed, default: {} },
    startedAt: { type: Date, required: true },
    finishedAt: { type: Date, default: null },
    reportedSourceTotal: { type: Number, default: null },
    pagesFetched: { type: Number, default: 0 },
    rawRecordsReceived: { type: Number, default: 0 },
    validRecords: { type: Number, default: 0 },
    exactDuplicates: { type: Number, default: 0 },
    conflicts: { type: Number, default: 0 },
    rejectedRecords: { type: Number, default: 0 },
    insertedRecords: { type: Number, default: 0 },
    unchangedRecords: { type: Number, default: 0 },
    revisedRecords: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ['running', 'complete', 'partial', 'failed', 'interrupted'],
      default: 'running',
      index: true,
    },
    isPublishedSnapshot: { type: Boolean, default: false, index: true },
    publishedAt: { type: Date, default: null },
    latestSourceArrivalDate: { type: String, default: null },
    lockOwnerId: { type: String, default: null },
    fencingToken: { type: Number, default: null },
    failureReason: { type: String, default: null },
  },
  {
    collection: 'market_collection_runs',
    timestamps: true,
  }
);

marketCollectionRunSchema.index({ sourceId: 1, status: 1, isPublishedSnapshot: 1, publishedAt: -1 });

module.exports = mongoose.model('MarketCollectionRun', marketCollectionRunSchema);
