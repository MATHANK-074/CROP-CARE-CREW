const crypto = require('crypto');
const mongoose = require('mongoose');
const MarketPrice = require('../models/MarketPrice');
const MarketPriceConflict = require('../models/MarketPriceConflict');
const MarketCollectionRun = require('../models/MarketCollectionRun');
const { processMarketBatch } = require('./marketNormalizationService');

function generateRunId(sourceId = 'data.gov.in') {
  return `${sourceId}-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
}

function pricesEqual(a, b) {
  const aMin = a.originalMinPrice ?? a.minPrice ?? null;
  const bMin = b.originalMinPrice ?? b.minPrice ?? null;
  const aMax = a.originalMaxPrice ?? a.maxPrice ?? null;
  const bMax = b.originalMaxPrice ?? b.maxPrice ?? null;
  const aModal = a.originalModalPrice ?? a.modalPrice;
  const bModal = b.originalModalPrice ?? b.modalPrice;
  return aMin === bMin && aMax === bMax && aModal === bModal;
}

/**
 * Idempotent, bounded-bulk MongoDB ingestion with conflict preservation,
 * historical accumulation, and non-replica-set recoverable snapshot publication.
 */
async function ingestNormalizedMarketData({
  rawRecords = [],
  sourceId = 'data.gov.in',
  filters = {},
  reportedSourceTotal = null,
  pagesFetched = 1,
  isCompleteCollection = true,
  incompleteReason = null,
  allowVerifiedCorrection = false,
  lockOwnerId = null,
  fencingToken = null,
  verifyLockFn = null,
  batchSize = 500,
  models = {},
} = {}) {
  const PriceModel = models.MarketPrice || MarketPrice;
  const ConflictModel = models.MarketPriceConflict || MarketPriceConflict;
  const RunModel = models.MarketCollectionRun || MarketCollectionRun;

  const runId = generateRunId(sourceId);
  const startedAt = new Date();

  await RunModel.create({
    runId,
    sourceId,
    filters,
    startedAt,
    reportedSourceTotal,
    pagesFetched,
    rawRecordsReceived: Array.isArray(rawRecords) ? rawRecords.length : 0,
    lockOwnerId,
    fencingToken,
    status: 'running',
    isPublishedSnapshot: false,
  });

  let insertedRecords = 0;
  let unchangedRecords = 0;
  let revisedRecords = 0;
  let conflictCount = 0;

  try {
    const processed = processMarketBatch(rawRecords, {
      sourceId,
      fetchedAt: startedAt.toISOString(),
    });

    const cleanRecords = processed.normalizedRecords;
    const batchConflicts = processed.conflicts;
    conflictCount = batchConflicts.length;

    let latestSourceArrivalDate = null;
    for (const r of cleanRecords) {
      if (r.arrivalDateKey && (!latestSourceArrivalDate || r.arrivalDateKey > latestSourceArrivalDate)) {
        latestSourceArrivalDate = r.arrivalDateKey;
      }
    }

    if (batchConflicts.length > 0) {
      await ConflictModel.insertMany(
        batchConflicts.map((c) => ({
          runId,
          recordKey: c.recordKey,
          sourceId,
          identity: c.identity,
          variants: c.variants.map((v) => ({
            minPrice: v.minPrice,
            maxPrice: v.maxPrice,
            modalPrice: v.modalPrice,
            observedAt: startedAt,
            raw: v.raw,
          })),
          resolutionStatus: 'unresolved',
          detectedAt: startedAt,
        })),
        { ordered: false }
      );
    }

    const safeBatchSize = Math.max(1, Math.min(Number(batchSize) || 500, 1000));
    for (let i = 0; i < cleanRecords.length; i += safeBatchSize) {
      const chunk = cleanRecords.slice(i, i + safeBatchSize);
      const keys = chunk.map((r) => r.recordKey);
      const existingDocs = await PriceModel.find({ recordKey: { $in: keys } }).lean();
      const existingByKey = new Map(existingDocs.map((d) => [d.recordKey, d]));

      const ops = [];
      const dbConflicts = [];

      for (const rec of chunk) {
        const existing = existingByKey.get(rec.recordKey);
        const now = new Date();

        if (!existing) {
          ops.push({
            updateOne: {
              filter: { recordKey: rec.recordKey },
              update: {
                $setOnInsert: {
                  ...rec,
                  firstFetchedAt: now,
                  lastSeenAt: now,
                  lastUpdatedAt: now,
                  revision: 1,
                  revisionHistory: [],
                  hasConflict: false,
                  snapshotRunId: runId,
                  publishedAt: isCompleteCollection ? now : null,
                },
              },
              upsert: true,
            },
          });
          insertedRecords += 1;
          continue;
        }

        if (pricesEqual(existing, rec)) {
          ops.push({
            updateOne: {
              filter: { recordKey: rec.recordKey },
              update: { $set: { lastSeenAt: now } },
              timestamps: false,
            },
          });
          unchangedRecords += 1;
          continue;
        }

        if (allowVerifiedCorrection && isCompleteCollection) {
          const nextRev = (existing.revision || 1) + 1;
          ops.push({
            updateOne: {
              filter: { recordKey: rec.recordKey },
              update: {
                $set: {
                  minPrice: rec.minPrice,
                  maxPrice: rec.maxPrice,
                  modalPrice: rec.modalPrice,
                  originalMinPrice: rec.originalMinPrice,
                  originalMaxPrice: rec.originalMaxPrice,
                  originalModalPrice: rec.originalModalPrice,
                  sourceUnit: rec.sourceUnit,
                  displayUnit: rec.displayUnit,
                  conversionFactor: rec.conversionFactor,
                  priceUnit: rec.priceUnit,
                  unitVerified: rec.unitVerified,
                  unitVerificationSource: rec.unitVerificationSource,
                  unitConverted: rec.unitConverted,
                  raw: rec.raw,
                  lastSeenAt: now,
                  lastUpdatedAt: now,
                  revision: nextRev,
                  snapshotRunId: runId,
                },
                $push: {
                  revisionHistory: {
                    $each: [
                      {
                        revision: existing.revision || 1,
                        minPrice: existing.minPrice ?? null,
                        maxPrice: existing.maxPrice ?? null,
                        modalPrice: existing.modalPrice,
                        changedAt: now,
                        runId,
                        reason: 'verified_correction',
                      },
                    ],
                    $slice: -20,
                  },
                },
              },
            },
          });
          revisedRecords += 1;
        } else {
          ops.push({
            updateOne: {
              filter: { recordKey: rec.recordKey },
              update: { $set: { hasConflict: true, lastSeenAt: now } },
              timestamps: false,
            },
          });
          conflictCount += 1;
          dbConflicts.push({
            runId,
            recordKey: rec.recordKey,
            sourceId,
            identity: {
              state: rec.state,
              district: rec.district,
              market: rec.market,
              commodity: rec.commodity,
              variety: rec.variety,
              grade: rec.grade,
              arrivalDateKey: rec.arrivalDateKey,
            },
            variants: [
              {
                minPrice: existing.minPrice ?? null,
                maxPrice: existing.maxPrice ?? null,
                modalPrice: existing.modalPrice,
                observedAt: existing.lastUpdatedAt || existing.firstFetchedAt,
                raw: existing.raw,
              },
              {
                minPrice: rec.minPrice,
                maxPrice: rec.maxPrice,
                modalPrice: rec.modalPrice,
                observedAt: now,
                raw: rec.raw,
              },
            ],
            resolutionStatus: 'unresolved',
            detectedAt: now,
          });
        }
      }

      if (ops.length > 0) {
        await PriceModel.bulkWrite(ops, { ordered: false });
      }
      if (dbConflicts.length > 0) {
        await ConflictModel.insertMany(dbConflicts, { ordered: false });
      }
    }

    if (typeof verifyLockFn === 'function') {
      const stillOwner = await verifyLockFn();
      if (!stillOwner) {
        throw new Error('lease_lost_before_publication');
      }
    }

    const finishedAt = new Date();
    const finalStatus = isCompleteCollection ? 'complete' : 'partial';
    const shouldPublishSnapshot = Boolean(isCompleteCollection && cleanRecords.length > 0);

    if (shouldPublishSnapshot) {
      const publishedKeys = cleanRecords.map((r) => r.recordKey);
      for (let i = 0; i < publishedKeys.length; i += safeBatchSize) {
        const keySlice = publishedKeys.slice(i, i + safeBatchSize);
        await PriceModel.updateMany(
          { recordKey: { $in: keySlice }, publishedAt: null },
          { $set: { publishedAt: finishedAt, snapshotRunId: runId } },
          { timestamps: false }
        );
      }
    }

    await RunModel.updateOne(
      { runId },
      {
        $set: {
          finishedAt,
          validRecords: processed.stats.validCount,
          exactDuplicates: processed.stats.exactDuplicatesRemoved,
          conflicts: conflictCount,
          rejectedRecords: processed.stats.rejectedCount,
          insertedRecords,
          unchangedRecords,
          revisedRecords,
          latestSourceArrivalDate,
          status: finalStatus,
          isPublishedSnapshot: shouldPublishSnapshot,
          publishedAt: shouldPublishSnapshot ? finishedAt : null,
          failureReason:
            incompleteReason ||
            (isCompleteCollection && cleanRecords.length === 0 ? 'no_source_records' : null),
        },
      }
    );

    if (shouldPublishSnapshot) {
      await RunModel.updateMany(
        { sourceId, runId: { $ne: runId }, isPublishedSnapshot: true },
        { $set: { isPublishedSnapshot: false } }
      );
    }

    return {
      success: true,
      runId,
      status: finalStatus,
      isPublishedSnapshot: shouldPublishSnapshot,
      stats: {
        ...processed.stats,
        conflicts: conflictCount,
        insertedRecords,
        unchangedRecords,
        revisedRecords,
      },
      rejected: processed.rejected,
      unmappedCommodities: processed.unmappedCommodities,
    };
  } catch (error) {
    const finishedAt = new Date();
    const interrupted = insertedRecords > 0 || unchangedRecords > 0 || revisedRecords > 0;
    const failStatus = interrupted ? 'interrupted' : 'failed';

    await RunModel.updateOne(
      { runId },
      {
        $set: {
          finishedAt,
          insertedRecords,
          unchangedRecords,
          revisedRecords,
          conflicts: conflictCount,
          status: failStatus,
          isPublishedSnapshot: false,
          failureReason: error.message || 'Ingestion failed',
        },
      }
    ).catch(() => {});

    return {
      success: false,
      runId,
      status: failStatus,
      isPublishedSnapshot: false,
      error: error.message,
      stats: {
        insertedRecords,
        unchangedRecords,
        revisedRecords,
        conflicts: conflictCount,
      },
    };
  }
}

function encodeSyncCursor(payload) {
  return Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
}

function decodeSyncCursor(cursorStr) {
  if (!cursorStr || typeof cursorStr !== 'string') return null;
  try {
    const parsed = JSON.parse(Buffer.from(cursorStr, 'base64url').toString('utf8'));
    if (!parsed || typeof parsed !== 'object') return null;
    if (!parsed.updatedAt || !parsed.id) return null;
    const d = new Date(parsed.updatedAt);
    const w = parsed.watermark ? new Date(parsed.watermark) : null;
    if (Number.isNaN(d.getTime()) || (w && Number.isNaN(w.getTime()))) return null;
    if (!mongoose.Types.ObjectId.isValid(parsed.id)) return null;
    return {
      updatedAt: d,
      id: new mongoose.Types.ObjectId(parsed.id),
      watermark: w,
    };
  } catch {
    return null;
  }
}

/**
 * Deterministic incremental change query for Phase 9.8 mobile sync.
 * Uses opaque cursor + upper watermark + compound (updatedAt, _id) tie-breaking
 * so concurrent publications during pagination never cause missed or leaked rows.
 */
async function getIncrementalMarketChanges({
  cursor = null,
  sinceUpdatedAt = null,
  afterId = null,
  limit = 200,
  stateKey = 'tamil nadu',
  PriceModel = MarketPrice,
  RunModel = MarketCollectionRun,
} = {}) {
  const safeLimit = Math.max(1, Math.min(Number(limit) || 200, 500));
  const latestPublishedRun = await RunModel.findOne({
    sourceId: 'data.gov.in',
    status: 'complete',
    isPublishedSnapshot: true,
  })
    .sort({ publishedAt: -1 })
    .lean();

  let decoded = null;
  if (cursor) {
    decoded = decodeSyncCursor(cursor);
    if (!decoded) {
      return {
        success: true,
        resetRequired: true,
        resetReason: 'INVALID_CURSOR',
        records: [],
        invalidatedKeys: [],
        hasMore: false,
        nextCursor: null,
        snapshotRunId: latestPublishedRun?.runId || null,
        latestSourceArrivalDate: latestPublishedRun?.latestSourceArrivalDate || null,
        watermark: latestPublishedRun?.publishedAt
          ? new Date(latestPublishedRun.publishedAt).toISOString()
          : new Date().toISOString(),
        serverSyncTime: new Date().toISOString(),
      };
    }
  }

  const watermarkDate = decoded?.watermark
    ? decoded.watermark
    : latestPublishedRun?.publishedAt
    ? new Date(latestPublishedRun.publishedAt)
    : new Date();

  const query = {
    stateKey,
    publishedAt: { $ne: null, $lte: watermarkDate },
    updatedAt: { $lte: watermarkDate },
  };

  if (decoded) {
    query.$or = [
      { updatedAt: { $gt: decoded.updatedAt, $lte: watermarkDate } },
      { updatedAt: decoded.updatedAt, _id: { $gt: decoded.id } },
    ];
    delete query.updatedAt;
  } else if (sinceUpdatedAt) {
    const sinceDate = new Date(sinceUpdatedAt);
    if (Number.isNaN(sinceDate.getTime())) {
      return {
        success: true,
        resetRequired: true,
        resetReason: 'INVALID_SINCE_TIMESTAMP',
        records: [],
        invalidatedKeys: [],
        hasMore: false,
        nextCursor: null,
        snapshotRunId: latestPublishedRun?.runId || null,
        latestSourceArrivalDate: latestPublishedRun?.latestSourceArrivalDate || null,
        watermark: watermarkDate.toISOString(),
        serverSyncTime: new Date().toISOString(),
      };
    }
    if (afterId && mongoose.Types.ObjectId.isValid(afterId)) {
      const oid = new mongoose.Types.ObjectId(afterId);
      query.$or = [
        { updatedAt: { $gt: sinceDate, $lte: watermarkDate } },
        { updatedAt: sinceDate, _id: { $gt: oid } },
      ];
      delete query.updatedAt;
    } else {
      query.updatedAt = { $gt: sinceDate, $lte: watermarkDate };
    }
  }

  const [rows, totalPublishedRecords] = await Promise.all([
    PriceModel.find(query)
      .sort({ updatedAt: 1, _id: 1 })
      .limit(safeLimit + 1)
      .lean(),
    PriceModel.countDocuments({
      stateKey,
      publishedAt: { $ne: null },
      isInvalidated: { $ne: true },
    }),
  ]);

  const hasMore = rows.length > safeLimit;
  const pageRows = hasMore ? rows.slice(0, safeLimit) : rows;

  const activeRecords = [];
  const invalidatedKeys = [];
  for (const r of pageRows) {
    if (r.isInvalidated) {
      invalidatedKeys.push(r.recordKey);
    } else {
      activeRecords.push(r);
    }
  }

  const last = pageRows.length > 0 ? pageRows[pageRows.length - 1] : null;
  const nextCursorObj = last
    ? {
        updatedAt: last.updatedAt instanceof Date ? last.updatedAt.toISOString() : last.updatedAt,
        id: String(last._id),
        watermark: hasMore ? watermarkDate.toISOString() : null,
      }
    : null;

  return {
    success: true,
    resetRequired: false,
    records: activeRecords,
    invalidatedKeys,
    totalPublishedRecords,
    hasMore,
    nextCursor: nextCursorObj ? encodeSyncCursor(nextCursorObj) : cursor,
    nextCursorRaw: nextCursorObj,
    snapshotRunId: latestPublishedRun?.runId || null,
    latestSourceArrivalDate: latestPublishedRun?.latestSourceArrivalDate || null,
    watermark: watermarkDate.toISOString(),
    serverSyncTime: new Date().toISOString(),
  };
}

module.exports = {
  generateRunId,
  ingestNormalizedMarketData,
  getIncrementalMarketChanges,
  encodeSyncCursor,
  decodeSyncCursor,
};
