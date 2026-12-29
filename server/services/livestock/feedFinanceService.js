const FarmFinanceEntry = require('../../models/FarmFinanceEntry');
const FarmFinancePayment = require('../../models/FarmFinancePayment');
const FeedStockMovement = require('../../models/FeedStockMovement');
const { loadFeedCatalogue } = require('./feedCatalogueService');

const MASS_FACTORS = { kg: 1, g: 0.001 };
const VOLUME_FACTORS = { liters: 1, l: 1, ml: 0.001 };

function makeError(statusCode, code, message) {
  const err = new Error(message);
  err.statusCode = statusCode;
  err.code = code;
  return err;
}

function getFeedById(ingredientId) {
  const catalogue = loadFeedCatalogue();
  return catalogue.feeds.find((f) => f.id === ingredientId) || null;
}

/**
 * Compute server-verified purchase cost using integer paise arithmetic.
 * Distinguishes missing price (null) from explicit zero cost (0).
 */
function computePurchaseCostInr({ canonicalQty, canonicalUnit, rawUnitPrice, priceBasisUnit }) {
  if (rawUnitPrice === null || rawUnitPrice === undefined || rawUnitPrice === '') {
    return {
      hasPrice: false,
      unitPricePerCanonical: null,
      totalPurchaseCost: null,
      totalPaise: null,
      resolvedBasisUnit: canonicalUnit,
    };
  }

  const parsedPrice = Number(rawUnitPrice);
  if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
    throw makeError(400, 'INVALID_UNIT_PRICE', 'Unit price must be a non-negative finite number.');
  }

  const basisRaw = String(priceBasisUnit || canonicalUnit).trim().toLowerCase();
  let factorToCanonical = 1;
  let resolvedBasisUnit = canonicalUnit;

  if (canonicalUnit === 'kg') {
    if (!(basisRaw in MASS_FACTORS)) {
      throw makeError(400, 'INCOMPATIBLE_PRICE_UNIT', `Price unit '${basisRaw}' is incompatible with kg.`);
    }
    factorToCanonical = MASS_FACTORS[basisRaw];
    resolvedBasisUnit = basisRaw;
  } else {
    if (!(basisRaw in VOLUME_FACTORS)) {
      throw makeError(400, 'INCOMPATIBLE_PRICE_UNIT', `Price unit '${basisRaw}' is incompatible with liters.`);
    }
    factorToCanonical = VOLUME_FACTORS[basisRaw];
    resolvedBasisUnit = basisRaw === 'l' ? 'liters' : basisRaw;
  }

  // Price per canonical unit (INR per kg or INR per liter)
  // e.g. ₹100 per kg -> 100 / 1 = 100; ₹10 per 1 g -> 10 / 0.001 = 10000
  const pricePerCanonical = parsedPrice / factorToCanonical;
  const totalPaise = Math.round(Number(canonicalQty) * pricePerCanonical * 100);
  const totalPurchaseCost = totalPaise / 100;

  return {
    hasPrice: true,
    unitPricePerCanonical: Math.round(pricePerCanonical * 1000) / 1000,
    totalPurchaseCost,
    totalPaise,
    resolvedBasisUnit,
  };
}

function buildFinanceDescription(feedDef, movement) {
  const name = feedDef?.name?.en || movement.ingredientId;
  return `Feed purchase: ${name} (${movement.enteredQuantity} ${movement.enteredUnit})`;
}

