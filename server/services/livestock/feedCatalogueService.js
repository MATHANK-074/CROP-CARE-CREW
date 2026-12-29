const fs = require('fs');
const path = require('path');

const DEFAULT_CATALOGUE_PATH = path.resolve(
  __dirname,
  '../../data/livestock/tamil_nadu_cattle_feed_v1.json'
);

const ALLOWED_CATEGORIES = new Set([
  'green_fodder',
  'dry_fodder',
  'protein_feed',
  'energy_feed',
  'silage',
  'supplement',
  'commercial_feed',
  'calf_feed',
]);

/**
 * Loads the F1 Tamil Nadu feed dataset from disk.
 * Never fabricates a replacement dataset if missing.
 */
function loadFeedCatalogue(cataloguePath = DEFAULT_CATALOGUE_PATH) {
  if (!fs.existsSync(cataloguePath)) {
    const err = new Error(`Feed catalogue file not found at ${cataloguePath}`);
    err.code = 'FEED_CATALOGUE_MISSING';
    throw err;
  }
  const raw = fs.readFileSync(cataloguePath, 'utf8');
  const parsed = JSON.parse(raw);
  return validateFeedCatalogue(parsed);
}

/**
 * Validates feed catalogue structure, unique IDs, categories, and preserves null nutrients.
 */
function validateFeedCatalogue(catalogue) {
  if (!catalogue || typeof catalogue !== 'object' || !Array.isArray(catalogue.feeds)) {
    const err = new Error('Invalid feed catalogue structure: feeds array is required.');
    err.code = 'INVALID_FEED_CATALOGUE';
    throw err;
  }

  const seenIds = new Set();
  const duplicateIds = [];
  const invalidEntries = [];
  const normalizedFeeds = [];

  for (const item of catalogue.feeds) {
    const id = String(item?.id || '').trim();
    if (!id) {
      invalidEntries.push({ reason: 'MISSING_FEED_ID', item });
      continue;
    }
    if (seenIds.has(id)) {
      duplicateIds.push(id);
      continue;
    }
    seenIds.add(id);

    const category = String(item.category || '').trim();
    if (!ALLOWED_CATEGORIES.has(category)) {
      invalidEntries.push({ id, reason: 'INVALID_CATEGORY', category });
      continue;
    }

    normalizedFeeds.push({
      id,
      name: {
        en: String(item?.name?.en || id),
        ta: String(item?.name?.ta || item?.name?.en || id),
      },
      category,
      recordingUnit: String(item.recordingUnit || 'kg'),
      sourceIds: Array.isArray(item.sourceIds) ? item.sourceIds : [],
      nutrients: item.nutrients && typeof item.nutrients === 'object' ? item.nutrients : {},
      reportedRanges: item.reportedRanges || null,
      priceINRPerUnit:
        typeof item.priceINRPerUnit === 'number' && Number.isFinite(item.priceINRPerUnit)
          ? item.priceINRPerUnit
          : null,
      status: String(item.status || 'catalogue_only'),
      rationEligible: Boolean(item.rationEligible),
      note: item.note ? String(item.note) : null,
      applicability: String(item.applicability || 'requires_life_stage_and_safety_review'),
      isCustom: false,
    });
  }

  if (duplicateIds.length > 0) {
    const err = new Error(`Duplicate feed IDs detected: ${duplicateIds.join(', ')}`);
    err.code = 'DUPLICATE_FEED_ID';
    err.duplicateIds = duplicateIds;
    throw err;
  }

  return {
    valid: invalidEntries.length === 0,
    version: String(catalogue.version || '1.0.0'),
    region: String(catalogue.region || 'Tamil Nadu, India'),
    recommendationsEnabled: Boolean(catalogue.recommendationsEnabled),
    sources: catalogue.sources || {},
    feeds: normalizedFeeds,
    invalidEntries,
  };
}

function mapFeedStockCategory(feedType = '') {
  const t = String(feedType).trim().toLowerCase();
  if (t.includes('green')) return 'green_fodder';
  if (t.includes('dry') || t.includes('straw') || t.includes('hay')) return 'dry_fodder';
  if (t.includes('protein') || t.includes('cake')) return 'protein_feed';
  if (t.includes('energy') || t.includes('grain') || t.includes('bran')) return 'energy_feed';
  if (t.includes('silage')) return 'silage';
  if (t.includes('mineral') || t.includes('supplement')) return 'supplement';
  if (t.includes('calf') || t.includes('milk') || t.includes('colostrum')) return 'calf_feed';
  return 'commercial_feed';
}

