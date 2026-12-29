require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const mongoose = require('mongoose');
const MarketPrice = require('../models/MarketPrice');
const MarketCollectionRun = require('../models/MarketCollectionRun');
const govPriceService = require('../services/govPriceService');

(async () => {
  const uri = process.env.MONGO_URI || process.env.MONGODB_URI;
  await mongoose.connect(uri);
  const totalPublished = await MarketPrice.countDocuments({ publishedAt: { $ne: null } });
  const latestRun = await MarketCollectionRun.findOne().sort({ startedAt: -1 }).lean();
  const latestGlobal = await MarketPrice.find({ publishedAt: { $ne: null } })
    .sort({ arrivalDate: -1, publishedAt: -1 })
    .limit(3)
    .select('arrivalDateKey district market commodity modalPrice displayUnit')
    .lean();
  const erodeOnion = await MarketPrice.find({
    publishedAt: { $ne: null },
    districtKey: 'erode',
    commodityKey: 'onion',
  })
    .sort({ arrivalDate: -1 })
    .limit(5)
    .select('arrivalDateKey market modalPrice priceUnit firstFetchedAt publishedAt')
    .lean();

  let liveInfo = null;
  try {
    const live = await govPriceService.fetchAgmarknetRecords({
      state: 'Tamil Nadu',
      district: 'Erode',
      commodity: 'Onion',
      limit: 10,
      maxPages: 1,
    });
    const liveAll = await govPriceService.fetchAgmarknetRecords({
      state: 'Tamil Nadu',
      limit: 10,
      maxPages: 1,
    });
    liveInfo = {
      erodeOnion: {
        success: live.success,
        code: live.code || null,
        message: live.message || null,
        totalReported: live.totalReported ?? null,
        count: live.records?.length ?? 0,
        records: (live.records || []).slice(0, 5).map((r) => ({
          market: r.market,
          arrival_date: r.arrival_date,
          modal_price: r.modal_price,
        })),
      },
      tamilNaduSample: {
        success: liveAll.success,
        totalReported: liveAll.totalReported ?? null,
        records: (liveAll.records || []).slice(0, 5).map((r) => ({
          district: r.district,
          market: r.market,
          commodity: r.commodity,
          arrival_date: r.arrival_date,
          modal_price: r.modal_price,
        })),
      },
    };
  } catch (e) {
    liveInfo = { ok: false, error: e.message };
  }

  console.log(
    JSON.stringify(
      {
        env: {
          MARKET_SYNC_ENABLED: process.env.MARKET_SYNC_ENABLED ?? null,
          MARKET_SYNC_INTERVAL_HOURS: process.env.MARKET_SYNC_INTERVAL_HOURS ?? null,
          MARKET_SYNC_ON_STARTUP: process.env.MARKET_SYNC_ON_STARTUP ?? null,
          hasGovKey: Boolean(process.env.GOV_API_KEY),
        },
        db: mongoose.connection.name,
        totalPublished,
        latestRun: latestRun
          ? {
              runId: latestRun.runId,
              status: latestRun.status,
              startedAt: latestRun.startedAt,
              finishedAt: latestRun.finishedAt,
              insertedCount: latestRun.insertedCount,
              updatedCount: latestRun.updatedCount,
            }
          : null,
        latestGlobal,
        erodeOnion,
        liveInfo,
      },
      null,
      2
    )
  );
  await mongoose.disconnect();
})();