async function syncPurchaseToFarmFinance({
  userId,
  farmId,
  movementId,
  simulateFinanceFailure = false,
  simulateLinkageFailure = false,
}) {
  const movement = await FeedStockMovement.findOne({ user: userId, farmId, movementId });
  if (!movement) {
    throw makeError(404, 'MOVEMENT_NOT_FOUND', 'Feed stock movement not found.');
  }
  if (movement.stockSource !== 'purchased') {
    return { ok: true, financeStatus: 'not_applicable', financeEntry: null, movement: movement.toObject() };
  }
  if (!movement.totalPurchaseCost || movement.totalPurchaseCost <= 0) {
    return {
      ok: true,
      financeStatus: movement.unitPrice === 0 ? 'not_recorded' : 'cost_unavailable',
      financeEntry: null,
      movement: movement.toObject(),
    };
  }
  if (movement.financeStatus === 'recorded' && movement.linkedFinanceEntryId) {
    const existing = await FarmFinanceEntry.findOne({
      userId,
      farmId,
      entryId: movement.linkedFinanceEntryId,
    }).lean();
    if (existing) {
      return { ok: true, financeStatus: 'recorded', financeEntry: existing, movement: movement.toObject() };
    }
  }

  const feedDef = getFeedById(movement.ingredientId);
  const feedName = feedDef?.name?.en || movement.ingredientId;
  const sourceKey = `feed_mov:${movement.movementId}`;
  let entry = null;

  try {
    if (simulateFinanceFailure) {
      throw new Error('SIMULATED_FINANCE_FAILURE');
    }

    // First check if already created (recovery / concurrent retry)
    entry = await FarmFinanceEntry.findOne({
      userId,
      farmId,
      $or: [{ sourceMovementId: movement.movementId }, { idempotencyKey: sourceKey }],
    });

    if (!entry) {
      const totalPaise = Math.round(Number(movement.totalPurchaseCost || 0) * 100);
      const payStatus = movement.paymentStatus || 'paid';
      const settledPaise = payStatus === 'pending' ? 0 : totalPaise;
      const outstandingPaise = Math.max(0, totalPaise - settledPaise);
      const dairyStatus =
        outstandingPaise === 0 ? 'paid' : settledPaise > 0 ? 'partially_paid' : 'unpaid';

      try {
        entry = await FarmFinanceEntry.create({
          farmId,
          userId,
          enterpriseType: 'dairy',
          type: 'expense',
          category: 'feed_purchase',
          customCategory: '',
          title: `Feed purchase: ${feedName}`,
          amountInr: movement.totalPurchaseCost,
          totalAmountPaise: totalPaise,
          settledAmountPaise: settledPaise,
          outstandingAmountPaise: outstandingPaise,
          date: new Date(`${movement.recordedDate}T12:00:00.000+05:30`),
          transactionDate: movement.recordedDate,
          dairyPaymentStatus: dairyStatus,
          description: buildFinanceDescription(feedDef, movement),
          sourceModule: 'livestock_feed_inventory',
          sourceMovementId: movement.movementId,
          sourceEventId: sourceKey,
          sourceIngredientId: movement.ingredientId,
          sourceIngredientName: feedName,
          sourceQuantity: movement.enteredQuantity,
          sourceUnit: movement.enteredUnit,
          supplier: movement.supplier || '',
          paymentMethod: settledPaise > 0 ? movement.paymentMethod || null : null,
          paymentStatus: payStatus,
          billNumber: movement.billNumber || '',
          isLockedFromInventory: true,
          idempotencyKey: sourceKey,
        });

        if (settledPaise > 0) {
          await FarmFinancePayment.create({
            user: userId,
            farmId,
            transactionId: entry.entryId,
            amountPaise: settledPaise,
            amountInr: settledPaise / 100,
            direction: 'outflow',
            paymentDate: movement.recordedDate,
            paymentTimestamp: new Date(`${movement.recordedDate}T12:00:00.000+05:30`),
            paymentMethod: movement.paymentMethod || null,
            notes: `Feed purchase: ${feedName}`,
            idempotencyKey: `init:${entry.entryId}`,
            requestHash: sourceKey,
          }).catch(() => {});
        }
      } catch (dupErr) {
        if (dupErr && dupErr.code === 11000) {
          entry = await FarmFinanceEntry.findOne({
            userId,
            farmId,
            $or: [{ sourceMovementId: movement.movementId }, { idempotencyKey: sourceKey }],
          });
        } else {
          throw dupErr;
        }
      }
    }
  } catch (err) {
    await FeedStockMovement.updateOne(
      { _id: movement._id, user: userId, farmId },
      {
        $set: {
          financeStatus: 'needs_attention',
          financeError: err?.message || 'Finance recording failed.',
        },
      }
    ).catch(() => {});
    const updatedMov = await FeedStockMovement.findById(movement._id).lean();
    return {
      ok: false,
      financeStatus: 'needs_attention',
      financeEntry: null,
      movement: updatedMov,
      error: err?.message || 'Finance recording failed.',
    };
  }

  try {
    if (simulateLinkageFailure) {
      throw new Error('SIMULATED_LINKAGE_FAILURE');
    }
    const now = new Date();
    await FeedStockMovement.updateOne(
      { _id: movement._id, user: userId, farmId },
      {
        $set: {
          recordInFarmFinance: true,
          financeStatus: 'recorded',
          linkedFinanceEntryId: entry.entryId,
          financeError: '',
          financeSyncedAt: now,
        },
      }
    );
    const updatedMov = await FeedStockMovement.findById(movement._id).lean();
    return {
      ok: true,
      financeStatus: 'recorded',
      financeEntry: entry.toObject ? entry.toObject() : entry,
      movement: updatedMov,
    };
  } catch (linkErr) {
    await FeedStockMovement.updateOne(
      { _id: movement._id, user: userId, farmId },
      {
        $set: {
          financeStatus: 'pending_sync',
          financeError: linkErr?.message || 'Linkage update pending.',
        },
      }
    ).catch(() => {});
    const updatedMov = await FeedStockMovement.findById(movement._id).lean();
    return {
      ok: false,
      financeStatus: 'pending_sync',
      financeEntry: entry.toObject ? entry.toObject() : entry,
      movement: updatedMov,
      error: linkErr?.message || 'Linkage update pending.',
    };
  }
}

