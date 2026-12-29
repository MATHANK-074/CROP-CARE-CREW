const express = require('express');
const auth = require('../middleware/auth');
const CropPrice = require('../models/CropPrice');
const MarketPrice = require('../models/MarketPrice');
const marketQueryService = require('../services/marketQueryService');
const { getIncrementalMarketChanges } = require('../services/marketIngestionService');
const {
  getMarketSyncStatus,
  runMarketSyncOnce,
  triggerBackgroundMarketRefreshIfStale,
} = require('../services/marketSchedulerService');

const router = express.Router();

// GET /api/market/status
router.get('/status', async (_req, res) => {
  try {
    const status = await getMarketSyncStatus();
    return res.json({ success: true, ...status });
  } catch (error) {
    console.error('Market status error:', error);
    return res.status(500).json({ success: false, message: 'Failed to load market status' });
  }
});

// POST /api/market/refresh
router.post('/refresh', async (req, res) => {
  try {
    const force = Boolean(req.body?.force);
    const result = await runMarketSyncOnce({
      trigger: 'manual_refresh',
      force,
    });
    const status = await getMarketSyncStatus();
    const inserted = Number(result?.insertedRecords || 0);
    const updated = Number(result?.updatedRecords || 0);
    const alreadyRunning = Boolean(
      result?.alreadyRunning || result?.inProgress || result?.reason === 'lock_held' || result?.reason === 'refresh_already_running'
    );
    const hasNewerData = !alreadyRunning && !result?.skipped && result?.success !== false && (inserted > 0 || updated > 0);
    const message = alreadyRunning
      ? 'Market price refresh already in progress. Showing latest published data.'
      : result?.skipped
        ? 'No newer market prices available. Showing latest published data.'
        : result?.success === false
          ? result?.message || 'Unable to reach market price provider. Showing latest published data.'
          : hasNewerData
            ? 'Market prices updated with the latest available rates.'
            : 'No newer market prices available. Showing latest published data.';

    return res.json({
      success: result?.success !== false,
      skipped: Boolean(result?.skipped),
      inProgress: alreadyRunning,
      alreadyRunning,
      reason: result?.reason || null,
      hasNewerData,
      insertedRecords: inserted,
      updatedRecords: updated,
      message,
      latestSourceMarketDate: status.latestSourceMarketDate,
      lastSuccessfulAt: status.lastSuccessfulAt,
      lastCheckedAt: status.lastCheckedAt,
      status,
    });
  } catch (error) {
    console.error('Market refresh error:', error);
    return res.status(500).json({
      success: false,
      hasNewerData: false,
      message: 'Unable to refresh market prices. Showing the last published price.',
    });
  }
});

