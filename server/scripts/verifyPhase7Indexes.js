const path = require('path');
const dotenv = require('dotenv');
const mongoose = require('mongoose');

dotenv.config({ path: path.join(__dirname, '..', '.env') });

const FarmPlot = require('../models/FarmPlot');
const PhysicalPlot = require('../models/PhysicalPlot');

async function verifyIndexes() {
  const uri = process.env.MONGODB_URI || process.env.MONGO_URI;
  if (!uri) {
    throw new Error('Missing MONGODB_URI / MONGO_URI in server/.env');
  }

  await mongoose.connect(uri, { family: 4 });
  try {
    await Promise.all([FarmPlot.syncIndexes(), PhysicalPlot.syncIndexes()]);

    const [farmIndexes, plotIndexes] = await Promise.all([
      FarmPlot.collection.indexes(),
      PhysicalPlot.collection.indexes(),
    ]);

    const farmIdem = farmIndexes.find(
      (idx) =>
        idx.unique === true &&
        idx.key &&
        idx.key.userId === 1 &&
        idx.key.idempotencyKey === 1
    );
    const plotIdIdx = plotIndexes.find(
      (idx) => idx.unique === true && idx.key && idx.key.plotId === 1
    );
    const plotIdem = plotIndexes.find(
      (idx) =>
        idx.unique === true &&
        idx.key &&
        idx.key.userId === 1 &&
        idx.key.farmId === 1 &&
        idx.key.idempotencyKey === 1
    );

    if (!farmIdem) {
      throw new Error('Missing unique FarmPlot { userId: 1, idempotencyKey: 1 } index');
    }
    if (!plotIdIdx) {
      throw new Error('Missing unique PhysicalPlot { plotId: 1 } index');
    }
    if (!plotIdem) {
      throw new Error(
        'Missing unique PhysicalPlot { userId: 1, farmId: 1, idempotencyKey: 1 } index'
      );
    }

    console.log('PHASE_7_INDEXES_VERIFIED', {
      farmPlotIdempotencyIndex: farmIdem.name,
      physicalPlotIdIndex: plotIdIdx.name,
      physicalPlotIdempotencyIndex: plotIdem.name,
    });
  } finally {
    await mongoose.disconnect();
  }
}

verifyIndexes().catch((err) => {
  console.error('INDEX_VERIFICATION_FAILED:', err.message);
  process.exit(1);
});
