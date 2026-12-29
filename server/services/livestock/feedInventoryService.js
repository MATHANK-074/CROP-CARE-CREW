const crypto = require('crypto');
const mongoose = require('mongoose');
const FeedStock = require('../../models/FeedStock');
const FeedStockMovement = require('../../models/FeedStockMovement');
const FeedUsageRecord = require('../../models/FeedUsageRecord');
const Livestock = require('../../models/Livestock');
const { loadFeedCatalogue } = require('./feedCatalogueService');
const { evaluateIngredientAlert } = require('./feedAlertService');
const { computePurchaseCostInr, syncPurchaseToFarmFinance } = require('./feedFinanceService');

async function safeEvaluateAlert(params) {
  try {
    await evaluateIngredientAlert(params);
  } catch (alertErr) {
    console.error('Non-fatal feed alert evaluation error:', alertErr?.message || alertErr);
  }
}

const MASS_FACTORS = { kg: 1, g: 0.001 };
const VOLUME_FACTORS = { liters: 1, l: 1, ml: 0.001 };

function roundQty(val) {
  return Math.round(Number(val) * 1000) / 1000;
}

function getTodayIsoKolkata() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function isValidIsoDate(str) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(str || ''))) return false;
  const d = new Date(`${str}T00:00:00.000Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === str;
}

function makeError(statusCode, code, message) {
  const err = new Error(message);
  err.statusCode = statusCode;
  err.code = code;
  return err;
}

function getCanonicalUnitForFeed(feedDef) {
  const raw = String(feedDef?.recordingUnit || 'kg').trim().toLowerCase();
  if (raw === 'liters' || raw === 'liter' || raw === 'l' || raw === 'ml') return 'liters';
  return 'kg';
}

function convertToCanonical(quantity, enteredUnit, canonicalUnit) {
  const num = Number(quantity);
  if (!Number.isFinite(num) || num <= 0) {
    throw makeError(400, 'INVALID_QUANTITY', 'Quantity must be a positive number greater than zero.');
  }
  const u = String(enteredUnit || canonicalUnit).trim().toLowerCase();
  if (canonicalUnit === 'kg') {
    if (!(u in MASS_FACTORS)) {
      throw makeError(400, 'INCOMPATIBLE_UNIT', `Unit "${enteredUnit}" is incompatible with mass-based ingredient (expected kg or g).`);
    }
    return roundQty(num * MASS_FACTORS[u]);
  }
  if (!(u in VOLUME_FACTORS)) {
    throw makeError(400, 'INCOMPATIBLE_UNIT', `Unit "${enteredUnit}" is incompatible with volume-based ingredient (expected liters or ml).`);
  }
  return roundQty(num * VOLUME_FACTORS[u]);
}

function convertThresholdToCanonical(threshold, enteredUnit, canonicalUnit) {
  if (threshold === null || threshold === undefined || threshold === '') return null;
  const num = Number(threshold);
  if (!Number.isFinite(num) || num < 0) {
    throw makeError(400, 'INVALID_THRESHOLD', 'Low-stock threshold must be a non-negative number.');
  }
  const u = String(enteredUnit || canonicalUnit).trim().toLowerCase();
  if (canonicalUnit === 'kg') {
    if (!(u in MASS_FACTORS)) {
      throw makeError(400, 'INCOMPATIBLE_UNIT', `Threshold unit "${enteredUnit}" is incompatible with kg.`);
    }
    return roundQty(num * MASS_FACTORS[u]);
  }
  if (!(u in VOLUME_FACTORS)) {
    throw makeError(400, 'INCOMPATIBLE_UNIT', `Threshold unit "${enteredUnit}" is incompatible with liters.`);
  }
  return roundQty(num * VOLUME_FACTORS[u]);
}

function calculateStockStatus(quantity, lowStockThreshold) {
  if (quantity === null || quantity === undefined || !Number.isFinite(Number(quantity))) {
    return 'not_recorded';
  }
  const q = Number(quantity);
  if (q <= 0) return 'out_of_stock';
  if (lowStockThreshold !== null && lowStockThreshold !== undefined && Number.isFinite(Number(lowStockThreshold))) {
    if (q <= Number(lowStockThreshold)) return 'low_stock';
  }
  return 'in_stock';
}

function buildRequestHash(payload) {
  return crypto.createHash('sha256').update(JSON.stringify(payload)).digest('hex');
}

function formatInventoryItem(doc, feedDef) {
  const threshold =
    typeof doc.lowStockThreshold === 'number' && Number.isFinite(doc.lowStockThreshold)
      ? doc.lowStockThreshold
      : null;
  const qty = typeof doc.quantity === 'number' && Number.isFinite(doc.quantity) ? roundQty(doc.quantity) : null;
  const status = calculateStockStatus(qty, threshold);
  return {
    _id: String(doc._id),
    farmId: doc.farmId || null,
    ingredientId: doc.ingredientId || feedDef?.id || null,
    feedName: feedDef?.name?.en || doc.feedName,
    feedNameTa: feedDef?.name?.ta || feedDef?.name?.en || doc.feedName,
    category: feedDef?.category || doc.feedType,
    quantity: qty,
    unit: doc.unit || getCanonicalUnitForFeed(feedDef),
    lowStockThreshold: threshold,
    stockStatus: status,
    costPerUnit: typeof doc.costPerUnit === 'number' ? doc.costPerUnit : null,
    supplier: doc.supplier || '',
    lastRestocked: doc.lastRestocked || doc.updatedAt,
    version: doc.version || 1,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

async function getFarmInventory({ userId, farmId }) {
  const catalogue = loadFeedCatalogue();
  const byId = new Map(catalogue.feeds.map((f) => [f.id, f]));

  const [docs, legacyUnassignedCount] = await Promise.all([
    FeedStock.find({ user: userId, farmId, isActive: { $ne: false } }).sort({ updatedAt: -1 }).lean(),
    FeedStock.countDocuments({ user: userId, farmId: null, isActive: { $ne: false } }),
  ]);

  const items = docs.map((d) => formatInventoryItem(d, byId.get(d.ingredientId)));
  let lowStockCount = 0;
  let outOfStockCount = 0;
  for (const it of items) {
    if (it.stockStatus === 'low_stock') lowStockCount += 1;
    else if (it.stockStatus === 'out_of_stock') outOfStockCount += 1;
  }

  return {
    items,
    summary: {
      totalItems: items.length,
      lowStockCount,
      outOfStockCount,
    },
    legacyUnassignedCount,
  };
}

async function getIngredientInventory({ userId, farmId, ingredientId }) {
  const catalogue = loadFeedCatalogue();
  const feedDef = catalogue.feeds.find((f) => f.id === ingredientId);
  if (!feedDef) {
    throw makeError(404, 'INGREDIENT_NOT_FOUND', 'Feed catalogue ingredient not found.');
  }

  const doc = await FeedStock.findOne({
    user: userId,
    farmId,
    ingredientId,
    isActive: { $ne: false },
  }).lean();

  const item = doc
    ? formatInventoryItem(doc, feedDef)
    : {
        _id: null,
        farmId,
        ingredientId: feedDef.id,
        feedName: feedDef.name.en,
        feedNameTa: feedDef.name.ta,
        category: feedDef.category,
        quantity: null,
        unit: getCanonicalUnitForFeed(feedDef),
        lowStockThreshold: null,
        stockStatus: 'not_recorded',
        costPerUnit: null,
        supplier: '',
        lastRestocked: null,
        version: 0,
      };

  const recentMovements = await FeedStockMovement.find({
    user: userId,
    farmId,
    ingredientId,
  })
    .sort({ recordedDate: -1, createdAt: -1 })
    .limit(4)
    .lean();

  return { item, recentMovements };
}

async function addFeedStock({ userId, farmId, payload }) {
  const catalogue = loadFeedCatalogue();
  const ingredientId = String(payload?.ingredientId || '').trim();
  const feedDef = catalogue.feeds.find((f) => f.id === ingredientId);
  if (!feedDef) {
    throw makeError(400, 'INVALID_INGREDIENT', 'Valid catalogue ingredientId is required.');
  }

  const stockSource = String(payload?.stockSource || '').trim();
  if (!['purchased', 'own_farm', 'opening_stock'].includes(stockSource)) {
    throw makeError(400, 'INVALID_STOCK_SOURCE', 'stockSource must be purchased, own_farm, or opening_stock.');
  }

  const canonicalUnit = getCanonicalUnitForFeed(feedDef);
  const enteredUnit = String(payload?.unit || canonicalUnit).trim();
  const enteredQty = Number(payload?.quantity);
  const canonicalQty = convertToCanonical(enteredQty, enteredUnit, canonicalUnit);

  const todayLocal = getTodayIsoKolkata();
  const recordedDate = String(payload?.recordedDate || todayLocal).trim();
  if (!isValidIsoDate(recordedDate)) {
    throw makeError(400, 'INVALID_DATE', 'Invalid recordedDate (YYYY-MM-DD).');
  }
  if (recordedDate > todayLocal) {
    throw makeError(400, 'FUTURE_DATE_REJECTED', 'Future stock entry dates are not allowed.');
  }

  let unitPrice = null;
  let totalPurchaseCost = null;
  let priceBasisUnit = '';
  let recordInFarmFinance = false;
  let initialFinanceStatus = 'not_applicable';

  const paymentMethod =
    stockSource === 'purchased' && ['cash', 'upi', 'bank_transfer', 'credit', 'other'].includes(payload?.paymentMethod)
      ? payload.paymentMethod
      : null;
  const paymentStatus =
    stockSource === 'purchased' && ['paid', 'pending', 'partial'].includes(payload?.paymentStatus)
      ? payload.paymentStatus
      : null;
  const billNumber = stockSource === 'purchased' ? String(payload?.billNumber || '').trim().slice(0, 80) : '';

  if (stockSource === 'purchased') {
    const costInfo = computePurchaseCostInr({
      canonicalQty,
      canonicalUnit,
      rawUnitPrice: payload?.pricePerUnit,
      priceBasisUnit: payload?.priceBasisUnit || enteredUnit,
    });
    unitPrice = costInfo.unitPricePerCanonical;
    totalPurchaseCost = costInfo.totalPurchaseCost;
    priceBasisUnit = costInfo.resolvedBasisUnit;

    const wantsFinance = payload?.recordInFarmFinance !== false;
    if (!costInfo.hasPrice) {
      recordInFarmFinance = false;
      initialFinanceStatus = 'cost_unavailable';
    } else if (totalPurchaseCost <= 0 || !wantsFinance) {
      recordInFarmFinance = false;
      initialFinanceStatus = 'not_recorded';
    } else {
      recordInFarmFinance = true;
      initialFinanceStatus = 'pending_sync';
    }
  }

  const supplier = stockSource === 'purchased' ? String(payload?.supplier || '').trim().slice(0, 120) : '';
  const notes = String(payload?.notes || '').trim().slice(0, 200);
  const idempotencyKey = String(payload?.idempotencyKey || '').trim();
  if (!idempotencyKey) {
    throw makeError(400, 'IDEMPOTENCY_KEY_REQUIRED', 'idempotencyKey is required.');
  }

  const hasExplicitThreshold =
    payload?.lowStockThreshold !== undefined &&
    payload?.lowStockThreshold !== null &&
    payload?.lowStockThreshold !== '';
  const thresholdCanonical = hasExplicitThreshold
    ? convertThresholdToCanonical(payload.lowStockThreshold, enteredUnit, canonicalUnit)
    : undefined;

  const requestHash = buildRequestHash({
    ingredientId,
    stockSource,
    canonicalQty,
    canonicalUnit,
    recordedDate,
    unitPrice,
    priceBasisUnit,
    recordInFarmFinance,
    supplier,
    paymentMethod,
    paymentStatus,
    billNumber,
    notes,
  });

  const existingMovement = await FeedStockMovement.findOne({
    user: userId,
    farmId,
    idempotencyKey,
  }).lean();
  if (existingMovement) {
    if (existingMovement.requestHash !== requestHash) {
      throw makeError(409, 'IDEMPOTENCY_CONFLICT', 'Idempotency key already used with a different payload.');
    }
    const existingItem = await FeedStock.findById(existingMovement.inventoryItem).lean();
    let finalMovement = existingMovement;
    let financeEntry = null;
    if (
      existingMovement.recordInFarmFinance &&
      existingMovement.financeStatus !== 'recorded' &&
      existingMovement.totalPurchaseCost > 0
    ) {
      const synced = await syncPurchaseToFarmFinance({
        userId,
        farmId,
        movementId: existingMovement.movementId,
        simulateFinanceFailure: Boolean(payload?.__simulateFinanceFailure),
        simulateLinkageFailure: Boolean(payload?.__simulateLinkageFailure),
      });
      finalMovement = synced.movement || existingMovement;
      financeEntry = synced.financeEntry || null;
    } else if (existingMovement.linkedFinanceEntryId) {
      const FarmFinanceEntry = require('../../models/FarmFinanceEntry');
      financeEntry = await FarmFinanceEntry.findOne({
        userId,
        farmId,
        entryId: existingMovement.linkedFinanceEntryId,
      }).lean();
    }
    return {
      item: existingItem ? formatInventoryItem(existingItem, feedDef) : null,
      movement: finalMovement,
      financeEntry,
      financeStatus: finalMovement.financeStatus || 'not_applicable',
      idempotentHit: true,
    };
  }

  let updatedDoc = null;
  let balanceBefore = 0;
  let prevThreshold = null;
  let wasCreated = false;

  // Bounded optimistic-concurrency retry loop so concurrent additions never lose updates
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const current = await FeedStock.findOne({ user: userId, farmId, ingredientId }).lean();
    if (!current) {
      try {
        const nextThreshold = thresholdCanonical !== undefined ? thresholdCanonical : null;
        const nextStatus = calculateStockStatus(canonicalQty, nextThreshold);
        const created = await FeedStock.create({
          user: userId,
          farmId,
          ingredientId,
          feedType: feedDef.category,
          feedName: feedDef.name.en,
          quantity: canonicalQty,
          unit: canonicalUnit,
          costPerUnit: unitPrice,
          supplier,
          lowStockThreshold: nextThreshold,
          stockStatus: nextStatus,
          lastRestocked: new Date(),
          version: 1,
        });
        updatedDoc = created.toObject();
        balanceBefore = 0;
        wasCreated = true;
        break;
      } catch (err) {
        if (err.code === 11000) continue; // Concurrent creation race; retry as update
        throw err;
      }
    }

    if (stockSource === 'opening_stock') {
      throw makeError(
        409,
        'OPENING_STOCK_ALREADY_EXISTS',
        'Opening stock can only be initialized once when no inventory balance exists.'
      );
    }

    balanceBefore = roundQty(current.quantity || 0);
    const nextQty = roundQty(balanceBefore + canonicalQty);
    prevThreshold =
      typeof current.lowStockThreshold === 'number' ? current.lowStockThreshold : null;
    const nextThreshold = thresholdCanonical !== undefined ? thresholdCanonical : prevThreshold;
    const nextStatus = calculateStockStatus(nextQty, nextThreshold);

    const setFields = {
      stockStatus: nextStatus,
      lowStockThreshold: nextThreshold,
      lastRestocked: new Date(),
    };
    if (unitPrice !== null) setFields.costPerUnit = unitPrice;
    if (supplier) setFields.supplier = supplier;

    const modified = await FeedStock.findOneAndUpdate(
      { _id: current._id, user: userId, farmId, version: current.version || 1 },
      {
        $set: { ...setFields, quantity: nextQty },
        $inc: { version: 1 },
      },
      { new: true }
    ).lean();

    if (modified) {
      updatedDoc = modified;
      break;
    }
  }

  if (!updatedDoc) {
    throw makeError(409, 'CONCURRENT_UPDATE_CONFLICT', 'Could not complete concurrent stock update. Please retry.');
  }

  const movementType = stockSource === 'opening_stock' ? 'opening_stock' : 'stock_addition';
  try {
    const movement = await FeedStockMovement.create({
      user: userId,
      farmId,
      inventoryItem: updatedDoc._id,
      ingredientId,
      movementType,
      stockSource,
      quantityAdded: canonicalQty,
      canonicalUnit,
      enteredQuantity: enteredQty,
      enteredUnit,
      balanceBefore,
      balanceAfter: roundQty(updatedDoc.quantity),
      unitPrice,
      totalPurchaseCost,
      priceBasisUnit,
      supplier,
      paymentMethod,
      paymentStatus,
      billNumber,
      recordInFarmFinance,
      financeStatus: initialFinanceStatus,
      recordedDate,
      notes,
      idempotencyKey,
      requestHash,
    });
    await safeEvaluateAlert({ userId, farmId, ingredientId, stockDoc: updatedDoc });

    let finalMovement = movement.toObject();
    let financeEntry = null;
    if (recordInFarmFinance && totalPurchaseCost > 0) {
      const synced = await syncPurchaseToFarmFinance({
        userId,
        farmId,
        movementId: movement.movementId,
        simulateFinanceFailure: Boolean(payload?.__simulateFinanceFailure),
        simulateLinkageFailure: Boolean(payload?.__simulateLinkageFailure),
      });
      finalMovement = synced.movement || finalMovement;
      financeEntry = synced.financeEntry || null;
    }

    return {
      item: formatInventoryItem(updatedDoc, feedDef),
      movement: finalMovement,
      financeEntry,
      financeStatus: finalMovement.financeStatus || initialFinanceStatus,
      idempotentHit: false,
    };
  } catch (err) {
    // Recoverable rollback if ledger insert fails after balance mutation
    if (wasCreated) {
      await FeedStock.deleteOne({ _id: updatedDoc._id, user: userId, farmId }).catch(() => {});
    } else {
      const rollbackStatus = calculateStockStatus(balanceBefore, prevThreshold);
      await FeedStock.updateOne(
        { _id: updatedDoc._id, user: userId, farmId },
        {
          $set: {
            quantity: balanceBefore,
            lowStockThreshold: prevThreshold,
            stockStatus: rollbackStatus,
          },
          $inc: { version: 1 },
        }
      ).catch(() => {});
    }
    if (err.code === 11000) {
      const hit = await FeedStockMovement.findOne({ user: userId, farmId, idempotencyKey }).lean();
      if (hit && hit.requestHash === requestHash) {
        const cur = await FeedStock.findById(hit.inventoryItem).lean();
        return {
          item: cur ? formatInventoryItem(cur, feedDef) : null,
          movement: hit,
          idempotentHit: true,
        };
      }
      throw makeError(409, 'IDEMPOTENCY_CONFLICT', 'Duplicate idempotency key conflict.');
    }
    throw err;
  }
}

async function updateLowStockThreshold({ userId, farmId, ingredientId, lowStockThreshold, unit }) {
  const catalogue = loadFeedCatalogue();
  const feedDef = catalogue.feeds.find((f) => f.id === ingredientId);
  if (!feedDef) {
    throw makeError(404, 'INGREDIENT_NOT_FOUND', 'Feed catalogue ingredient not found.');
  }
  const canonicalUnit = getCanonicalUnitForFeed(feedDef);
  const nextThreshold =
    lowStockThreshold === null || lowStockThreshold === undefined || lowStockThreshold === ''
      ? null
      : convertThresholdToCanonical(lowStockThreshold, unit || canonicalUnit, canonicalUnit);

  const existing = await FeedStock.findOne({ user: userId, farmId, ingredientId });
  if (!existing) {
    throw makeError(404, 'INVENTORY_ITEM_NOT_FOUND', 'Record initial stock for this ingredient before configuring a threshold.');
  }
  existing.lowStockThreshold = nextThreshold;
  existing.stockStatus = calculateStockStatus(existing.quantity, nextThreshold);
  existing.version = (existing.version || 1) + 1;
  await existing.save();

  await safeEvaluateAlert({ userId, farmId, ingredientId, stockDoc: existing.toObject() });
  return formatInventoryItem(existing.toObject(), feedDef);
}

async function getStockTransactions({ userId, farmId, ingredientId = null, page = 1, limit = 20 }) {
  const catalogue = loadFeedCatalogue();
  const byId = new Map(catalogue.feeds.map((f) => [f.id, f]));

  const query = { user: userId, farmId };
  if (ingredientId) query.ingredientId = String(ingredientId).trim();

  const safeLimit = Math.min(50, Math.max(1, Number(limit) || 20));
  const safePage = Math.max(1, Number(page) || 1);
  const skip = (safePage - 1) * safeLimit;

  const [rows, total] = await Promise.all([
    FeedStockMovement.find(query)
      .sort({ recordedDate: -1, createdAt: -1 })
      .skip(skip)
      .limit(safeLimit)
      .lean(),
    FeedStockMovement.countDocuments(query),
  ]);

  const transactions = rows.map((r) => {
    const def = byId.get(r.ingredientId);
    return {
      ...r,
      feedName: def?.name?.en || r.ingredientId,
      feedNameTa: def?.name?.ta || def?.name?.en || r.ingredientId,
      category: def?.category || 'commercial_feed',
    };
  });

  return {
    transactions,
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      hasMore: skip + transactions.length < total,
    },
  };
}

function getCurrentKolkataTimeHHmm() {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date());
}

function parseKolkataDateTime(dateStr, timeStr) {
  if (!isValidIsoDate(dateStr)) {
    throw makeError(400, 'INVALID_FEEDING_DATE', 'Invalid feedingDate (YYYY-MM-DD).');
  }
  const cleanTime = String(timeStr || '00:00').trim();
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(cleanTime)) {
    throw makeError(400, 'INVALID_FEEDING_TIME', 'Invalid feedingTime (HH:mm).');
  }
  // Asia/Kolkata is fixed UTC+05:30
  const ts = new Date(`${dateStr}T${cleanTime}:00+05:30`);
  if (Number.isNaN(ts.getTime())) {
    throw makeError(400, 'INVALID_FEEDING_TIMESTAMP', 'Invalid feeding date/time.');
  }
  return { cleanTime, ts };
}

async function compensateUsageOperation(usageRecord, userId, farmId) {
  await FeedUsageRecord.updateOne(
    { _id: usageRecord._id },
    { $set: { processingStatus: 'compensating' } }
  ).catch(() => {});

  const applied = Array.isArray(usageRecord.appliedDeductions) ? usageRecord.appliedDeductions : [];
  for (const ded of applied) {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const cur = await FeedStock.findOne({ _id: ded.inventoryItemId, user: userId, farmId }).lean();
      if (!cur) break;
      const restoredQty = roundQty(Number(cur.quantity || 0) + Number(ded.canonicalQty || 0));
      const threshold = typeof cur.lowStockThreshold === 'number' ? cur.lowStockThreshold : null;
      const nextStatus = calculateStockStatus(restoredQty, threshold);
      const ok = await FeedStock.findOneAndUpdate(
        { _id: cur._id, version: cur.version || 1 },
        { $set: { quantity: restoredQty, stockStatus: nextStatus }, $inc: { version: 1 } }
      );
      if (ok) break;
    }
  }
  await FeedStockMovement.deleteMany({ user: userId, farmId, usageRecord: usageRecord._id }).catch(() => {});
  // Remove failed operation record so an offline/corrected retry with the same key can succeed cleanly
  await FeedUsageRecord.deleteOne({ _id: usageRecord._id }).catch(() => {});
}

async function recordFeedUsage({ userId, farmId, payload }) {
  const catalogue = loadFeedCatalogue();
  const byId = new Map(catalogue.feeds.map((f) => [f.id, f]));

  const idempotencyKey = String(payload?.idempotencyKey || '').trim();
  if (!idempotencyKey) {
    throw makeError(400, 'IDEMPOTENCY_KEY_REQUIRED', 'idempotencyKey is required.');
  }

  const recipientType = String(payload?.recipientType || 'individual').trim();
  if (!['individual', 'multiple', 'group'].includes(recipientType)) {
    throw makeError(400, 'INVALID_RECIPIENT_TYPE', 'recipientType must be individual, multiple, or group.');
  }

  const rawCattleIds = Array.isArray(payload?.cattleIds)
    ? Array.from(new Set(payload.cattleIds.map((id) => String(id || '').trim()).filter(Boolean)))
    : [];
  const groupId = payload?.groupId ? String(payload.groupId).trim() : null;
  const groupName = payload?.groupName ? String(payload.groupName).trim() : null;

  if (recipientType !== 'group' && rawCattleIds.length === 0) {
    throw makeError(400, 'CATTLE_REQUIRED', 'At least one cattle record must be selected.');
  }
  for (const cid of rawCattleIds) {
    if (!mongoose.Types.ObjectId.isValid(cid)) {
      throw makeError(400, 'INVALID_CATTLE_ID', `Invalid cattle ID: ${cid}`);
    }
  }

  const ownedCattle = rawCattleIds.length
    ? await Livestock.find({
        _id: { $in: rawCattleIds },
        user: userId,
        farmId,
        isArchived: { $ne: true },
      }).lean()
    : [];
  if (ownedCattle.length !== rawCattleIds.length) {
    throw makeError(404, 'CATTLE_NOT_FOUND', 'One or more selected cattle were not found in this farm.');
  }

  const todayLocal = getTodayIsoKolkata();
  const feedingDate = String(payload?.feedingDate || todayLocal).trim();
  const feedingTimeRaw = String(payload?.feedingTime || getCurrentKolkataTimeHHmm()).trim();
  const { cleanTime, ts: feedingTimestamp } = parseKolkataDateTime(feedingDate, feedingTimeRaw);
  if (feedingTimestamp.getTime() > Date.now() + 60_000) {
    throw makeError(400, 'FUTURE_TIMESTAMP_REJECTED', 'Future feeding date/time is not allowed.');
  }

  const feedingSession = String(payload?.feedingSession || 'Morning').trim();
  if (!['Morning', 'Afternoon', 'Evening', 'Other'].includes(feedingSession)) {
    throw makeError(400, 'INVALID_SESSION', 'feedingSession must be Morning, Afternoon, Evening, or Other.');
  }

  const rawIngredients = Array.isArray(payload?.ingredients) ? payload.ingredients : [];
  if (rawIngredients.length === 0) {
    throw makeError(400, 'INGREDIENTS_REQUIRED', 'At least one feed ingredient is required.');
  }

  // Merge or validate each requested ingredient
  const normalizedInputs = [];
  const seenIng = new Set();
  for (const item of rawIngredients) {
    const ingredientId = String(item?.ingredientId || '').trim();
    const feedDef = byId.get(ingredientId);
    if (!feedDef) {
      throw makeError(400, 'INVALID_INGREDIENT', `Unsupported catalogue ingredient: ${ingredientId}`);
    }
    if (seenIng.has(ingredientId)) {
      throw makeError(400, 'DUPLICATE_INGREDIENT', `Duplicate ingredient in usage submission: ${feedDef.name.en}`);
    }
    seenIng.add(ingredientId);

    const canonicalUnit = getCanonicalUnitForFeed(feedDef);
    const enteredQuantity = Number(item?.quantity);
    const enteredUnit = String(item?.unit || canonicalUnit).trim();
    const canonicalQty = convertToCanonical(enteredQuantity, enteredUnit, canonicalUnit);

    normalizedInputs.push({
      ingredientId,
      feedDef,
      enteredQuantity,
      enteredUnit,
      canonicalQty,
      canonicalUnit,
      notes: String(item?.notes || '').trim().slice(0, 150),
    });
  }

  const notes = String(payload?.notes || '').trim().slice(0, 300);
  const cattleNamesSnapshot = ownedCattle.map((c) => c.name || c.tagId);
  const recipientSummary =
    recipientType === 'group' && groupName
      ? groupName
      : cattleNamesSnapshot.join(', ');

  const requestHash = buildRequestHash({
    recipientType,
    cattleIds: [...rawCattleIds].sort(),
    groupId,
    feedingDate,
    feedingTime: cleanTime,
    feedingSession,
    notes,
    ingredients: normalizedInputs.map((i) => ({
      ingredientId: i.ingredientId,
      canonicalQty: i.canonicalQty,
      canonicalUnit: i.canonicalUnit,
    })),
  });

  // Check existing operation for idempotency
  const existingUsage = await FeedUsageRecord.findOne({ user: userId, farmId, idempotencyKey }).lean();
  if (existingUsage) {
    if (existingUsage.requestHash !== requestHash) {
      throw makeError(409, 'IDEMPOTENCY_CONFLICT', 'Idempotency key already used with a different feeding payload.');
    }
    if (existingUsage.processingStatus === 'completed') {
      const movements = await FeedStockMovement.find({ usageRecord: existingUsage._id }).lean();
      return { usageRecord: existingUsage, movements, idempotentHit: true };
    }
    throw makeError(409, 'OPERATION_IN_PROGRESS', 'A feeding submission with this idempotency key is currently processing.');
  }

  // Pre-flight stock check before creating durable operation
  for (const ing of normalizedInputs) {
    const stockDoc = await FeedStock.findOne({
      user: userId,
      farmId,
      ingredientId: ing.ingredientId,
      isActive: { $ne: false },
    }).lean();
    if (!stockDoc) {
      const err = makeError(
        400,
        'UNRECORDED_STOCK',
        `No stock recorded for ${ing.feedDef.name.en}. Please add stock first.`
      );
      err.details = {
        ingredientId: ing.ingredientId,
        feedName: ing.feedDef.name.en,
        availableQuantity: null,
        requestedQuantity: ing.canonicalQty,
        unit: ing.canonicalUnit,
      };
      throw err;
    }
    const avail = roundQty(stockDoc.quantity || 0);
    if (avail < ing.canonicalQty) {
      const err = makeError(
        409,
        'INSUFFICIENT_STOCK',
        `Insufficient stock for ${ing.feedDef.name.en}. Available: ${avail} ${ing.canonicalUnit}, requested: ${ing.canonicalQty} ${ing.canonicalUnit}.`
      );
      err.details = {
        ingredientId: ing.ingredientId,
        feedName: ing.feedDef.name.en,
        availableQuantity: avail,
        requestedQuantity: ing.canonicalQty,
        unit: ing.canonicalUnit,
      };
      throw err;
    }
  }

  let usageRecord;
  try {
    usageRecord = await FeedUsageRecord.create({
      user: userId,
      farmId,
      recipientType,
      cattleIds: rawCattleIds,
      cattleNamesSnapshot,
      groupId,
      groupName,
      feedingDate,
      feedingTime: cleanTime,
      feedingTimestamp,
      feedingSession,
      notes,
      idempotencyKey,
      requestHash,
      processingStatus: 'deducting',
      appliedDeductions: [],
    });
  } catch (err) {
    if (err.code === 11000) {
      const hit = await FeedUsageRecord.findOne({ user: userId, farmId, idempotencyKey }).lean();
      if (hit && hit.requestHash === requestHash && hit.processingStatus === 'completed') {
        const movements = await FeedStockMovement.find({ usageRecord: hit._id }).lean();
        return { usageRecord: hit, movements, idempotentHit: true };
      }
      throw makeError(409, 'IDEMPOTENCY_CONFLICT', 'Duplicate idempotency key conflict.');
    }
    throw err;
  }

  const resolvedIngredients = [];
  const createdMovements = [];

  try {
    for (const ing of normalizedInputs) {
      let deductedDoc = null;
      let balanceBefore = 0;

      for (let attempt = 0; attempt < 6; attempt += 1) {
        const cur = await FeedStock.findOne({
          user: userId,
          farmId,
          ingredientId: ing.ingredientId,
          isActive: { $ne: false },
        }).lean();

        if (!cur) {
          const err = makeError(400, 'UNRECORDED_STOCK', `No stock recorded for ${ing.feedDef.name.en}.`);
          err.details = {
            ingredientId: ing.ingredientId,
            feedName: ing.feedDef.name.en,
            availableQuantity: null,
            requestedQuantity: ing.canonicalQty,
            unit: ing.canonicalUnit,
          };
          throw err;
        }

        balanceBefore = roundQty(cur.quantity || 0);
        if (balanceBefore < ing.canonicalQty) {
          const err = makeError(
            409,
            'INSUFFICIENT_STOCK',
            `Insufficient stock for ${ing.feedDef.name.en}. Available: ${balanceBefore} ${ing.canonicalUnit}, requested: ${ing.canonicalQty} ${ing.canonicalUnit}.`
          );
          err.details = {
            ingredientId: ing.ingredientId,
            feedName: ing.feedDef.name.en,
            availableQuantity: balanceBefore,
            requestedQuantity: ing.canonicalQty,
            unit: ing.canonicalUnit,
          };
          throw err;
        }

        const nextQty = roundQty(balanceBefore - ing.canonicalQty);
        const threshold = typeof cur.lowStockThreshold === 'number' ? cur.lowStockThreshold : null;
        const nextStatus = calculateStockStatus(nextQty, threshold);

        const updated = await FeedStock.findOneAndUpdate(
          {
            _id: cur._id,
            user: userId,
            farmId,
            version: cur.version || 1,
            quantity: { $gte: ing.canonicalQty },
          },
          {
            $set: { quantity: nextQty, stockStatus: nextStatus },
            $inc: { version: 1 },
          },
          { new: true }
        ).lean();

        if (updated) {
          deductedDoc = updated;
          break;
        }
      }

      if (!deductedDoc) {
        throw makeError(409, 'CONCURRENT_UPDATE_CONFLICT', 'Concurrent stock update conflict. Please retry.');
      }

      const movKey = `usage:${idempotencyKey}:${ing.ingredientId}`;
      usageRecord.appliedDeductions.push({
        ingredientId: ing.ingredientId,
        inventoryItemId: deductedDoc._id,
        canonicalQty: ing.canonicalQty,
        movementIdempotencyKey: movKey,
      });
      await usageRecord.save();

      if (payload?.__simulateLedgerFailureForIngredient === ing.ingredientId) {
        throw new Error('SIMULATED_LEDGER_FAILURE');
      }

      const movement = await FeedStockMovement.create({
        user: userId,
        farmId,
        inventoryItem: deductedDoc._id,
        ingredientId: ing.ingredientId,
        movementType: 'feed_usage',
        stockSource: 'usage',
        quantityAdded: -ing.canonicalQty,
        canonicalUnit: ing.canonicalUnit,
        enteredQuantity: ing.enteredQuantity,
        enteredUnit: ing.enteredUnit,
        balanceBefore,
        balanceAfter: roundQty(deductedDoc.quantity),
        recordedDate: feedingDate,
        notes: ing.notes || notes,
        usageRecord: usageRecord._id,
        recipientSummary,
        idempotencyKey: movKey,
        requestHash,
      });

      createdMovements.push(movement.toObject());
      resolvedIngredients.push({
        ingredientId: ing.ingredientId,
        feedName: ing.feedDef.name.en,
        feedNameTa: ing.feedDef.name.ta,
        category: ing.feedDef.category,
        enteredQuantity: ing.enteredQuantity,
        enteredUnit: ing.enteredUnit,
        normalizedQuantity: ing.canonicalQty,
        canonicalUnit: ing.canonicalUnit,
        balanceBefore,
        balanceAfter: roundQty(deductedDoc.quantity),
        movementId: movement.movementId,
        notes: ing.notes,
      });
    }

    usageRecord.ingredients = resolvedIngredients;
    usageRecord.processingStatus = 'completed';
    await usageRecord.save();

    for (const resolved of resolvedIngredients) {
      await safeEvaluateAlert({ userId, farmId, ingredientId: resolved.ingredientId });
    }

    return {
      usageRecord: usageRecord.toObject(),
      movements: createdMovements,
      idempotentHit: false,
    };
  } catch (err) {
    await compensateUsageOperation(usageRecord, userId, farmId);
    throw err;
  }
}

async function listFeedUsageHistory({
  userId,
  farmId,
  cattleId = null,
  ingredientId = null,
  startDate = null,
  endDate = null,
  page = 1,
  limit = 20,
}) {
  const query = { user: userId, farmId, processingStatus: 'completed' };
  if (cattleId && mongoose.Types.ObjectId.isValid(cattleId)) {
    query.cattleIds = cattleId;
  }
  if (ingredientId) {
    query['ingredients.ingredientId'] = String(ingredientId).trim();
  }
  if (startDate || endDate) {
    query.feedingDate = {};
    if (startDate) query.feedingDate.$gte = String(startDate).trim();
    if (endDate) query.feedingDate.$lte = String(endDate).trim();
  }

  const safeLimit = Math.min(50, Math.max(1, Number(limit) || 20));
  const safePage = Math.max(1, Number(page) || 1);
  const skip = (safePage - 1) * safeLimit;

  const [records, total] = await Promise.all([
    FeedUsageRecord.find(query)
      .sort({ feedingDate: -1, feedingTime: -1, createdAt: -1 })
      .skip(skip)
      .limit(safeLimit)
      .lean(),
    FeedUsageRecord.countDocuments(query),
  ]);

  return {
    records,
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      hasMore: skip + records.length < total,
    },
  };
}

async function getFeedUsageById({ userId, farmId, usageId }) {
  const query = { user: userId, farmId, processingStatus: 'completed' };
  if (mongoose.Types.ObjectId.isValid(usageId)) {
    query.$or = [{ _id: usageId }, { usageId }];
  } else {
    query.usageId = usageId;
  }
  const record = await FeedUsageRecord.findOne(query).lean();
  if (!record) {
    throw makeError(404, 'USAGE_RECORD_NOT_FOUND', 'Feed usage record not found.');
  }
  return record;
}

const WASTAGE_REASONS = new Set([
  'spoilage',
  'moisture_damage',
  'pest_damage',
  'expired_feed',
  'spillage',
  'contamination',
  'other',
]);

const CORRECTION_REASONS = new Set([
  'physical_count_difference',
  'incorrect_previous_entry',
  'measurement_difference',
  'unrecorded_loss',
  'other',
]);

async function recordFeedWastage({ userId, farmId, payload }) {
  const catalogue = loadFeedCatalogue();
  const ingredientId = String(payload?.ingredientId || '').trim();
  const feedDef = catalogue.feeds.find((f) => f.id === ingredientId);
  if (!feedDef) {
    throw makeError(400, 'INVALID_INGREDIENT', 'Valid catalogue ingredientId is required.');
  }

  const canonicalUnit = getCanonicalUnitForFeed(feedDef);
  const enteredQty = Number(payload?.quantity);
  const enteredUnit = String(payload?.unit || canonicalUnit).trim();
  const canonicalQty = convertToCanonical(enteredQty, enteredUnit, canonicalUnit);

  const reasonCode = String(payload?.reason || '').trim();
  if (!WASTAGE_REASONS.has(reasonCode)) {
    throw makeError(400, 'INVALID_WASTAGE_REASON', 'A valid wastage reason is required.');
  }
  const customReason = String(payload?.customReason || '').trim().slice(0, 150);
  if (reasonCode === 'other' && !customReason) {
    throw makeError(400, 'CUSTOM_REASON_REQUIRED', 'Please enter a custom reason when Other is selected.');
  }
  const reasonLabel = reasonCode === 'other' ? `other: ${customReason}` : reasonCode;

  const todayLocal = getTodayIsoKolkata();
  const recordedDate = String(payload?.recordedDate || todayLocal).trim();
  const recordedTimeRaw = String(payload?.recordedTime || getCurrentKolkataTimeHHmm()).trim();
  const { cleanTime, ts } = parseKolkataDateTime(recordedDate, recordedTimeRaw);
  if (ts.getTime() > Date.now() + 60_000) {
    throw makeError(400, 'FUTURE_TIMESTAMP_REJECTED', 'Future wastage date/time is not allowed.');
  }

  const notes = String(payload?.notes || '').trim().slice(0, 200);
  const idempotencyKey = String(payload?.idempotencyKey || '').trim();
  if (!idempotencyKey) {
    throw makeError(400, 'IDEMPOTENCY_KEY_REQUIRED', 'idempotencyKey is required.');
  }

  const requestHash = buildRequestHash({
    type: 'wastage',
    ingredientId,
    canonicalQty,
    canonicalUnit,
    reasonLabel,
    recordedDate,
    recordedTime: cleanTime,
    notes,
  });

  const existingMovement = await FeedStockMovement.findOne({ user: userId, farmId, idempotencyKey }).lean();
  if (existingMovement) {
    if (existingMovement.requestHash !== requestHash) {
      throw makeError(409, 'IDEMPOTENCY_CONFLICT', 'Idempotency key already used with a different wastage payload.');
    }
    const existingItem = await FeedStock.findById(existingMovement.inventoryItem).lean();
    return {
      item: existingItem ? formatInventoryItem(existingItem, feedDef) : null,
      movement: existingMovement,
      idempotentHit: true,
    };
  }

  let updatedDoc = null;
  let balanceBefore = 0;
  let prevThreshold = null;

  for (let attempt = 0; attempt < 6; attempt += 1) {
    const cur = await FeedStock.findOne({
      user: userId,
      farmId,
      ingredientId,
      isActive: { $ne: false },
    }).lean();
    if (!cur) {
      throw makeError(400, 'UNRECORDED_STOCK', `No stock recorded for ${feedDef.name.en}.`);
    }
    balanceBefore = roundQty(cur.quantity || 0);
    if (balanceBefore < canonicalQty) {
      const err = makeError(
        409,
        'INSUFFICIENT_STOCK',
        `Insufficient stock for wastage. Available: ${balanceBefore} ${canonicalUnit}, wasted: ${canonicalQty} ${canonicalUnit}.`
      );
      err.details = {
        ingredientId,
        feedName: feedDef.name.en,
        availableQuantity: balanceBefore,
        requestedQuantity: canonicalQty,
        unit: canonicalUnit,
      };
      throw err;
    }

    const nextQty = roundQty(balanceBefore - canonicalQty);
    prevThreshold = typeof cur.lowStockThreshold === 'number' ? cur.lowStockThreshold : null;
    const nextStatus = calculateStockStatus(nextQty, prevThreshold);

    const modified = await FeedStock.findOneAndUpdate(
      { _id: cur._id, user: userId, farmId, version: cur.version || 1, quantity: { $gte: canonicalQty } },
      { $set: { quantity: nextQty, stockStatus: nextStatus }, $inc: { version: 1 } },
      { new: true }
    ).lean();
    if (modified) {
      updatedDoc = modified;
      break;
    }
  }

  if (!updatedDoc) {
    throw makeError(409, 'CONCURRENT_UPDATE_CONFLICT', 'Concurrent stock update conflict. Please retry.');
  }

  try {
    if (payload?.__simulateLedgerFailure) {
      throw new Error('SIMULATED_LEDGER_FAILURE');
    }
    const movement = await FeedStockMovement.create({
      user: userId,
      farmId,
      inventoryItem: updatedDoc._id,
      ingredientId,
      movementType: 'wastage',
      stockSource: 'wastage',
      quantityAdded: -canonicalQty,
      canonicalUnit,
      enteredQuantity: enteredQty,
      enteredUnit,
      balanceBefore,
      balanceAfter: roundQty(updatedDoc.quantity),
      recordedDate,
      recordedTime: cleanTime,
      reason: reasonLabel,
      notes,
      idempotencyKey,
      requestHash,
    });
    await safeEvaluateAlert({ userId, farmId, ingredientId, stockDoc: updatedDoc });
    return {
      item: formatInventoryItem(updatedDoc, feedDef),
      movement: movement.toObject(),
      idempotentHit: false,
    };
  } catch (err) {
    const rollbackStatus = calculateStockStatus(balanceBefore, prevThreshold);
    await FeedStock.updateOne(
      { _id: updatedDoc._id, user: userId, farmId },
      { $set: { quantity: balanceBefore, stockStatus: rollbackStatus }, $inc: { version: 1 } }
    ).catch(() => {});
    if (err.code === 11000) {
      const hit = await FeedStockMovement.findOne({ user: userId, farmId, idempotencyKey }).lean();
      if (hit && hit.requestHash === requestHash) {
        const cur = await FeedStock.findById(hit.inventoryItem).lean();
        return { item: cur ? formatInventoryItem(cur, feedDef) : null, movement: hit, idempotentHit: true };
      }
      throw makeError(409, 'IDEMPOTENCY_CONFLICT', 'Duplicate idempotency key conflict.');
    }
    throw err;
  }
}

async function recordStockCorrection({ userId, farmId, payload }) {
  const catalogue = loadFeedCatalogue();
  const ingredientId = String(payload?.ingredientId || '').trim();
  const feedDef = catalogue.feeds.find((f) => f.id === ingredientId);
  if (!feedDef) {
    throw makeError(400, 'INVALID_INGREDIENT', 'Valid catalogue ingredientId is required.');
  }

  const canonicalUnit = getCanonicalUnitForFeed(feedDef);
  const rawActual = payload?.actualQuantity;
  if (rawActual === undefined || rawActual === null || rawActual === '') {
    throw makeError(400, 'ACTUAL_QUANTITY_REQUIRED', 'Actual physically measured quantity is required.');
  }
  const actualNum = Number(rawActual);
  if (!Number.isFinite(actualNum) || actualNum < 0) {
    throw makeError(400, 'INVALID_QUANTITY', 'Actual stock quantity must be a non-negative number.');
  }
  const enteredUnit = String(payload?.unit || canonicalUnit).trim();
  const actualCanonical =
    actualNum === 0
      ? (convertToCanonical(1, enteredUnit, canonicalUnit), 0) // validate unit compatibility cleanly
      : convertToCanonical(actualNum, enteredUnit, canonicalUnit);

  const reasonCode = String(payload?.reason || '').trim();
  if (!CORRECTION_REASONS.has(reasonCode)) {
    throw makeError(400, 'INVALID_CORRECTION_REASON', 'A valid correction reason is required.');
  }
  const customReason = String(payload?.customReason || '').trim().slice(0, 150);
  if (reasonCode === 'other' && !customReason) {
    throw makeError(400, 'CUSTOM_REASON_REQUIRED', 'Please enter a custom explanation when Other is selected.');
  }
  const reasonLabel = reasonCode === 'other' ? `other: ${customReason}` : reasonCode;

  const todayLocal = getTodayIsoKolkata();
  const recordedDate = String(payload?.recordedDate || todayLocal).trim();
  const recordedTimeRaw = String(payload?.recordedTime || getCurrentKolkataTimeHHmm()).trim();
  const { cleanTime, ts } = parseKolkataDateTime(recordedDate, recordedTimeRaw);
  if (ts.getTime() > Date.now() + 60_000) {
    throw makeError(400, 'FUTURE_TIMESTAMP_REJECTED', 'Future correction date/time is not allowed.');
  }

  const expectedVersion =
    payload?.expectedVersion !== undefined && payload?.expectedVersion !== null
      ? Number(payload.expectedVersion)
      : null;
  const notes = String(payload?.notes || '').trim().slice(0, 200);
  const idempotencyKey = String(payload?.idempotencyKey || '').trim();
  if (!idempotencyKey) {
    throw makeError(400, 'IDEMPOTENCY_KEY_REQUIRED', 'idempotencyKey is required.');
  }

  const requestHash = buildRequestHash({
    type: 'stock_correction',
    ingredientId,
    actualCanonical,
    canonicalUnit,
    reasonLabel,
    recordedDate,
    recordedTime: cleanTime,
    notes,
  });

  const existingMovement = await FeedStockMovement.findOne({ user: userId, farmId, idempotencyKey }).lean();
  if (existingMovement) {
    if (existingMovement.requestHash !== requestHash) {
      throw makeError(409, 'IDEMPOTENCY_CONFLICT', 'Idempotency key already used with a different correction payload.');
    }
    const existingItem = await FeedStock.findById(existingMovement.inventoryItem).lean();
    return {
      item: existingItem ? formatInventoryItem(existingItem, feedDef) : null,
      movement: existingMovement,
      idempotentHit: true,
    };
  }

  const cur = await FeedStock.findOne({
    user: userId,
    farmId,
    ingredientId,
    isActive: { $ne: false },
  }).lean();
  if (!cur) {
    throw makeError(400, 'UNRECORDED_STOCK', 'No stock recorded yet. Use Opening Stock to initialize this ingredient.');
  }

  const curVersion = cur.version || 1;
  if (expectedVersion !== null && curVersion !== expectedVersion) {
    const err = makeError(
      409,
      'STALE_STOCK_CORRECTION',
      'Stock changed since you opened the correction screen. Please refresh and reconfirm.'
    );
    err.details = {
      ingredientId,
      currentQuantity: roundQty(cur.quantity || 0),
      currentVersion: curVersion,
      unit: canonicalUnit,
    };
    throw err;
  }

  const balanceBefore = roundQty(cur.quantity || 0);
  if (actualCanonical === balanceBefore) {
    throw makeError(400, 'NO_CORRECTION_REQUIRED', 'Measured quantity equals recorded stock; no correction required.');
  }

  const delta = roundQty(actualCanonical - balanceBefore);
  const prevThreshold = typeof cur.lowStockThreshold === 'number' ? cur.lowStockThreshold : null;
  const nextStatus = calculateStockStatus(actualCanonical, prevThreshold);

  const updatedDoc = await FeedStock.findOneAndUpdate(
    { _id: cur._id, user: userId, farmId, version: curVersion },
    { $set: { quantity: actualCanonical, stockStatus: nextStatus }, $inc: { version: 1 } },
    { new: true }
  ).lean();

  if (!updatedDoc) {
    throw makeError(
      409,
      'STALE_STOCK_CORRECTION',
      'Stock was updated concurrently. Please refresh and reconfirm.'
    );
  }

  try {
    if (payload?.__simulateLedgerFailure) {
      throw new Error('SIMULATED_LEDGER_FAILURE');
    }
    const movement = await FeedStockMovement.create({
      user: userId,
      farmId,
      inventoryItem: updatedDoc._id,
      ingredientId,
      movementType: 'stock_correction',
      stockSource: 'correction',
      quantityAdded: delta,
      canonicalUnit,
      enteredQuantity: actualNum,
      enteredUnit,
      balanceBefore,
      balanceAfter: actualCanonical,
      recordedDate,
      recordedTime: cleanTime,
      reason: reasonLabel,
      expectedVersion: curVersion,
      notes,
      idempotencyKey,
      requestHash,
    });
    await safeEvaluateAlert({ userId, farmId, ingredientId, stockDoc: updatedDoc });
    return {
      item: formatInventoryItem(updatedDoc, feedDef),
      movement: movement.toObject(),
      idempotentHit: false,
    };
  } catch (err) {
    const rollbackStatus = calculateStockStatus(balanceBefore, prevThreshold);
    await FeedStock.updateOne(
      { _id: updatedDoc._id, user: userId, farmId },
      { $set: { quantity: balanceBefore, stockStatus: rollbackStatus }, $inc: { version: 1 } }
    ).catch(() => {});
    if (err.code === 11000) {
      const hit = await FeedStockMovement.findOne({ user: userId, farmId, idempotencyKey }).lean();
      if (hit && hit.requestHash === requestHash) {
        const latest = await FeedStock.findById(hit.inventoryItem).lean();
        return { item: latest ? formatInventoryItem(latest, feedDef) : null, movement: hit, idempotentHit: true };
      }
      throw makeError(409, 'IDEMPOTENCY_CONFLICT', 'Duplicate idempotency key conflict.');
    }
    throw err;
  }
}

async function getFeedAnalytics({ userId, farmId, from = null, to = null, cattleId = null }) {
  const catalogue = loadFeedCatalogue();
  const byId = new Map(catalogue.feeds.map((f) => [f.id, f]));

  const todayLocal = getTodayIsoKolkata();
  const defaultFrom = `${todayLocal.slice(0, 7)}-01`;
  const fromDate = from ? String(from).trim() : defaultFrom;
  const toDate = to ? String(to).trim() : todayLocal;

  if (!isValidIsoDate(fromDate) || !isValidIsoDate(toDate) || fromDate > toDate) {
    throw makeError(400, 'INVALID_DATE_RANGE', 'Invalid from/to date range (YYYY-MM-DD, from <= to).');
  }
  if (cattleId && !mongoose.Types.ObjectId.isValid(cattleId)) {
    throw makeError(400, 'INVALID_CATTLE_ID', 'Invalid cattleId.');
  }

  const usageQuery = {
    user: userId,
    farmId,
    processingStatus: 'completed',
    feedingDate: { $gte: fromDate, $lte: toDate },
  };
  if (cattleId) usageQuery.cattleIds = cattleId;

  const movementQuery = {
    user: userId,
    farmId,
    recordedDate: { $gte: fromDate, $lte: toDate },
    movementType: { $in: ['opening_stock', 'stock_addition', 'wastage', 'stock_correction'] },
  };

  const [usageRecords, movements, currentStocks] = await Promise.all([
    FeedUsageRecord.find(usageQuery).sort({ feedingDate: 1, feedingTime: 1 }).lean(),
    FeedStockMovement.find(movementQuery).sort({ recordedDate: 1, createdAt: 1 }).lean(),
    FeedStock.find({ user: userId, farmId, isActive: { $ne: false } }).lean(),
  ]);

  const currentStockByIng = new Map();
  for (const st of currentStocks) {
    if (st.ingredientId) currentStockByIng.set(st.ingredientId, st);
  }

  const consumedTotals = { massKg: 0, volumeLiters: 0 };
  const purchasedTotals = { massKg: 0, volumeLiters: 0 };
  const ownFarmTotals = { massKg: 0, volumeLiters: 0 };
  const openingStockTotals = { massKg: 0, volumeLiters: 0 };
  const wastedTotals = { massKg: 0, volumeLiters: 0 };
  const correctionNetTotals = { massKg: 0, volumeLiters: 0 };

  let recordedPurchaseExpenditureINR = 0;
  let linkedFinanceExpenditureINR = 0;
  let unlinkedPurchaseExpenditureINR = 0;
  let pricedPurchaseCount = 0;
  let missingPricePurchaseCount = 0;
  let unpricedOpeningOrOwnCount = 0;

  const feedingDays = new Set();
  const dailyConsumptionMap = new Map();
  const dailyExpenditureMap = new Map();
  const wastageReasonMap = new Map();
  const ingredientMap = new Map();
  const cattleMap = new Map();

  const ensureIng = (ingredientId, fallbackUnit = 'kg') => {
    if (!ingredientMap.has(ingredientId)) {
      const def = byId.get(ingredientId);
      const st = currentStockByIng.get(ingredientId);
      const unit = st?.unit || (def ? getCanonicalUnitForFeed(def) : fallbackUnit);
      ingredientMap.set(ingredientId, {
        ingredientId,
        feedName: def?.name?.en || st?.feedName || ingredientId,
        feedNameTa: def?.name?.ta || def?.name?.en || st?.feedName || ingredientId,
        category: def?.category || st?.feedType || 'commercial_feed',
        canonicalUnit: unit,
        consumedQty: 0,
        wastedQty: 0,
        purchasedQty: 0,
        currentStockQty: st ? roundQty(st.quantity || 0) : null,
        recordedExpenditureINR: null,
        _pricedAddedQty: 0,
        _pricedAddedCost: 0,
      });
    }
    return ingredientMap.get(ingredientId);
  };

  for (const rec of usageRecords) {
    feedingDays.add(rec.feedingDate);
    if (!dailyConsumptionMap.has(rec.feedingDate)) {
      dailyConsumptionMap.set(rec.feedingDate, { date: rec.feedingDate, massKg: 0, volumeLiters: 0 });
    }
    const dayRow = dailyConsumptionMap.get(rec.feedingDate);

    const recKey =
      rec.recipientType === 'group' && rec.groupId
        ? `group:${rec.groupId}`
        : rec.cattleIds?.length === 1
        ? `cattle:${String(rec.cattleIds[0])}`
        : `multi:${(rec.cattleIds || []).map(String).sort().join(',')}`;

    if (!cattleMap.has(recKey)) {
      cattleMap.set(recKey, {
        key: recKey,
        recipientType: rec.recipientType,
        cattleId: rec.cattleIds?.length === 1 ? String(rec.cattleIds[0]) : null,
        name:
          rec.recipientType === 'group' && rec.groupName
            ? rec.groupName
            : (rec.cattleNamesSnapshot || []).join(', ') || 'Cattle',
        sessionsCount: 0,
        ingredientsMap: new Map(),
      });
    }
    const cEntry = cattleMap.get(recKey);
    cEntry.sessionsCount += 1;

    for (const ing of rec.ingredients || []) {
      const qty = roundQty(ing.normalizedQuantity || 0);
      const unit = ing.canonicalUnit || 'kg';
      if (unit === 'liters') {
        consumedTotals.volumeLiters = roundQty(consumedTotals.volumeLiters + qty);
        dayRow.volumeLiters = roundQty(dayRow.volumeLiters + qty);
      } else {
        consumedTotals.massKg = roundQty(consumedTotals.massKg + qty);
        dayRow.massKg = roundQty(dayRow.massKg + qty);
      }

      const ingRow = ensureIng(ing.ingredientId, unit);
      ingRow.consumedQty = roundQty(ingRow.consumedQty + qty);

      if (!cEntry.ingredientsMap.has(ing.ingredientId)) {
        cEntry.ingredientsMap.set(ing.ingredientId, {
          ingredientId: ing.ingredientId,
          feedName: ing.feedName,
          feedNameTa: ing.feedNameTa || ing.feedName,
          quantity: 0,
          unit,
        });
      }
      const cIng = cEntry.ingredientsMap.get(ing.ingredientId);
      cIng.quantity = roundQty(cIng.quantity + qty);
    }
  }

  for (const mov of movements) {
    const qty = roundQty(mov.quantityAdded || 0);
    const absQty = roundQty(Math.abs(qty));
    const unit = mov.canonicalUnit || 'kg';
    const ingRow = ensureIng(mov.ingredientId, unit);

    if (mov.movementType === 'opening_stock') {
      unpricedOpeningOrOwnCount += 1;
      if (unit === 'liters') openingStockTotals.volumeLiters = roundQty(openingStockTotals.volumeLiters + absQty);
      else openingStockTotals.massKg = roundQty(openingStockTotals.massKg + absQty);
    } else if (mov.movementType === 'stock_addition') {
      if (mov.stockSource === 'purchased') {
        if (unit === 'liters') purchasedTotals.volumeLiters = roundQty(purchasedTotals.volumeLiters + absQty);
        else purchasedTotals.massKg = roundQty(purchasedTotals.massKg + absQty);
        ingRow.purchasedQty = roundQty(ingRow.purchasedQty + absQty);

        if (typeof mov.totalPurchaseCost === 'number' && Number.isFinite(mov.totalPurchaseCost)) {
          pricedPurchaseCount += 1;
          recordedPurchaseExpenditureINR = Math.round((recordedPurchaseExpenditureINR + mov.totalPurchaseCost) * 100) / 100;
          if (mov.financeStatus === 'recorded' && mov.linkedFinanceEntryId) {
            linkedFinanceExpenditureINR = Math.round((linkedFinanceExpenditureINR + mov.totalPurchaseCost) * 100) / 100;
          } else {
            unlinkedPurchaseExpenditureINR = Math.round((unlinkedPurchaseExpenditureINR + mov.totalPurchaseCost) * 100) / 100;
          }
          ingRow.recordedExpenditureINR =
            Math.round(((ingRow.recordedExpenditureINR || 0) + mov.totalPurchaseCost) * 100) / 100;
          ingRow._pricedAddedQty = roundQty(ingRow._pricedAddedQty + absQty);
          ingRow._pricedAddedCost = Math.round((ingRow._pricedAddedCost + mov.totalPurchaseCost) * 100) / 100;

          if (!dailyExpenditureMap.has(mov.recordedDate)) {
            dailyExpenditureMap.set(mov.recordedDate, { date: mov.recordedDate, expenditureINR: 0 });
          }
          const dExp = dailyExpenditureMap.get(mov.recordedDate);
          dExp.expenditureINR = Math.round((dExp.expenditureINR + mov.totalPurchaseCost) * 100) / 100;
        } else {
          missingPricePurchaseCount += 1;
        }
      } else {
        unpricedOpeningOrOwnCount += 1;
        if (unit === 'liters') ownFarmTotals.volumeLiters = roundQty(ownFarmTotals.volumeLiters + absQty);
        else ownFarmTotals.massKg = roundQty(ownFarmTotals.massKg + absQty);
      }
    } else if (mov.movementType === 'wastage') {
      if (unit === 'liters') wastedTotals.volumeLiters = roundQty(wastedTotals.volumeLiters + absQty);
      else wastedTotals.massKg = roundQty(wastedTotals.massKg + absQty);
      ingRow.wastedQty = roundQty(ingRow.wastedQty + absQty);

      const rKey = mov.reason || 'other';
      if (!wastageReasonMap.has(rKey)) {
        wastageReasonMap.set(rKey, { reason: rKey, massKg: 0, volumeLiters: 0, count: 0 });
      }
      const wr = wastageReasonMap.get(rKey);
      wr.count += 1;
      if (unit === 'liters') wr.volumeLiters = roundQty(wr.volumeLiters + absQty);
      else wr.massKg = roundQty(wr.massKg + absQty);
    } else if (mov.movementType === 'stock_correction') {
      if (unit === 'liters') correctionNetTotals.volumeLiters = roundQty(correctionNetTotals.volumeLiters + qty);
      else correctionNetTotals.massKg = roundQty(correctionNetTotals.massKg + qty);
    }
  }

  for (const st of currentStocks) {
    if (st.ingredientId && !ingredientMap.has(st.ingredientId)) {
      ensureIng(st.ingredientId, st.unit || 'kg');
    }
  }

  let consumptionCost = {
    available: false,
    amountINR: null,
    method: 'weighted_average_cost',
    reason: 'Consumption cost unavailable — insufficient cost records.',
  };
  const consumedIngredients = Array.from(ingredientMap.values()).filter((i) => i.consumedQty > 0);
  if (
    consumedIngredients.length > 0 &&
    missingPricePurchaseCount === 0 &&
    unpricedOpeningOrOwnCount === 0 &&
    consumedIngredients.every((i) => i._pricedAddedQty > 0)
  ) {
    let totalConsumedCost = 0;
    for (const ing of consumedIngredients) {
      const avgUnitCost = ing._pricedAddedCost / ing._pricedAddedQty;
      totalConsumedCost += ing.consumedQty * avgUnitCost;
    }
    consumptionCost = {
      available: true,
      amountINR: Math.round(totalConsumedCost * 100) / 100,
      method: 'weighted_average_cost',
      reason: null,
    };
  }

  const recordedFeedingDays = feedingDays.size;
  const massDenom = roundQty(consumedTotals.massKg + wastedTotals.massKg);
  const volDenom = roundQty(consumedTotals.volumeLiters + wastedTotals.volumeLiters);

  const ingredientBreakdown = Array.from(ingredientMap.values()).map(
    ({ _pricedAddedQty, _pricedAddedCost, ...rest }) => rest
  );

  const cattleConsumption = Array.from(cattleMap.values()).map((c) => ({
    key: c.key,
    recipientType: c.recipientType,
    cattleId: c.cattleId,
    name: c.name,
    sessionsCount: c.sessionsCount,
    ingredients: Array.from(c.ingredientsMap.values()),
  }));

  return {
    dateRange: { from: fromDate, to: toDate },
    lastUpdatedAt: new Date().toISOString(),
    consumedTotals,
    purchasedTotals,
    ownFarmTotals,
    openingStockTotals,
    wastedTotals,
    correctionNetTotals,
    recordedPurchaseExpenditureINR:
      pricedPurchaseCount > 0 ? recordedPurchaseExpenditureINR : null,
    financeBreakdown: {
      recordedPurchaseExpenditureINR: pricedPurchaseCount > 0 ? recordedPurchaseExpenditureINR : 0,
      linkedFinanceExpenditureINR,
      unlinkedPurchaseExpenditureINR,
    },
    costCompleteness: {
      pricedPurchaseCount,
      missingPricePurchaseCount,
      unpricedOpeningOrOwnCount,
    },
    consumptionCost,
    averageDailyRecorded: {
      recordedFeedingDays,
      massKgPerRecordedDay:
        recordedFeedingDays > 0 ? roundQty(consumedTotals.massKg / recordedFeedingDays) : null,
      volumeLitersPerRecordedDay:
        recordedFeedingDays > 0 ? roundQty(consumedTotals.volumeLiters / recordedFeedingDays) : null,
    },
    wastageShare: {
      massPct: massDenom > 0 ? Math.round((wastedTotals.massKg / massDenom) * 10000) / 100 : null,
      volumePct: volDenom > 0 ? Math.round((wastedTotals.volumeLiters / volDenom) * 10000) / 100 : null,
    },
    ingredientBreakdown,
    consumptionTrends: Array.from(dailyConsumptionMap.values()).sort((a, b) =>
      a.date < b.date ? -1 : 1
    ),
    expenditureTrends: Array.from(dailyExpenditureMap.values()).sort((a, b) =>
      a.date < b.date ? -1 : 1
    ),
    wastageByReason: Array.from(wastageReasonMap.values()),
    cattleConsumption,
  };
}

async function reconcilePendingFeedUsage() {
  const pending = await FeedUsageRecord.find({ processingStatus: 'pending' });
  let reconciled = 0;
  for (const rec of pending) {
    const deductions = Array.isArray(rec.appliedDeductions) ? rec.appliedDeductions : [];
    for (const d of deductions) {
      const existingMov = d.movementIdempotencyKey
        ? await FeedStockMovement.findOne({ user: rec.user, farmId: rec.farmId, idempotencyKey: d.movementIdempotencyKey }).lean()
        : null;
      if (!existingMov && d.inventoryItemId && d.canonicalQty > 0) {
        await FeedStock.updateOne(
          { _id: d.inventoryItemId, user: rec.user, farmId: rec.farmId },
          { $inc: { quantity: d.canonicalQty, version: 1 } }
        );
      }
    }
    rec.processingStatus = 'failed';
    await rec.save();
    reconciled += 1;
  }
  return { checked: pending.length, reconciled };
}

module.exports = {
  getCanonicalUnitForFeed,
  convertToCanonical,
  convertThresholdToCanonical,
  calculateStockStatus,
  getFarmInventory,
  getIngredientInventory,
  addFeedStock,
  updateLowStockThreshold,
  getStockTransactions,
  recordFeedUsage,
  listFeedUsageHistory,
  getFeedUsageById,
  recordFeedWastage,
  recordStockCorrection,
  getFeedAnalytics,
  reconcilePendingFeedUsage,
};
