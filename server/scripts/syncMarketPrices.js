const path = require('path');
const dotenv = require('dotenv');
const mongoose = require('mongoose');

dotenv.config({ path: path.join(__dirname, '..', '.env') });

const govPriceService = require('../services/govPriceService');
const { runMarketSyncOnce, getMarketSyncStatus } = require('../services/marketSchedulerService');

async function main() {
  const force = process.argv.includes('--force');
  const mongoUri = process.env.MONGODB_URI || process.env.MONGO_URI;

  if (!mongoUri) {
    console.error('ERROR: MONGO_URI / MONGODB_URI is not configured.');
    process.exit(1);
  }
  if (!govPriceService.getApiKey()) {
    console.error('ERROR: GOV_API_KEY is not configured in server/.env.');
    process.exit(1);
  }

  await mongoose.connect(mongoUri, { family: 4 });
  try {
    const result = await runMarketSyncOnce({
      trigger: 'manual_cli',
      force,
    });
    const status = await getMarketSyncStatus();
    console.log('Manual market sync result:', JSON.stringify({
      success: result.success,
      skipped: result.skipped,
      reason: result.reason || null,
      status: result.status || null,
      runId: result.runId || null,
      isPublishedSnapshot: result.isPublishedSnapshot ?? null,
      stats: result.stats || null,
      freshnessStatus: status.freshnessStatus,
      latestSourceMarketDate: status.latestSourceMarketDate,
    }, null, 2));
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((err) => {
  console.error('Manual market sync failed:', err.message);
  process.exit(1);
});