/**
 * Combines F1 catalogue feeds with farmer's FeedStock inventory and custom feed entries
 * without creating duplicate inventory items or deducting stock.
 */
function buildAvailableFeedMap(catalogueFeeds = [], inventoryDocs = [], farmerSelections = []) {
  const availabilityById = new Map();
  const customFeeds = [];

  for (const inv of inventoryDocs) {
    if (!inv || inv.isActive === false) continue;
    const invName = String(inv.feedName || '').trim().toLowerCase();
    const matched = catalogueFeeds.find(
      (f) => f.id === inv.ingredientId || f.id === inv.feedName || f.name.en.toLowerCase() === invName
    );
    const qty = Number(inv.quantity);
    const availability = Number.isFinite(qty) && qty > 0 ? 'available' : 'out_of_stock';
    const price =
      typeof inv.costPerUnit === 'number' && Number.isFinite(inv.costPerUnit) && inv.costPerUnit > 0
        ? inv.costPerUnit
        : null;

    if (matched) {
      availabilityById.set(matched.id, {
        feedId: matched.id,
        availability,
        availableQuantity: Number.isFinite(qty) ? qty : null,
        unit: inv.unit || matched.recordingUnit,
        purchasePricePerUnit: price,
        isOwnGrown: false,
        seasonal: false,
        inventoryId: String(inv._id || ''),
      });
    } else if (inv.feedName) {
      const customId = `custom_inv_${String(inv._id || invName.replace(/\W+/g, '_'))}`;
      customFeeds.push({
        id: customId,
        name: { en: String(inv.feedName), ta: String(inv.feedName) },
        category: mapFeedStockCategory(inv.feedType),
        recordingUnit: inv.unit || 'kg',
        sourceIds: [],
        nutrients: {},
        priceINRPerUnit: price,
        status: 'farmer_inventory',
        rationEligible: false,
        isCustom: true,
      });
      availabilityById.set(customId, {
        feedId: customId,
        availability,
        availableQuantity: Number.isFinite(qty) ? qty : null,
        unit: inv.unit || 'kg',
        purchasePricePerUnit: price,
        isOwnGrown: false,
        seasonal: false,
        inventoryId: String(inv._id || ''),
      });
    }
  }

  for (const sel of farmerSelections) {
    if (!sel || !sel.feedId) continue;
    const feedId = String(sel.feedId).trim();
    const validAvailability = ['available', 'unavailable', 'unknown', 'out_of_stock'].includes(
      sel.availability
    )
      ? sel.availability
      : 'available';

    if (sel.isCustom && !catalogueFeeds.some((f) => f.id === feedId) && !customFeeds.some((f) => f.id === feedId)) {
      customFeeds.push({
        id: feedId,
        name: {
          en: String(sel.customName || feedId),
          ta: String(sel.customNameTa || sel.customName || feedId),
        },
        category: ALLOWED_CATEGORIES.has(sel.category) ? sel.category : 'commercial_feed',
        recordingUnit: String(sel.unit || 'kg'),
        sourceIds: [],
        nutrients: {},
        priceINRPerUnit:
          typeof sel.purchasePricePerUnit === 'number' && sel.purchasePricePerUnit >= 0
            ? sel.purchasePricePerUnit
            : null,
        status: 'farmer_custom_feed',
        rationEligible: false,
        isCustom: true,
      });
    }

    availabilityById.set(feedId, {
      feedId,
      availability: validAvailability,
      availableQuantity:
        typeof sel.availableQuantity === 'number' && Number.isFinite(sel.availableQuantity)
          ? sel.availableQuantity
          : availabilityById.get(feedId)?.availableQuantity ?? null,
      unit: sel.unit || availabilityById.get(feedId)?.unit || 'kg',
      purchasePricePerUnit:
        typeof sel.purchasePricePerUnit === 'number' &&
        Number.isFinite(sel.purchasePricePerUnit) &&
        sel.purchasePricePerUnit >= 0
          ? sel.purchasePricePerUnit
          : availabilityById.get(feedId)?.purchasePricePerUnit ?? null,
      isOwnGrown: Boolean(sel.isOwnGrown),
      seasonal: Boolean(sel.seasonal),
    });
  }

  return {
    allFeeds: [...catalogueFeeds, ...customFeeds],
    availabilityById,
  };
}

module.exports = {
  DEFAULT_CATALOGUE_PATH,
  ALLOWED_CATEGORIES,
  loadFeedCatalogue,
  validateFeedCatalogue,
  buildAvailableFeedMap,
};