async function reconcilePendingFeedFinance({ userId = null, farmId = null } = {}) {
  const filter = {
    stockSource: 'purchased',
    recordInFarmFinance: true,
    totalPurchaseCost: { $gt: 0 },
    financeStatus: { $in: ['pending_sync', 'needs_attention'] },
  };
  if (userId) filter.user = userId;
  if (farmId) filter.farmId = farmId;

  const pending = await FeedStockMovement.find(filter).lean();
  let recovered = 0;
  for (const mov of pending) {
    const res = await syncPurchaseToFarmFinance({
      userId: mov.user,
      farmId: mov.farmId,
      movementId: mov.movementId,
    });
    if (res.ok) recovered += 1;
  }
  return { checked: pending.length, recovered };
}

async function getLinkedFinanceEntry({ userId, farmId, movementId }) {
  const movement = await FeedStockMovement.findOne({ user: userId, farmId, movementId }).lean();
  if (!movement) throw makeError(404, 'MOVEMENT_NOT_FOUND', 'Feed stock movement not found.');
  let entry = null;
  if (movement.linkedFinanceEntryId) {
    entry = await FarmFinanceEntry.findOne({
      userId,
      farmId,
      entryId: movement.linkedFinanceEntryId,
    }).lean();
  }
  return { movement, financeEntry: entry };
}