// GET /api/market/sync?cursor=...&limit=200&state=Tamil%20Nadu
router.get('/sync', async (req, res) => {
  try {
    triggerBackgroundMarketRefreshIfStale('sync_request');
    const { cursor, sinceUpdatedAt, afterId, limit = 200, state = 'Tamil Nadu' } = req.query;
    const stateKey = String(state || 'Tamil Nadu').trim().toLowerCase();
    const result = await getIncrementalMarketChanges({
      cursor: cursor ? String(cursor) : null,
      sinceUpdatedAt: sinceUpdatedAt ? String(sinceUpdatedAt) : null,
      afterId: afterId ? String(afterId) : null,
      limit: Number(limit) || 200,
      stateKey,
    });
    return res.json({
      ...result,
      records: (result.records || []).map((r) => ({
        recordKey: r.recordKey,
        sourceId: r.sourceId,
        sourceAttribution: r.sourceName || 'Data.gov.in AGMARKNET',
        resourceId: r.resourceId,
        productCategory: r.productCategory,
        marketPriceType: r.marketPriceType,
        state: r.state,
        district: r.district,
        districtKey: r.districtKey,
        market: r.market,
        marketKey: r.marketKey,
        commodity: r.commodity,
        commodityKey: r.commodityKey,
        cropId: r.cropId || null,
        variety: r.variety || '',
        varietyKey: r.varietyKey || '',
        grade: r.grade || '',
        minPrice: r.minPrice ?? null,
        maxPrice: r.maxPrice ?? null,
        modalPrice: r.modalPrice,
        originalMinPrice: r.originalMinPrice ?? r.minPrice ?? null,
        originalMaxPrice: r.originalMaxPrice ?? r.maxPrice ?? null,
        originalModalPrice: r.originalModalPrice ?? r.modalPrice,
        sourceUnit: r.sourceUnit || 'unverified',
        displayUnit: r.displayUnit || r.priceUnit || 'unverified',
        conversionFactor: r.conversionFactor ?? null,
        priceUnit: r.priceUnit || 'unverified',
        unitVerified: Boolean(r.unitVerified),
        unitVerificationSource: r.unitVerificationSource || null,
        unitConverted: Boolean(r.unitConverted),
        arrivalDate: r.arrivalDateKey,
        arrivalDateRaw: r.arrivalDateRaw,
        fetchedAt: r.firstFetchedAt || r.createdAt || null,
        publishedAt: r.publishedAt || null,
        revision: r.revision || 1,
        snapshotRunId: r.snapshotRunId,
        hasConflict: Boolean(r.hasConflict),
      })),
    });
  } catch (error) {
    console.error('Market sync endpoint error:', error);
    return res.status(500).json({ success: false, message: 'Failed to load incremental market changes' });
  }
});

// GET /api/market/overview
router.get('/overview', async (_req, res) => {
  try {
    triggerBackgroundMarketRefreshIfStale('overview_request');
    const overview = await marketQueryService.getMarketOverview();
    return res.json(overview);
  } catch (error) {
    console.error('Market overview error:', error);
    return res.status(500).json({ success: false, message: 'Failed to load market overview' });
  }
});

// GET /api/market/directory?district=Erode
router.get('/directory', async (req, res) => {
  try {
    const dir = await marketQueryService.getDistrictAndMarketDirectory({
      district: req.query.district,
    });
    return res.json(dir);
  } catch (error) {
    console.error('Market directory error:', error);
    return res.status(500).json({ success: false, message: 'Failed to load market directory' });
  }
});

// GET /api/market/commodities
router.get('/commodities', async (_req, res) => {
  try {
    const summary = await marketQueryService.getCommodityCatalogSummary();
    return res.json(summary);
  } catch (error) {
    console.error('Market commodities error:', error);
    return res.status(500).json({ success: false, message: 'Failed to load commodity catalog' });
  }
});

// GET /api/market/records
router.get('/records', async (req, res) => {
  try {
    triggerBackgroundMarketRefreshIfStale('records_request');
    const result = await marketQueryService.queryMarketPrices(req.query || {});
    return res.json(result);
  } catch (error) {
    console.error('Market records error:', error);
    return res.status(500).json({ success: false, message: 'Failed to query market records' });
  }
});

// GET /api/market/my-crops?farmId=...
router.get('/my-crops', auth, async (req, res) => {
  try {
    const userId = req.user && (req.user.id || req.user._id);
    const farmId = req.query.farmId;
    const result = await marketQueryService.getPersonalizedFarmerMarketPrices({ userId, farmId });
    if (!result.success) {
      const status = result.code === 'FARM_NOT_FOUND_OR_FORBIDDEN' ? 403 : 400;
      return res.status(status).json(result);
    }
    return res.json(result);
  } catch (error) {
    console.error('Personalized market prices error:', error);
    return res.status(500).json({ success: false, message: 'Failed to load personalized crop prices' });
  }
});

// GET /api/market/compare
router.get('/compare', async (req, res) => {
  try {
    const result = await marketQueryService.compareMarkets({
      ...req.query,
      discloseDateDifference: req.query.discloseDateDifference === 'true',
    });
    if (!result.success) {
      return res.status(400).json(result);
    }
    return res.json(result);
  } catch (error) {
    console.error('Market compare error:', error);
    return res.status(500).json({ success: false, message: 'Failed to compare market prices' });
  }
});

