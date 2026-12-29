const mongoose = require('mongoose');

const aiAnalysisCacheSchema = new mongoose.Schema(
  {
    cacheKey: {
      type: String,
      required: true,
      unique: true,
      index: true,
      trim: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    farmId: {
      type: String,
      required: true,
      index: true,
      trim: true,
    },
    analysisType: {
      type: String,
      enum: ['disease', 'pest'],
      required: true,
      index: true,
    },
    imageSha256: {
      type: String,
      required: true,
      index: true,
      trim: true,
    },
    provider: {
      type: String,
      required: true,
      trim: true,
    },
    model: {
      type: String,
      required: true,
      trim: true,
    },
    promptVersion: {
      type: String,
      required: true,
      trim: true,
    },
    schemaVersion: {
      type: String,
      required: true,
      trim: true,
    },
    responsePayload: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },
    expiresAt: {
      type: Date,
      required: true,
    },
  },
  { timestamps: true }
);

aiAnalysisCacheSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
aiAnalysisCacheSchema.index({ userId: 1, farmId: 1, analysisType: 1, imageSha256: 1 });

module.exports = mongoose.model('AIAnalysisCache', aiAnalysisCacheSchema);