async function getFinanceReconciliationList({ userId, farmId }) {
  const movements = await FeedStockMovement.find({
    user: userId,
    farmId,
    stockSource: 'purchased',
    totalPurchaseCost: { $gt: 0 },
    financeStatus: { $in: ['not_recorded', 'pending_sync', 'needs_attention', 'not_applicable'] },
  })
    .sort({ recordedDate: -1, createdAt: -1 })
    .limit(50)
    .lean();

  const manualExpenses = await FarmFinanceEntry.find({
    userId,
    farmId,
    type: 'expense',
    $or: [{ sourceMovementId: null }, { sourceMovementId: { $exists: false } }],
  })
    .sort({ date: -1 })
    .limit(100)
    .lean();

  const items = movements.map((m) => {
    const feedDef = getFeedById(m.ingredientId);
    const movTime = new Date(`${m.recordedDate}T12:00:00.000+05:30`).getTime();
    const candidates = manualExpenses.filter((e) => {
      const diffDays = Math.abs(new Date(e.date).getTime() - movTime) / 86_400_000;
      const amtDiff = Math.abs(Number(e.amountInr) - Number(m.totalPurchaseCost));
      return diffDays <= 3 && amtDiff <= 1;
    });
    return {
      movement: m,
      feedName: feedDef?.name?.en || m.ingredientId,
      feedNameTa: feedDef?.name?.ta || '',
      candidateExpenses: candidates,
    };
  });

  return { items };
}

async function linkExistingManualExpense({ userId, farmId, movementId, entryId }) {
  const movement = await FeedStockMovement.findOne({ user: userId, farmId, movementId });
  if (!movement) throw makeError(404, 'MOVEMENT_NOT_FOUND', 'Feed stock movement not found.');
  if (movement.stockSource !== 'purchased' || !movement.totalPurchaseCost || movement.totalPurchaseCost <= 0) {
    throw makeError(400, 'NOT_ELIGIBLE_FOR_FINANCE', 'Only priced purchased movements can be linked to Farm Finance.');
  }
  if (movement.linkedFinanceEntryId && movement.financeStatus === 'recorded') {
    throw makeError(409, 'ALREADY_LINKED', 'This stock purchase is already linked to a Farm Finance entry.');
  }

  const entry = await FarmFinanceEntry.findOne({ userId, farmId, entryId });
  if (!entry) throw makeError(404, 'FINANCE_ENTRY_NOT_FOUND', 'Farm Finance entry not found in this farm.');
  if (entry.type !== 'expense') {
    throw makeError(400, 'INVALID_EXPENSE_TYPE', 'Only expense entries can be linked to a feed purchase.');
  }
  if (entry.sourceMovementId && entry.sourceMovementId !== movement.movementId) {
    throw makeError(409, 'EXPENSE_ALREADY_LINKED', 'This finance entry is already linked to another stock movement.');
  }

  const feedDef = getFeedById(movement.ingredientId);
  entry.sourceModule = 'livestock_feed_inventory';
  entry.sourceMovementId = movement.movementId;
  entry.sourceIngredientId = movement.ingredientId;
  entry.sourceIngredientName = feedDef?.name?.en || movement.ingredientId;
  entry.sourceQuantity = movement.enteredQuantity;
  entry.sourceUnit = movement.enteredUnit;
  entry.isLockedFromInventory = true;
  await entry.save();

  movement.recordInFarmFinance = true;
  movement.financeStatus = 'recorded';
  movement.linkedFinanceEntryId = entry.entryId;
  movement.financeError = '';
  movement.financeSyncedAt = new Date();
  await movement.save();

  return { movement: movement.toObject(), financeEntry: entry.toObject() };
}

async function skipFinanceForMovement({ userId, farmId, movementId }) {
  const movement = await FeedStockMovement.findOne({ user: userId, farmId, movementId });
  if (!movement) throw makeError(404, 'MOVEMENT_NOT_FOUND', 'Feed stock movement not found.');
  if (movement.financeStatus === 'recorded' && movement.linkedFinanceEntryId) {
    throw makeError(409, 'ALREADY_LINKED', 'Cannot skip an already-linked finance record.');
  }
  movement.recordInFarmFinance = false;
  movement.financeStatus = 'not_recorded';
  movement.financeError = '';
  await movement.save();
  return { movement: movement.toObject() };
}

module.exports = {
  computePurchaseCostInr,
  syncPurchaseToFarmFinance,
  reconcilePendingFeedFinance,
  getLinkedFinanceEntry,
  getFinanceReconciliationList,
  linkExistingManualExpense,
  skipFinanceForMovement,
};