// GET /api/market/history
router.get('/history', async (req, res) => {
  try {
    const result = await marketQueryService.getHistoricalPrices(req.query || {});
    if (!result.success) {
      return res.status(400).json(result);
    }
    return res.json(result);
  } catch (error) {
    console.error('Market history error:', error);
    return res.status(500).json({ success: false, message: 'Failed to load historical prices' });
  }
});

// POST /api/market/selling-estimate
router.post('/selling-estimate', auth, async (req, res) => {
  try {
    const result = marketQueryService.calculateSellingEstimate(req.body || {});
    if (!result.success) {
      const status = result.disabled ? 422 : 400;
      return res.status(status).json(result);
    }
    return res.json(result);
  } catch (error) {
    console.error('Selling estimate error:', error);
    return res.status(500).json({ success: false, message: 'Failed to compute selling estimate' });
  }
});

// Legacy-compatible GET /api/market/prices?commodities=Onion,Tomato&district=Erode
// Reads exclusively from published MongoDB records (never triggers live government API per user request).
router.get('/prices', async (req, res) => {
  try {
    const { commodities = '', district = '', state = 'Tamil Nadu' } = req.query;
    if (!commodities) {
      return res.status(400).json({ message: 'commodities query param required' });
    }

    const commodityList = String(commodities)
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const hasPublished = await MarketPrice.exists({ publishedAt: { $ne: null } });

    const results = await Promise.all(
      commodityList.map(async (commodity) => {
        if (hasPublished) {
          const q = await marketQueryService.queryMarketPrices({
            state,
            district,
            commodity,
            limit: 1,
          });
          if (q.records && q.records.length > 0) {
            const rec = q.records[0];
            return {
              commodity,
              status: 'published',
              price: rec.modalPrice,
              rawModalPrice: rec.modalPrice,
              minPrice: rec.minPrice,
              maxPrice: rec.maxPrice,
              priceUnit: rec.priceUnit,
              unitVerified: rec.unitVerified,
              marketLocation: `${rec.market}, ${rec.district}, ${rec.state}`,
              trend: 'stable',
              change: 0,
              isCached: true,
              isOldData: rec.freshnessStatus === 'stale',
              arrivalDate: rec.arrivalDate,
              fetchedAt: rec.fetchedAt,
              publishedAt: rec.publishedAt,
              source: rec.sourceId,
            };
          }
        }

        const legacy = await CropPrice.findOne({
          crop_name: commodity.toLowerCase(),
          ...(district ? { city: new RegExp(marketQueryService.escapeRegex(district), 'i') } : {}),
        })
          .sort({ date: -1 })
          .lean();

        if (legacy) {
          return {
            commodity,
            status: 'legacy_cached',
            price: legacy.price,
            rawModalPrice: legacy.price,
            priceUnit: 'unverified',
            unitVerified: false,
            marketLocation: `${legacy.market || ''}, ${legacy.city || ''}, ${legacy.state || ''}`.replace(/^,\s*/, ''),
            trend: 'stable',
            isCached: true,
            isOldData: true,
            arrivalDate: legacy.date ? new Date(legacy.date).toISOString().split('T')[0] : null,
            source: 'legacy_crop_price',
          };
        }

        return {
          commodity,
          status: 'unavailable',
          price: null,
          priceUnit: 'unverified',
          unitVerified: false,
          marketLocation: 'Data unavailable',
          trend: 'stable',
          source: 'unavailable',
        };
      })
    );

    return res.json({
      results,
      source: hasPublished ? 'mongodb_published' : 'legacy_database',
      priceUnit: 'unverified',
      unitVerified: false,
    });
  } catch (error) {
    console.error('Market prices error:', error);
    return res.status(500).json({ message: 'Server error', error: error.message });
  }
});

module.exports = router;
