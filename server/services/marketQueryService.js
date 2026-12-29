const MarketPrice = require('../models/MarketPrice');
const MarketCollectionRun = require('../models/MarketCollectionRun');
const FarmPlot = require('../models/FarmPlot');
const CultivationCycle = require('../models/CultivationCycle');
const {
  VERIFIED_COMMODITY_MAP,
  normalizeText,
  normalizeDistrict,
  toMatchingKey,
} = require('./marketNormalizationService');

const ALLOWED_SORT_FIELDS = new Set([
  'arrivalDateKey',
  'modalPrice',
  'minPrice',
  'maxPrice',
  'commodity',
  'district',
  'market',
]);

const FUTURE_UNAVAILABLE_CATEGORIES = new Set([
  'egg',
  'poultry_broiler',
  'poultry_country',
  'dairy_milk',
  'livestock',
]);

function escapeRegex(input) {
  return String(input || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function getKolkataDateKey(dateInput = new Date()) {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(dateInput);
  } catch {
    return new Date(dateInput).toISOString().slice(0, 10);
  }
}

function computeFreshnessDetails({ arrivalDateKey, latestPublishedRun, now = new Date() }) {
  const dateStr = arrivalDateKey || latestPublishedRun?.latestSourceArrivalDate || null;
  if (!dateStr) {
    return { freshnessStatus: 'unavailable', freshnessCategory: 'unavailable', ageDays: null };
  }
  if (latestPublishedRun && latestPublishedRun.status === 'partial') {
    return { freshnessStatus: 'incomplete', freshnessCategory: 'older', ageDays: null };
  }

  const todayKey = getKolkataDateKey(now);
  const arrivalMs = Date.parse(`${dateStr}T00:00:00.000Z`);
  const todayMs = Date.parse(`${todayKey}T00:00:00.000Z`);
  if (!Number.isFinite(arrivalMs) || !Number.isFinite(todayMs)) {
    return { freshnessStatus: 'stale', freshnessCategory: 'older', ageDays: null };
  }

  const ageDays = Math.max(0, Math.round((todayMs - arrivalMs) / 86_400_000));
  const freshnessCategory =
    ageDays === 0 ? 'today' : ageDays === 1 ? 'yesterday' : ageDays === 2 ? 'two_days_old' : 'older';
  const freshnessStatus = ageDays <= 1 ? 'latest_available' : 'stale';
  return { freshnessStatus, freshnessCategory, ageDays };
}

function computeFreshnessStatus({ arrivalDateKey, latestPublishedRun }) {
  return computeFreshnessDetails({ arrivalDateKey, latestPublishedRun }).freshnessStatus;
}

function formatPriceMetadata(doc, latestPublishedRun) {
  const commodityMeta = VERIFIED_COMMODITY_MAP.get(doc.commodityKey);
  const freshness = computeFreshnessDetails({
    arrivalDateKey: doc.arrivalDateKey,
    latestPublishedRun,
  });
  return {
    recordKey: doc.recordKey,
    sourceId: doc.sourceId,
    sourceAttribution: doc.sourceName || 'Data.gov.in AGMARKNET',
    resourceId: doc.resourceId,
    productCategory: doc.productCategory,
    marketPriceType: doc.marketPriceType,
    state: doc.state,
    district: doc.district,
    market: doc.market,
    commodity: doc.commodity,
    commodityTa: commodityMeta?.displayNameTa || null,
    cropId: doc.cropId || null,
    variety: doc.variety || '',
    grade: doc.grade || '',
    minPrice: doc.minPrice ?? null,
    maxPrice: doc.maxPrice ?? null,
    modalPrice: doc.modalPrice,
    originalMinPrice: doc.originalMinPrice ?? doc.minPrice ?? null,
    originalMaxPrice: doc.originalMaxPrice ?? doc.maxPrice ?? null,
    originalModalPrice: doc.originalModalPrice ?? doc.modalPrice,
    sourceUnit: doc.sourceUnit || 'unverified',
    displayUnit: doc.displayUnit || doc.priceUnit || 'unverified',
    conversionFactor: doc.conversionFactor ?? null,
    priceUnit: doc.priceUnit || 'unverified',
    unitVerified: Boolean(doc.unitVerified),
    unitVerificationSource: doc.unitVerificationSource || null,
    unitConverted: Boolean(doc.unitConverted),
    arrivalDate: doc.arrivalDateKey,
    arrivalDateRaw: doc.arrivalDateRaw,
    fetchedAt: doc.firstFetchedAt || doc.createdAt || null,
    publishedAt: doc.publishedAt || null,
    lastCheckedAt: latestPublishedRun?.finishedAt || latestPublishedRun?.publishedAt || doc.publishedAt || null,
    snapshotRunId: doc.snapshotRunId || latestPublishedRun?.runId || null,
    revision: doc.revision || 1,
    hasConflict: Boolean(doc.hasConflict),
    freshnessStatus: freshness.freshnessStatus,
    freshnessCategory: freshness.freshnessCategory,
    ageDays: freshness.ageDays,
  };
}

async function getLatestPublishedRun(RunModel = MarketCollectionRun, sourceId = 'data.gov.in') {
  return RunModel.findOne({ sourceId, status: 'complete', isPublishedSnapshot: true })
    .sort({ publishedAt: -1 })
    .lean();
}

async function queryMarketPrices(params = {}, models = {}) {
  const PriceModel = models.MarketPrice || MarketPrice;
  const RunModel = models.MarketCollectionRun || MarketCollectionRun;

  const {
    state = 'Tamil Nadu',
    district,
    market,
    commodity,
    cropId,
    variety,
    grade,
    productCategory = 'crop',
    marketPriceType,
    sourceId,
    arrivalDate,
    latestDays,
    priceUnit,
    search,
    page = 1,
    limit = 25,
    sortBy = 'arrivalDateKey',
    sortOrder = 'desc',
  } = params;

  if (FUTURE_UNAVAILABLE_CATEGORIES.has(String(productCategory))) {
    return {
      success: true,
      records: [],
      total: 0,
      page: 1,
      limit: 25,
      productCategory,
      availabilityStatus: 'source_unavailable',
      message: `Verified market price source for '${productCategory}' is not yet integrated.`,
    };
  }

  const latestPublishedRun = await getLatestPublishedRun(RunModel);
  const query = {
    publishedAt: { $ne: null },
    stateKey: toMatchingKey(state || 'Tamil Nadu'),
  };

  if (district) query.districtKey = normalizeDistrict(district).districtKey;
  if (market) query.marketKey = toMatchingKey(market);
  if (commodity) query.commodityKey = toMatchingKey(commodity);
  if (cropId) query.cropId = toMatchingKey(cropId);
  if (variety) query.varietyKey = toMatchingKey(variety);
  if (grade) query.grade = normalizeText(grade);
  if (productCategory) query.productCategory = String(productCategory);
  if (marketPriceType) query.marketPriceType = String(marketPriceType);
  if (sourceId) query.sourceId = String(sourceId);
  if (arrivalDate) query.arrivalDateKey = normalizeText(arrivalDate);
  if (latestDays && Number(latestDays) > 0 && latestPublishedRun?.latestSourceArrivalDate) {
    const anchor = new Date(`${latestPublishedRun.latestSourceArrivalDate}T00:00:00.000Z`);
    if (!Number.isNaN(anchor.getTime())) {
      anchor.setUTCDate(anchor.getUTCDate() - Math.min(Number(latestDays), 90));
      query.arrivalDateKey = { $gte: anchor.toISOString().slice(0, 10) };
    }
  }
  if (priceUnit) query.priceUnit = String(priceUnit);

  if (search && normalizeText(search)) {
    const rx = new RegExp(escapeRegex(normalizeText(search)), 'i');
    query.$or = [
      { commodity: rx },
      { market: rx },
      { district: rx },
      { variety: rx },
    ];
  }

  const safeLimit = Math.max(1, Math.min(Number(limit) || 25, 500));
  const safePage = Math.max(1, Number(page) || 1);
  const safeSortField = ALLOWED_SORT_FIELDS.has(sortBy) ? sortBy : 'arrivalDateKey';
  const safeSortDir = String(sortOrder).toLowerCase() === 'asc' ? 1 : -1;

  const findQuery = PriceModel.find(query)
    .select('-raw -revisionHistory')
    .sort({ [safeSortField]: safeSortDir, _id: 1 })
    .skip((safePage - 1) * safeLimit)
    .limit(safeLimit);
  if (typeof findQuery.allowDiskUse === 'function') {
    findQuery.allowDiskUse(true);
  }

  const [total, rows] = await Promise.all([
    PriceModel.countDocuments(query),
    findQuery.lean(),
  ]);

  return {
    success: true,
    records: rows.map((r) => formatPriceMetadata(r, latestPublishedRun)),
    total,
    page: safePage,
    limit: safeLimit,
    totalPages: Math.ceil(total / safeLimit),
    availabilityStatus: rows.length > 0 ? 'available' : 'no_matching_records',
    snapshotRunId: latestPublishedRun?.runId || null,
    serverSyncWatermark: latestPublishedRun?.publishedAt
      ? new Date(latestPublishedRun.publishedAt).toISOString()
      : null,
    latestSourceArrivalDate: latestPublishedRun?.latestSourceArrivalDate || null,
  };
}

async function getMarketOverview(models = {}) {
  const PriceModel = models.MarketPrice || MarketPrice;
  const RunModel = models.MarketCollectionRun || MarketCollectionRun;
  const latestPublishedRun = await getLatestPublishedRun(RunModel);

  const publishedFilter = { publishedAt: { $ne: null }, stateKey: 'tamil nadu' };
  const [districts, markets, commodities, categories, unmapped] = await Promise.all([
    PriceModel.distinct('district', publishedFilter),
    PriceModel.distinct('market', publishedFilter),
    PriceModel.distinct('commodity', publishedFilter),
    PriceModel.distinct('productCategory', publishedFilter),
    PriceModel.distinct('commodity', { ...publishedFilter, commodityMappingStatus: 'unmapped' }),
  ]);

  return {
    success: true,
    sourceAttribution: 'Data.gov.in AGMARKNET (9ef84268-d588-465a-a308-a864a43d0070)',
    latestPublishedSnapshotId: latestPublishedRun?.runId || null,
    latestSourceArrivalDate: latestPublishedRun?.latestSourceArrivalDate || null,
    lastSuccessfulSyncAt: latestPublishedRun?.publishedAt || null,
    freshnessStatus: computeFreshnessStatus({ latestPublishedRun }),
    availableDistricts: districts.sort(),
    availableMarketsCount: markets.length,
    availableCommoditiesCount: commodities.length,
    availableProductCategories: categories,
    unmappedCommoditiesCount: unmapped.length,
    unavailableCategories: Array.from(FUTURE_UNAVAILABLE_CATEGORIES),
  };
}

async function getDistrictAndMarketDirectory(params = {}, models = {}) {
  const PriceModel = models.MarketPrice || MarketPrice;
  const filter = { publishedAt: { $ne: null }, stateKey: 'tamil nadu' };
  if (params.district) {
    filter.districtKey = normalizeDistrict(params.district).districtKey;
  }

  const rows = await PriceModel.aggregate([
    { $match: filter },
    {
      $group: {
        _id: { district: '$district', districtKey: '$districtKey' },
        markets: { $addToSet: '$market' },
        commoditiesCount: { $addToSet: '$commodityKey' },
      },
    },
    { $sort: { '_id.district': 1 } },
  ]);

  return {
    success: true,
    coordinatesAvailable: false,
    distanceAvailable: false,
    note: 'District-wise discovery only; market coordinates and travel distances are not available.',
    districts: rows.map((r) => ({
      district: r._id.district,
      districtKey: r._id.districtKey,
      markets: r.markets.sort(),
      marketCount: r.markets.length,
      commodityCount: r.commoditiesCount.length,
    })),
  };
}

async function getCommodityCatalogSummary(models = {}) {
  const PriceModel = models.MarketPrice || MarketPrice;
  const rows = await PriceModel.aggregate([
    { $match: { publishedAt: { $ne: null }, stateKey: 'tamil nadu' } },
    {
      $group: {
        _id: {
          commodityKey: '$commodityKey',
          commodity: '$commodity',
          cropId: '$cropId',
          status: '$commodityMappingStatus',
        },
        marketCount: { $addToSet: '$marketKey' },
      },
    },
    { $sort: { '_id.commodity': 1 } },
  ]);

  const mapped = [];
  const unmapped = [];
  for (const r of rows) {
    const meta = VERIFIED_COMMODITY_MAP.get(r._id.commodityKey);
    const entry = {
      commodity: r._id.commodity,
      commodityKey: r._id.commodityKey,
      commodityTa: meta?.displayNameTa || null,
      cropId: r._id.cropId || null,
      mappingStatus: r._id.status,
      marketCount: r.marketCount.length,
    };
    if (r._id.status === 'mapped') mapped.push(entry);
    else unmapped.push(entry);
  }

  return {
    success: true,
    totalDistinctCommodities: rows.length,
    mappedCount: mapped.length,
    unmappedCount: unmapped.length,
    mapped,
    unmapped,
  };
}

async function getPersonalizedFarmerMarketPrices({ userId, farmId }, models = {}) {
  const FarmModel = models.FarmPlot || FarmPlot;
  const CycleModel = models.CultivationCycle || CultivationCycle;
  const PriceModel = models.MarketPrice || MarketPrice;
  const RunModel = models.MarketCollectionRun || MarketCollectionRun;

  if (!userId || !farmId) {
    return { success: false, code: 'BAD_REQUEST', message: 'userId and farmId are required' };
  }

  const farm = await FarmModel.findOne({
    farmId: String(farmId),
    userId,
    isArchived: { $ne: true },
  }).lean();

  if (!farm) {
    return {
      success: false,
      code: 'FARM_NOT_FOUND_OR_FORBIDDEN',
      message: 'Selected farm not found or not owned by user',
    };
  }

  const rawDistrict = farm.administrativeLocation?.districtName || farm.district || '';
  const { districtNormalized, districtKey } = normalizeDistrict(rawDistrict);

  const activeCycles = await CycleModel.find({
    farmId: farm.farmId,
    userId,
    status: { $in: ['active', 'harvesting'] },
  }).lean();

  const latestPublishedRun = await getLatestPublishedRun(RunModel);

  const cropResults = await Promise.all(
    activeCycles.map(async (cycle) => {
      const cropKey = toMatchingKey(cycle.cropName);
      const verified = VERIFIED_COMMODITY_MAP.get(cropKey);
      const matchQuery = {
        publishedAt: { $ne: null },
        stateKey: 'tamil nadu',
        ...(districtKey ? { districtKey } : {}),
        ...(verified ? { cropId: verified.cropId } : { commodityKey: cropKey }),
      };

      const matches = await PriceModel.find(matchQuery)
        .sort({ arrivalDateKey: -1, modalPrice: -1 })
        .limit(10)
        .lean();

      if (matches.length === 0) {
        return {
          cycleId: cycle.cycleId,
          cropName: cycle.cropName,
          cropId: verified?.cropId || null,
          status: 'unavailable',
          reason: districtKey
            ? `No published market observations for ${cycle.cropName} in ${districtNormalized}`
            : `Farm district is not recorded and no matched observations found`,
          observations: [],
        };
      }

      return {
        cycleId: cycle.cycleId,
        cropName: cycle.cropName,
        cropId: verified?.cropId || null,
        status: 'available',
        observations: matches.map((m) => formatPriceMetadata(m, latestPublishedRun)),
      };
    })
  );

  return {
    success: true,
    farm: {
      farmId: farm.farmId,
      name: farm.name,
      district: districtNormalized || null,
    },
    activeCropsCount: activeCycles.length,
    crops: cropResults,
    latestSourceArrivalDate: latestPublishedRun?.latestSourceArrivalDate || null,
  };
}

async function compareMarkets(params = {}, models = {}) {
  const PriceModel = models.MarketPrice || MarketPrice;
  const RunModel = models.MarketCollectionRun || MarketCollectionRun;
  const { commodity, cropId, variety = '', grade = '', arrivalDate, discloseDateDifference = false } = params;

  if (!commodity && !cropId) {
    return { success: false, code: 'COMMODITY_REQUIRED', message: 'commodity or cropId is required for comparison' };
  }

  const query = {
    publishedAt: { $ne: null },
    stateKey: 'tamil nadu',
  };
  if (commodity) query.commodityKey = toMatchingKey(commodity);
  if (cropId) query.cropId = toMatchingKey(cropId);
  if (variety) query.varietyKey = toMatchingKey(variety);
  if (grade) query.grade = normalizeText(grade);
  if (arrivalDate) query.arrivalDateKey = normalizeText(arrivalDate);

  const rows = await PriceModel.find(query).sort({ arrivalDateKey: -1, modalPrice: -1 }).limit(100).lean();
  if (rows.length === 0) {
    return { success: true, compatible: true, observations: [], message: 'No matching observations found' };
  }

  const varieties = new Set(rows.map((r) => r.varietyKey));
  const grades = new Set(rows.map((r) => r.grade));
  const units = new Set(rows.map((r) => r.priceUnit));
  const priceTypes = new Set(rows.map((r) => r.marketPriceType));
  const dates = new Set(rows.map((r) => r.arrivalDateKey));

  if (varieties.size > 1 || grades.size > 1 || units.size > 1 || priceTypes.size > 1 || (dates.size > 1 && !discloseDateDifference)) {
    return {
      success: false,
      code: 'INCOMPATIBLE_COMPARISON',
      message: 'Records differ in variety, grade, priceUnit, marketPriceType, or arrivalDate. Filter specifically to compare.',
      dimensions: {
        varieties: Array.from(varieties),
        grades: Array.from(grades),
        units: Array.from(units),
        priceTypes: Array.from(priceTypes),
        dates: Array.from(dates),
      },
    };
  }

  const latestPublishedRun = await getLatestPublishedRun(RunModel);
  const formatted = rows.map((r) => formatPriceMetadata(r, latestPublishedRun));
  const allVerifiedUnits = rows.every((r) => r.unitVerified === true && r.priceUnit !== 'unverified');

  return {
    success: true,
    compatible: true,
    comparisonLimited: !allVerifiedUnits,
    limitationReason: allVerifiedUnits ? null : 'UNVERIFIED_PRICE_UNIT',
    referencePriceField: 'modalPrice',
    disclaimer: 'Modal price is a historical observation, not a guaranteed selling price.',
    observations: formatted,
  };
}

async function getHistoricalPrices(params = {}, models = {}) {
  const PriceModel = models.MarketPrice || MarketPrice;
  const RunModel = models.MarketCollectionRun || MarketCollectionRun;
  const { market, commodity, variety, startDate, endDate, limit = 90 } = params;

  if (!commodity) {
    return { success: false, code: 'COMMODITY_REQUIRED', message: 'commodity is required for historical lookup' };
  }

  const query = {
    publishedAt: { $ne: null },
    stateKey: 'tamil nadu',
    commodityKey: toMatchingKey(commodity),
  };
  if (market) query.marketKey = toMatchingKey(market);
  if (variety) query.varietyKey = toMatchingKey(variety);
  if (startDate || endDate) {
    query.arrivalDateKey = {};
    if (startDate) query.arrivalDateKey.$gte = normalizeText(startDate);
    if (endDate) query.arrivalDateKey.$lte = normalizeText(endDate);
  }

  const latestPublishedRun = await getLatestPublishedRun(RunModel);
  const rows = await PriceModel.find(query)
    .sort({ arrivalDateKey: -1 })
    .limit(Math.max(1, Math.min(Number(limit) || 90, 365)))
    .lean();

  return {
    success: true,
    observations: rows.map((r) => formatPriceMetadata(r, latestPublishedRun)),
    observedDatesCount: new Set(rows.map((r) => r.arrivalDateKey)).size,
    trendGenerated: false,
    note: 'Historical observations only; missing dates are not interpolated and insufficient history does not generate trend percentages.',
  };
}

function calculateSellingEstimate({
  sellingQuantity,
  quantityUnit,
  marketPrice,
  priceUnit,
  unitVerified,
  transportCost = 0,
  otherCosts = 0,
}) {
  if (!unitVerified || !priceUnit || priceUnit === 'unverified') {
    return {
      success: false,
      disabled: true,
      code: 'UNVERIFIED_PRICE_UNIT',
      message: 'Selling proceeds calculation is disabled until the official market price unit is verified.',
    };
  }

  const qty = Number(sellingQuantity);
  const price = Number(marketPrice);
  const transport = Number(transportCost);
  const other = Number(otherCosts);

  if (!Number.isFinite(qty) || qty <= 0) {
    return { success: false, code: 'INVALID_QUANTITY', message: 'sellingQuantity must be > 0' };
  }
  if (!Number.isFinite(price) || price <= 0) {
    return { success: false, code: 'INVALID_PRICE', message: 'marketPrice must be > 0' };
  }
  if (!Number.isFinite(transport) || transport < 0 || !Number.isFinite(other) || other < 0) {
    return { success: false, code: 'INVALID_COSTS', message: 'Costs must be >= 0' };
  }
  if (quantityUnit && toMatchingKey(quantityUnit) !== toMatchingKey(priceUnit)) {
    return {
      success: false,
      code: 'INCOMPATIBLE_UNITS',
      message: `Quantity unit (${quantityUnit}) does not match market price unit (${priceUnit})`,
    };
  }

  const grossEstimatedProceeds = Number((qty * price).toFixed(2));
  const estimatedNetProceeds = Number((grossEstimatedProceeds - transport - other).toFixed(2));

  return {
    success: true,
    isEstimate: true,
    sellingQuantity: qty,
    quantityUnit: quantityUnit || priceUnit,
    referenceMarketPrice: price,
    priceUnit,
    transportCost: transport,
    otherCosts: other,
    grossEstimatedProceeds,
    estimatedNetProceeds,
    disclaimer: 'Estimate only based on historical modal price and farmer-entered costs; actual market realization may vary.',
  };
}

module.exports = {
  escapeRegex,
  getKolkataDateKey,
  computeFreshnessDetails,
  computeFreshnessStatus,
  queryMarketPrices,
  getMarketOverview,
  getDistrictAndMarketDirectory,
  getCommodityCatalogSummary,
  getPersonalizedFarmerMarketPrices,
  compareMarkets,
  getHistoricalPrices,
  calculateSellingEstimate,
};
