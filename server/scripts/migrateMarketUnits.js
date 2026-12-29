require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const mongoose = require('mongoose');
const MarketPrice = require('../models/MarketPrice');
const MarketCollectionRun = require('../models/MarketCollectionRun');
const { applyUnitConversionToRecord } = require('../services/marketUnitRegistry');

async function migrateMarketUnits({ dryRun = false, batchSize = 500 } = {}) {
  const cursor = MarketPrice.find({}).lean().cursor();

  let scanned = 0;
  let verifiedCount = 0;
  let unverifiedCount = 0;
  let updatedCount = 0;
  let unchangedCount = 0;
  let ops = [];

  const flush = async () => {
    if (ops.length === 0) return;
    if (!dryRun) {
      await MarketPrice.bulkWrite(ops, { ordered: false });
    }
    ops = [];
  };

  for await (const doc of cursor) {
    scanned += 1;
    const next = applyUnitConversionToRecord(doc);
    if (next.unitVerified) verifiedCount += 1;
    else unverifiedCount += 1;

    const changed =
      doc.minPrice !== next.minPrice ||
      doc.maxPrice !== next.maxPrice ||
      doc.modalPrice !== next.modalPrice ||
      (doc.originalMinPrice ?? null) !== (next.originalMinPrice ?? null) ||
      (doc.originalMaxPrice ?? null) !== (next.originalMaxPrice ?? null) ||
      (doc.originalModalPrice ?? null) !== (next.originalModalPrice ?? null) ||
      doc.sourceUnit !== next.sourceUnit ||
      doc.displayUnit !== next.displayUnit ||
      (doc.conversionFactor ?? null) !== (next.conversionFactor ?? null) ||
      doc.priceUnit !== next.priceUnit ||
      Boolean(doc.unitVerified) !== Boolean(next.unitVerified) ||
      (doc.unitVerificationSource ?? null) !== (next.unitVerificationSource ?? null) ||
      Boolean(doc.unitConverted) !== Boolean(next.unitConverted);

    if (!changed) {
      unchangedCount += 1;
      continue;
    }

    updatedCount += 1;
    ops.push({
      updateOne: {
        filter: { _id: doc._id },
        update: {
          $set: {
            minPrice: next.minPrice,
            maxPrice: next.maxPrice,
            modalPrice: next.modalPrice,
            originalMinPrice: next.originalMinPrice,
            originalMaxPrice: next.originalMaxPrice,
            originalModalPrice: next.originalModalPrice,
            sourceUnit: next.sourceUnit,
            displayUnit: next.displayUnit,
            conversionFactor: next.conversionFactor,
            priceUnit: next.priceUnit,
            unitVerified: next.unitVerified,
            unitVerificationSource: next.unitVerificationSource,
            unitConverted: next.unitConverted,
            updatedAt: new Date(),
          },
        },
      },
    });

    if (ops.length >= batchSize) {
      await flush();
    }
  }

  await flush();

  if (!dryRun && updatedCount > 0) {
    const syncAdvanceAt = new Date();
    await MarketCollectionRun.findOneAndUpdate(
      { sourceId: 'data.gov.in', status: 'complete', isPublishedSnapshot: true },
      { $set: { publishedAt: syncAdvanceAt } },
      { sort: { publishedAt: -1 } }
    );
  }

  return {
    dryRun,
    scanned,
    verifiedCount,
    unverifiedCount,
    updatedCount,
    unchangedCount,
  };
}

if (require.main === module) {
  const dryRun = process.argv.includes('--dry-run');
  const mongoUri = process.env.MONGO_URI || process.env.MONGODB_URI;
  if (!mongoUri) {
    console.error('Missing MONGO_URI / MONGODB_URI in server/.env');
    process.exit(1);
  }

  mongoose
    .connect(mongoUri)
    .then(async () => {
      console.log(`Connected to DB: ${mongoose.connection.name}`);
      const summary = await migrateMarketUnits({ dryRun });
      console.log('Migration summary:', JSON.stringify(summary));

      // Run a second pass check in dry-run to prove idempotency
      if (!dryRun) {
        const secondPass = await migrateMarketUnits({ dryRun: true });
        console.log('Idempotency check (pass 2):', JSON.stringify(secondPass));
      }

      const sampleOnion = await MarketPrice.findOne({ commodityKey: 'onion', districtKey: 'erode' })
        .select('commodity district market minPrice maxPrice modalPrice originalMinPrice originalMaxPrice originalModalPrice sourceUnit displayUnit priceUnit conversionFactor unitVerified unitConverted')
        .lean();
      const sampleCoconut = await MarketPrice.findOne({ commodityKey: 'coconut' })
        .select('commodity district market minPrice maxPrice modalPrice originalMinPrice originalMaxPrice originalModalPrice sourceUnit displayUnit priceUnit conversionFactor unitVerified unitConverted')
        .lean();
      console.log('Sample Onion (Erode):', JSON.stringify(sampleOnion));
      console.log('Sample Coconut (protected):', JSON.stringify(sampleCoconut));
      await mongoose.disconnect();
    })
    .catch((err) => {
      console.error('Migration failed:', err);
      process.exit(1);
    });
}

module.exports = { migrateMarketUnits };
