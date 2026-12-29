const crypto = require('crypto');
const fs = require('fs');
const PDFDocument = require('pdfkit');
const FarmFinanceEntry = require('../../models/FarmFinanceEntry');
const FarmFinancePayment = require('../../models/FarmFinancePayment');
const FarmPlot = require('../../models/FarmPlot');
const Livestock = require('../../models/Livestock');

const INCOME_CATEGORIES = new Set([
  'milk_sales',
  'milk_sale',
  'cattle_sales',
  'manure_sales',
  'subsidies',
  'other_income',
]);

const EXPENSE_CATEGORIES = new Set([
  'feed_fodder',
  'feed_purchase',
  'veterinary',
  'medicines',
  'vaccination',
  'labour',
  'breeding_ai',
  'water_electricity',
  'cattle_purchase',
  'shed_maintenance',
  'transport',
  'equipment',
  'other_expenses',
]);

const PAYMENT_METHODS = new Set(['cash', 'upi', 'bank_transfer', 'cheque', 'other']);

// Per-transaction async mutex to prevent concurrent overpayment on standalone MongoDB
const txLocks = new Map();

async function withTxLock(key, fn) {
  const prev = txLocks.get(key) || Promise.resolve();
  let release;
  const next = new Promise((resolve) => {
    release = resolve;
  });
  txLocks.set(key, prev.then(() => next));
  await prev;
  try {
    return await fn();
  } finally {
    release();
    if (txLocks.get(key) === next) {
      txLocks.delete(key);
    }
  }
}

function getTodayIsoKolkata() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function shiftIsoDate(iso, deltaDays) {
  const d = new Date(`${iso}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return d.toISOString().slice(0, 10);
}

function isValidIsoDate(str) {
  return typeof str === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(str);
}

function makeError(statusCode, code, message) {
  const err = new Error(message);
  err.statusCode = statusCode;
  err.code = code;
  return err;
}

function buildRequestHash(obj) {
  return crypto.createHash('sha256').update(JSON.stringify(obj)).digest('hex');
}

function toPaise(amountInr) {
  const num = Number(amountInr);
  if (!Number.isFinite(num) || num < 0) return null;
  return Math.round(num * 100);
}

function paiseToInr(paise) {
  return Math.round(Number(paise || 0)) / 100;
}

function formatEntryDto(doc, payments = []) {
  const totalPaise =
    typeof doc.totalAmountPaise === 'number' ? doc.totalAmountPaise : Math.round(Number(doc.amountInr || 0) * 100);
  const settledPaise =
    typeof doc.settledAmountPaise === 'number' ? doc.settledAmountPaise : totalPaise;
  const outstandingPaise =
    typeof doc.outstandingAmountPaise === 'number'
      ? doc.outstandingAmountPaise
      : Math.max(0, totalPaise - settledPaise);

  const txDate =
    doc.transactionDate ||
    (doc.date ? new Date(doc.date).toISOString().slice(0, 10) : getTodayIsoKolkata());

  const defaultStatus =
    doc.type === 'income'
      ? outstandingPaise === 0
        ? 'received'
        : settledPaise > 0
          ? 'partially_received'
          : 'pending'
      : outstandingPaise === 0
        ? 'paid'
        : settledPaise > 0
          ? 'partially_paid'
          : 'unpaid';

  return {
    id: doc.entryId,
    entryId: doc.entryId,
    farmId: doc.farmId,
    enterpriseType: doc.enterpriseType || 'crop',
    type: doc.type === 'income' ? 'income' : 'expense',
    category: doc.category,
    title: doc.title || doc.description || doc.category,
    partyName: doc.supplier || '',
    totalAmountPaise: totalPaise,
    settledAmountPaise: settledPaise,
    outstandingAmountPaise: outstandingPaise,
    totalAmountInr: paiseToInr(totalPaise),
    settledAmountInr: paiseToInr(settledPaise),
    outstandingAmountInr: paiseToInr(outstandingPaise),
    date: txDate,
    paymentStatus: doc.dairyPaymentStatus || defaultStatus,
    paymentMethod: doc.paymentMethod || null,
    cattleIds: (doc.cattleIds || []).map(String),
    cattleNames: doc.cattleNamesSnapshot || [],
    sourceModule: doc.sourceModule || 'manual',
    sourceEventId: doc.sourceEventId || doc.sourceMovementId || null,
    notes: doc.description || '',
    version: doc.version || 1,
    recordStatus: doc.recordStatus || 'active',
    correctionHistory: doc.correctionHistory || [],
    payments,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

function deriveDairyStatus(type, totalPaise, settledPaise) {
  if (type === 'income') {
    if (settledPaise >= totalPaise) return 'received';
    if (settledPaise > 0) return 'partially_received';
    return 'pending';
  }
  if (settledPaise >= totalPaise) return 'paid';
  if (settledPaise > 0) return 'partially_paid';
  return 'unpaid';
}

async function resolveOwnedCattle({ userId, farmId, cattleIds = [] }) {
  if (!Array.isArray(cattleIds) || cattleIds.length === 0) return { ids: [], names: [] };
  const cleanIds = cattleIds.map((c) => String(c).trim()).filter(Boolean);
  const found = await Livestock.find({ _id: { $in: cleanIds }, user: userId, farmId }).lean();
  if (found.length !== cleanIds.length) {
    throw makeError(400, 'INVALID_CATTLE_ASSOCIATION', 'One or more cattle do not belong to this farm.');
  }
  return {
    ids: found.map((c) => c._id),
    names: found.map((c) => c.name || c.tagId || 'Cattle'),
  };
}

async function createDairyTransaction({ userId, farmId, type, payload = {} }) {
  const category = String(payload.category || '').trim();
  if (type === 'income' && !INCOME_CATEGORIES.has(category)) {
    throw makeError(400, 'INVALID_INCOME_CATEGORY', 'Invalid dairy income category.');
  }
  if (type === 'expense' && !EXPENSE_CATEGORIES.has(category)) {
    throw makeError(400, 'INVALID_EXPENSE_CATEGORY', 'Invalid dairy expense category.');
  }

  const title = String(payload.title || '').trim().slice(0, 160);
  if (!title) throw makeError(400, 'TITLE_REQUIRED', 'Transaction title is required.');

  const totalPaise = toPaise(payload.totalAmountInr);
  if (totalPaise === null || totalPaise <= 0) {
    throw makeError(400, 'INVALID_AMOUNT', 'totalAmountInr must be a positive finite number.');
  }

  const today = getTodayIsoKolkata();
  const txDate = String(payload.date || payload.transactionDate || today).trim();
  if (!isValidIsoDate(txDate)) throw makeError(400, 'INVALID_DATE', 'Date must be YYYY-MM-DD.');

  let settledPaise = totalPaise;
  const reqStatus = String(payload.paymentStatus || '').trim();
  if (reqStatus === 'pending' || reqStatus === 'unpaid') {
    settledPaise = 0;
  } else if (reqStatus === 'partially_received' || reqStatus === 'partially_paid' || reqStatus === 'partial') {
    const s = toPaise(payload.settledAmountInr);
    if (s === null || s <= 0 || s >= totalPaise) {
      throw makeError(400, 'INVALID_SETTLED_AMOUNT', 'Partial settlement must be > 0 and < total amount.');
    }
    settledPaise = s;
  } else if (payload.settledAmountInr !== undefined && payload.settledAmountInr !== null) {
    const s = toPaise(payload.settledAmountInr);
    if (s === null || s < 0 || s > totalPaise) {
      throw makeError(400, 'INVALID_SETTLED_AMOUNT', 'settledAmountInr cannot be negative or exceed total.');
    }
    settledPaise = s;
  }

  if (settledPaise > 0 && txDate > today) {
    throw makeError(400, 'FUTURE_DATE_REJECTED', 'Future dates are not allowed for settled transactions.');
  }

  const paymentMethod =
    settledPaise > 0 && PAYMENT_METHODS.has(String(payload.paymentMethod || ''))
      ? String(payload.paymentMethod)
      : null;

  const partyName = String(payload.partyName || payload.supplier || '').trim().slice(0, 120);
  const notes = String(payload.notes || payload.description || '').trim().slice(0, 250);
  const idempotencyKey = String(payload.idempotencyKey || '').trim();
  if (!idempotencyKey) throw makeError(400, 'IDEMPOTENCY_KEY_REQUIRED', 'idempotencyKey is required.');

  const cattle = await resolveOwnedCattle({
    userId,
    farmId,
    cattleIds: payload.cattleIds || (payload.cattleId ? [payload.cattleId] : []),
  });

  const sourceModule = String(payload.sourceModule || 'manual').trim();
  const sourceEventId = payload.sourceEventId ? String(payload.sourceEventId).trim() : null;
  const isLocked = sourceModule !== 'manual';

  const requestHash = buildRequestHash({
    type,
    category,
    title,
    partyName,
    totalPaise,
    settledPaise,
    txDate,
    paymentMethod,
    cattleIds: cattle.ids.map(String),
    sourceModule,
    sourceEventId,
    notes,
  });

  const existing = await FarmFinanceEntry.findOne({
    userId,
    farmId,
    $or: [
      { idempotencyKey },
      ...(sourceEventId ? [{ sourceEventId }] : []),
    ],
  }).lean();

  if (existing) {
    if (existing.requestHash && existing.requestHash !== requestHash) {
      throw makeError(409, 'IDEMPOTENCY_CONFLICT', 'Idempotency key already used with a different payload.');
    }
    const pays = await FarmFinancePayment.find({
      user: userId,
      farmId,
      transactionId: existing.entryId,
      recordStatus: 'active',
    }).lean();
    return { transaction: formatEntryDto(existing, pays), idempotentHit: true };
  }

  const outstandingPaise = totalPaise - settledPaise;
  const dairyStatus = deriveDairyStatus(type, totalPaise, settledPaise);

  let entry;
  try {
    entry = await FarmFinanceEntry.create({
      farmId,
      userId,
      enterpriseType: 'dairy',
      type,
      category,
      title,
      description: notes || title,
      amountInr: paiseToInr(totalPaise),
      totalAmountPaise: totalPaise,
      settledAmountPaise: settledPaise,
      outstandingAmountPaise: outstandingPaise,
      date: new Date(`${txDate}T12:00:00.000+05:30`),
      transactionDate: txDate,
      dairyPaymentStatus: dairyStatus,
      supplier: partyName,
      paymentMethod,
      paymentStatus: outstandingPaise === 0 ? 'paid' : settledPaise > 0 ? 'partial' : 'pending',
      cattleIds: cattle.ids,
      cattleNamesSnapshot: cattle.names,
      sourceModule,
      sourceEventId,
      isLockedFromInventory: isLocked,
      idempotencyKey,
      requestHash,
      version: 1,
      recordStatus: 'active',
    });
  } catch (err) {
    if (err && err.code === 11000) {
      const winner = await FarmFinanceEntry.findOne({
        userId,
        farmId,
        $or: [{ idempotencyKey }, ...(sourceEventId ? [{ sourceEventId }] : [])],
      }).lean();
      if (winner) {
        const pays = await FarmFinancePayment.find({
          user: userId,
          farmId,
          transactionId: winner.entryId,
          recordStatus: 'active',
        }).lean();
        return { transaction: formatEntryDto(winner, pays), idempotentHit: true };
      }
    }
    throw err;
  }

  const createdPayments = [];
  if (settledPaise > 0 && !payload.__simulatePaymentFailure) {
    const payKey = `init:${entry.entryId}`;
    const pay = await FarmFinancePayment.create({
      user: userId,
      farmId,
      transactionId: entry.entryId,
      amountPaise: settledPaise,
      amountInr: paiseToInr(settledPaise),
      direction: type === 'income' ? 'inflow' : 'outflow',
      paymentDate: txDate,
      paymentTimestamp: new Date(`${txDate}T12:00:00.000+05:30`),
      paymentMethod,
      notes: 'Initial settlement',
      idempotencyKey: payKey,
      requestHash: buildRequestHash({ entryId: entry.entryId, settledPaise }),
    });
    createdPayments.push(pay.toObject());
  }

  return { transaction: formatEntryDto(entry.toObject(), createdPayments), idempotentHit: false };
}

async function recordTransactionPayment({ userId, farmId, transactionId, payload = {} }) {
  const idempotencyKey = String(payload.idempotencyKey || '').trim();
  if (!idempotencyKey) throw makeError(400, 'IDEMPOTENCY_KEY_REQUIRED', 'idempotencyKey is required.');

  const amtPaise = toPaise(payload.amountInr);
  if (amtPaise === null || amtPaise <= 0) {
    throw makeError(400, 'INVALID_PAYMENT_AMOUNT', 'amountInr must be a positive finite number.');
  }

  const today = getTodayIsoKolkata();
  const paymentDate = String(payload.paymentDate || today).trim();
  if (!isValidIsoDate(paymentDate)) throw makeError(400, 'INVALID_DATE', 'paymentDate must be YYYY-MM-DD.');
  if (paymentDate > today) throw makeError(400, 'FUTURE_DATE_REJECTED', 'Future payment dates are not allowed.');

  const paymentMethod = PAYMENT_METHODS.has(String(payload.paymentMethod || ''))
    ? String(payload.paymentMethod)
    : null;
  const referenceNumber = String(payload.referenceNumber || '').trim().slice(0, 80);
  const notes = String(payload.notes || '').trim().slice(0, 250);

  const reqHash = buildRequestHash({
    transactionId,
    amtPaise,
    paymentDate,
    paymentMethod,
    referenceNumber,
    notes,
  });

  return withTxLock(`${userId}:${farmId}:${transactionId}`, async () => {
    const existingPay = await FarmFinancePayment.findOne({ user: userId, farmId, idempotencyKey }).lean();
    if (existingPay) {
      if (existingPay.requestHash !== reqHash) {
        throw makeError(409, 'IDEMPOTENCY_CONFLICT', 'Idempotency key already used with a different payment.');
      }
      const parent = await FarmFinanceEntry.findOne({ entryId: transactionId, userId, farmId }).lean();
      const allPays = await FarmFinancePayment.find({
        user: userId,
        farmId,
        transactionId,
        recordStatus: 'active',
      }).lean();
      return { transaction: formatEntryDto(parent, allPays), payment: existingPay, idempotentHit: true };
    }

    const entry = await FarmFinanceEntry.findOne({ entryId: transactionId, userId, farmId }).lean();
    if (!entry) throw makeError(404, 'TRANSACTION_NOT_FOUND', 'Financial transaction not found.');
    if (entry.recordStatus === 'voided') {
      throw makeError(409, 'TRANSACTION_VOIDED', 'Cannot record payment on a voided transaction.');
    }

    const totalPaise =
      typeof entry.totalAmountPaise === 'number'
        ? entry.totalAmountPaise
        : Math.round(Number(entry.amountInr || 0) * 100);

    const activePays = await FarmFinancePayment.find({
      user: userId,
      farmId,
      transactionId,
      recordStatus: 'active',
    }).lean();
    const confirmedSettledPaise = activePays.reduce((acc, p) => acc + Number(p.amountPaise || 0), 0);
    const currentOutstandingPaise = Math.max(0, totalPaise - confirmedSettledPaise);

    if (amtPaise > currentOutstandingPaise) {
      throw makeError(
        409,
        'OVERPAYMENT_REJECTED',
        `Payment exceeds remaining outstanding balance (₹${paiseToInr(currentOutstandingPaise)}).`
      );
    }

    let updatedEntry = entry;
    if (!payload.__simulateBalanceFailure) {
      const nextSettledEstimate = confirmedSettledPaise + amtPaise;
      const nextOutstandingEstimate = Math.max(0, totalPaise - nextSettledEstimate);
      // Database-level atomic conditional reservation: prevents concurrent overpayment across multiple processes
      const reserved = await FarmFinanceEntry.findOneAndUpdate(
        {
          entryId: transactionId,
          userId,
          farmId,
          recordStatus: { $ne: 'voided' },
          outstandingAmountPaise: { $gte: amtPaise },
        },
        {
          $inc: {
            settledAmountPaise: amtPaise,
            outstandingAmountPaise: -amtPaise,
            version: 1,
          },
          $set: {
            totalAmountPaise: totalPaise,
            dairyPaymentStatus: deriveDairyStatus(entry.type, totalPaise, nextSettledEstimate),
            paymentStatus: nextOutstandingEstimate === 0 ? 'paid' : 'partial',
          },
        },
        { new: true }
      ).lean();
      if (!reserved) {
        throw makeError(
          409,
          'OVERPAYMENT_REJECTED',
          'Concurrent payment conflict or payment exceeds remaining outstanding balance.'
        );
      }
      updatedEntry = reserved;
    }

    let pay;
    try {
      pay = await FarmFinancePayment.create({
        user: userId,
        farmId,
        transactionId,
        amountPaise: amtPaise,
        amountInr: paiseToInr(amtPaise),
        direction: entry.type === 'income' ? 'inflow' : 'outflow',
        paymentDate,
        paymentTimestamp: new Date(`${paymentDate}T12:00:00.000+05:30`),
        paymentMethod,
        referenceNumber,
        notes,
        idempotencyKey,
        requestHash: reqHash,
      });
    } catch (err) {
      if (!payload.__simulateBalanceFailure) {
        // Compensate atomic reservation on payment creation failure
        await FarmFinanceEntry.updateOne(
          { entryId: transactionId, userId, farmId },
          {
            $inc: {
              settledAmountPaise: -amtPaise,
              outstandingAmountPaise: amtPaise,
              version: 1,
            },
          }
        );
      }
      if (err && err.code === 11000) {
        const dup = await FarmFinancePayment.findOne({ user: userId, farmId, idempotencyKey }).lean();
        if (dup) {
          if (dup.requestHash !== reqHash) {
            throw makeError(409, 'IDEMPOTENCY_CONFLICT', 'Idempotency key already used with a different payment.');
          }
          const parent = await FarmFinanceEntry.findOne({ entryId: transactionId, userId, farmId }).lean();
          const allPays = await FarmFinancePayment.find({
            user: userId,
            farmId,
            transactionId,
            recordStatus: 'active',
          }).lean();
          return { transaction: formatEntryDto(parent, allPays), payment: dup, idempotentHit: true };
        }
      }
      throw err;
    }

    const updatedPays = [...activePays, pay.toObject()];
    return {
      transaction: formatEntryDto(updatedEntry, updatedPays),
      payment: pay.toObject(),
      idempotentHit: false,
    };
  });
}

async function listDairyTransactions({
  userId,
  farmId,
  from = null,
  to = null,
  type = null,
  category = null,
  paymentStatus = null,
  cattleId = null,
  search = null,
  sort = 'newest',
  page = 1,
  limit = 50,
}) {
  const query = {
    userId,
    farmId,
    enterpriseType: 'dairy',
    recordStatus: { $ne: 'voided' },
  };
  if (type === 'income' || type === 'expense') query.type = type;
  if (category) query.category = category;
  if (paymentStatus) query.dairyPaymentStatus = paymentStatus;
  if (cattleId) query.cattleIds = cattleId;
  if (from || to) {
    query.transactionDate = {};
    if (from && isValidIsoDate(from)) query.transactionDate.$gte = from;
    if (to && isValidIsoDate(to)) query.transactionDate.$lte = to;
  }
  if (search && String(search).trim()) {
    const escaped = String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const rx = new RegExp(escaped, 'i');
    query.$or = [{ title: rx }, { description: rx }, { supplier: rx }, { category: rx }];
  }

  let sortSpec = { transactionDate: -1, createdAt: -1 };
  if (sort === 'oldest') sortSpec = { transactionDate: 1, createdAt: 1 };
  else if (sort === 'highest') sortSpec = { amountInr: -1, createdAt: -1 };
  else if (sort === 'lowest') sortSpec = { amountInr: 1, createdAt: -1 };

  const p = Math.max(1, Number(page) || 1);
  const l = Math.min(200, Math.max(1, Number(limit) || 50));

  const [docs, total] = await Promise.all([
    FarmFinanceEntry.find(query).sort(sortSpec).skip((p - 1) * l).limit(l).lean(),
    FarmFinanceEntry.countDocuments(query),
  ]);

  const entryIds = docs.map((d) => d.entryId);
  const pays = await FarmFinancePayment.find({
    user: userId,
    farmId,
    transactionId: { $in: entryIds },
    recordStatus: 'active',
  }).lean();
  const paysByTx = new Map();
  for (const pay of pays) {
    const arr = paysByTx.get(pay.transactionId) || [];
    arr.push(pay);
    paysByTx.set(pay.transactionId, arr);
  }

  return {
    transactions: docs.map((d) => formatEntryDto(d, paysByTx.get(d.entryId) || [])),
    pagination: { page: p, limit: l, total, hasMore: p * l < total },
  };
}

async function getDairyTransactionDetails({ userId, farmId, transactionId }) {
  const doc = await FarmFinanceEntry.findOne({ entryId: transactionId, userId, farmId }).lean();
  if (!doc) throw makeError(404, 'TRANSACTION_NOT_FOUND', 'Financial transaction not found.');
  const pays = await FarmFinancePayment.find({
    user: userId,
    farmId,
    transactionId,
    recordStatus: 'active',
  })
    .sort({ paymentDate: -1, createdAt: -1 })
    .lean();
  return formatEntryDto(doc, pays);
}

async function correctDairyTransaction({ userId, farmId, transactionId, payload = {} }) {
  const entry = await FarmFinanceEntry.findOne({ entryId: transactionId, userId, farmId });
  if (!entry) throw makeError(404, 'TRANSACTION_NOT_FOUND', 'Financial transaction not found.');
  if (entry.sourceModule && entry.sourceModule !== 'manual') {
    throw makeError(409, 'SOURCE_LINKED_PROTECTED', 'Source-linked financial records must be corrected from their source module.');
  }
  if (entry.recordStatus === 'voided') {
    throw makeError(409, 'TRANSACTION_VOIDED', 'Voided transactions cannot be corrected.');
  }

  const expectedVersion = Number(payload.expectedVersion);
  if (Number.isFinite(expectedVersion) && expectedVersion !== entry.version) {
    throw makeError(409, 'STALE_TRANSACTION', 'Transaction was modified elsewhere. Refresh and retry.');
  }

  const reason = String(payload.reason || '').trim();
  if (!reason) throw makeError(400, 'CORRECTION_REASON_REQUIRED', 'Correction reason is required.');

  const prevTotalPaise =
    typeof entry.totalAmountPaise === 'number'
      ? entry.totalAmountPaise
      : Math.round(Number(entry.amountInr || 0) * 100);
  const settledPaise =
    typeof entry.settledAmountPaise === 'number' ? entry.settledAmountPaise : prevTotalPaise;

  let nextTotalPaise = prevTotalPaise;
  if (payload.totalAmountInr !== undefined) {
    const p = toPaise(payload.totalAmountInr);
    if (p === null || p <= 0) throw makeError(400, 'INVALID_AMOUNT', 'Corrected amount must be positive.');
    if (p < settledPaise) {
      throw makeError(
        409,
        'AMOUNT_BELOW_SETTLED',
        `Corrected total cannot be less than already settled amount (₹${paiseToInr(settledPaise)}).`
      );
    }
    nextTotalPaise = p;
  }

  const setFields = {
    totalAmountPaise: nextTotalPaise,
    amountInr: paiseToInr(nextTotalPaise),
    outstandingAmountPaise: Math.max(0, nextTotalPaise - settledPaise),
    dairyPaymentStatus: deriveDairyStatus(entry.type, nextTotalPaise, settledPaise),
    recordStatus: 'corrected',
  };
  if (payload.title !== undefined && String(payload.title).trim()) {
    setFields.title = String(payload.title).trim().slice(0, 160);
  }
  if (payload.notes !== undefined) {
    setFields.description = String(payload.notes).trim().slice(0, 250);
  }

  const updated = await FarmFinanceEntry.findOneAndUpdate(
    {
      entryId: transactionId,
      userId,
      farmId,
      recordStatus: { $ne: 'voided' },
      version: entry.version || 1,
    },
    {
      $set: setFields,
      $push: {
        correctionHistory: {
          previousTotalPaise: prevTotalPaise,
          newTotalPaise: nextTotalPaise,
          reason,
          correctedBy: userId,
          correctedAt: new Date(),
        },
      },
      $inc: { version: 1 },
    },
    { new: true }
  ).lean();

  if (!updated) {
    throw makeError(409, 'STALE_TRANSACTION', 'Transaction was modified concurrently. Refresh and retry.');
  }

  const pays = await FarmFinancePayment.find({ user: userId, farmId, transactionId, recordStatus: 'active' }).lean();
  return formatEntryDto(updated, pays);
}

async function voidDairyTransaction({ userId, farmId, transactionId, reason }) {
  const entry = await FarmFinanceEntry.findOne({ entryId: transactionId, userId, farmId }).lean();
  if (!entry) throw makeError(404, 'TRANSACTION_NOT_FOUND', 'Financial transaction not found.');
  if (entry.sourceModule && entry.sourceModule !== 'manual') {
    throw makeError(409, 'SOURCE_LINKED_PROTECTED', 'Source-linked financial records cannot be voided directly.');
  }
  if (entry.recordStatus === 'voided') {
    throw makeError(409, 'TRANSACTION_VOIDED', 'Transaction is already voided.');
  }
  const cleanReason = String(reason || '').trim();
  if (!cleanReason) throw makeError(400, 'VOID_REASON_REQUIRED', 'Void reason is required.');

  const voided = await FarmFinanceEntry.findOneAndUpdate(
    {
      entryId: transactionId,
      userId,
      farmId,
      recordStatus: { $ne: 'voided' },
      version: entry.version || 1,
    },
    {
      $set: {
        recordStatus: 'voided',
        voidReason: cleanReason.slice(0, 200),
        voidedAt: new Date(),
      },
      $inc: { version: 1 },
    },
    { new: true }
  ).lean();

  if (!voided) {
    throw makeError(409, 'STALE_TRANSACTION', 'Transaction was modified concurrently. Refresh and retry.');
  }

  await FarmFinancePayment.updateMany(
    { user: userId, farmId, transactionId, recordStatus: 'active' },
    { $set: { recordStatus: 'voided' } }
  );

  return formatEntryDto(voided, []);
}

async function getDairyFinanceSummaryAndAnalytics({ userId, farmId, from = null, to = null }) {
  const today = getTodayIsoKolkata();
  const rangeFrom = from && isValidIsoDate(from) ? from : `${today.slice(0, 7)}-01`;
  const rangeTo = to && isValidIsoDate(to) ? to : today;

  // 1. Period obligations & as-of-date outstanding balances (all active dairy entries)
  const [periodEntries, allActiveEntries, periodPayments] = await Promise.all([
    FarmFinanceEntry.find({
      userId,
      farmId,
      enterpriseType: 'dairy',
      recordStatus: { $ne: 'voided' },
      transactionDate: { $gte: rangeFrom, $lte: rangeTo },
    })
      .sort({ transactionDate: -1, createdAt: -1 })
      .lean(),
    FarmFinanceEntry.find({
      userId,
      farmId,
      enterpriseType: 'dairy',
      recordStatus: { $ne: 'voided' },
    }).lean(),
    FarmFinancePayment.find({
      user: userId,
      farmId,
      recordStatus: 'active',
      paymentDate: { $gte: rangeFrom, $lte: rangeTo },
    }).lean(),
  ]);

  let totalIncomeObligationsPaise = 0;
  let totalExpenseObligationsPaise = 0;
  let milkSalesValuePaise = 0;
  let feedExpensesPaise = 0;
  let veterinaryExpensesPaise = 0;
  let breedingExpensesPaise = 0;

  const expCatMap = new Map();
  const incCatMap = new Map();

  for (const e of periodEntries) {
    const totalP = typeof e.totalAmountPaise === 'number' ? e.totalAmountPaise : Math.round(e.amountInr * 100);
    if (e.type === 'income') {
      totalIncomeObligationsPaise += totalP;
      incCatMap.set(e.category, (incCatMap.get(e.category) || 0) + totalP);
      if (e.category === 'milk_sales' || e.category === 'milk_sale') milkSalesValuePaise += totalP;
    } else {
      totalExpenseObligationsPaise += totalP;
      expCatMap.set(e.category, (expCatMap.get(e.category) || 0) + totalP);
      if (e.category === 'feed_fodder' || e.category === 'feed_purchase') feedExpensesPaise += totalP;
      if (e.category === 'veterinary' || e.category === 'medicines' || e.category === 'vaccination') {
        veterinaryExpensesPaise += totalP;
      }
      if (e.category === 'breeding_ai') breedingExpensesPaise += totalP;
    }
  }

  // Cash flows by paymentDate
  let incomeReceivedPaise = 0;
  let expensesPaidPaise = 0;
  const dailyTrendMap = new Map();
  for (const p of periodPayments) {
    if (!dailyTrendMap.has(p.paymentDate)) {
      dailyTrendMap.set(p.paymentDate, { date: p.paymentDate, incomeInr: 0, expenseInr: 0 });
    }
    const dRow = dailyTrendMap.get(p.paymentDate);
    if (p.direction === 'inflow') {
      incomeReceivedPaise += p.amountPaise;
      dRow.incomeInr = paiseToInr(Math.round(dRow.incomeInr * 100) + p.amountPaise);
    } else {
      expensesPaidPaise += p.amountPaise;
      dRow.expenseInr = paiseToInr(Math.round(dRow.expenseInr * 100) + p.amountPaise);
    }
  }

  // As-of-date outstanding receivables & payables across all active dairy entries
  let outstandingReceivablesPaise = 0;
  let outstandingPayablesPaise = 0;
  const buyerOutstandingMap = new Map();
  const supplierOutstandingMap = new Map();

  for (const e of allActiveEntries) {
    const outP = typeof e.outstandingAmountPaise === 'number' ? e.outstandingAmountPaise : 0;
    if (outP <= 0) continue;
    const party = e.supplier || 'Unknown';
    if (e.type === 'income') {
      outstandingReceivablesPaise += outP;
      buyerOutstandingMap.set(party, (buyerOutstandingMap.get(party) || 0) + outP);
    } else {
      outstandingPayablesPaise += outP;
      supplierOutstandingMap.set(party, (supplierOutstandingMap.get(party) || 0) + outP);
    }
  }

  const netCashSurplusPaise = incomeReceivedPaise - expensesPaidPaise;
  const cashSurplusMarginPct =
    incomeReceivedPaise > 0
      ? Math.round((netCashSurplusPaise / incomeReceivedPaise) * 1000) / 10
      : null;

  const expenseBreakdown = Array.from(expCatMap.entries())
    .map(([category, paise]) => ({
      category,
      amountInr: paiseToInr(paise),
      pct:
        totalExpenseObligationsPaise > 0
          ? Math.round((paise / totalExpenseObligationsPaise) * 1000) / 10
          : 0,
    }))
    .sort((a, b) => b.amountInr - a.amountInr);

  const incomeBreakdown = Array.from(incCatMap.entries())
    .map(([category, paise]) => ({
      category,
      amountInr: paiseToInr(paise),
      pct:
        totalIncomeObligationsPaise > 0
          ? Math.round((paise / totalIncomeObligationsPaise) * 1000) / 10
          : 0,
    }))
    .sort((a, b) => b.amountInr - a.amountInr);

  return {
    farmId,
    from: rangeFrom,
    to: rangeTo,
    reportingBasis: {
      cashFlows: 'Confirmed payments by paymentDate (Asia/Kolkata)',
      obligations: 'Active non-voided transactions by transactionDate',
      outstanding: 'As-of-date active obligations minus confirmed payments',
    },
    summary: {
      totalIncomeDueInr: paiseToInr(totalIncomeObligationsPaise),
      incomeReceivedInr: paiseToInr(incomeReceivedPaise),
      totalExpensesDueInr: paiseToInr(totalExpenseObligationsPaise),
      expensesPaidInr: paiseToInr(expensesPaidPaise),
      netCashSurplusInr: paiseToInr(netCashSurplusPaise),
      outstandingReceivablesInr: paiseToInr(outstandingReceivablesPaise),
      outstandingPayablesInr: paiseToInr(outstandingPayablesPaise),
      pendingPaymentsTotalInr: paiseToInr(outstandingReceivablesPaise + outstandingPayablesPaise),
      cashSurplusMarginPct,
      milkSalesValueInr: paiseToInr(milkSalesValuePaise),
      feedExpensesInr: paiseToInr(feedExpensesPaise),
      veterinaryExpensesInr: paiseToInr(veterinaryExpensesPaise),
      breedingExpensesInr: paiseToInr(breedingExpensesPaise),
      transactionCount: periodEntries.length,
    },
    dailyTrends: Array.from(dailyTrendMap.values()).sort((a, b) => (a.date < b.date ? -1 : 1)),
    expenseBreakdown,
    incomeBreakdown,
    buyerOutstanding: Array.from(buyerOutstandingMap.entries()).map(([partyName, paise]) => ({
      partyName,
      amountInr: paiseToInr(paise),
    })),
    supplierOutstanding: Array.from(supplierOutstandingMap.entries()).map(([partyName, paise]) => ({
      partyName,
      amountInr: paiseToInr(paise),
    })),
    recentTransactions: periodEntries.slice(0, 8).map((d) => formatEntryDto(d)),
  };
}

function escapeCsvCell(val) {
  const s = String(val ?? '');
  // Prevent spreadsheet formula injection
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

const NIRMALA_FONT_PATH = 'C:/Windows/Fonts/Nirmala.ttc';

function buildUnicodePdfBuffer({ farmName, analytics, rows, reportType, lang = 'en' }) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 40, bufferPages: true });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const hasNirmala = fs.existsSync(NIRMALA_FONT_PATH);
    if (hasNirmala) {
      doc.registerFont('BodyFont', NIRMALA_FONT_PATH, 'NirmalaUI');
      doc.registerFont('BoldFont', NIRMALA_FONT_PATH, 'NirmalaUI-Bold');
    } else {
      doc.registerFont('BodyFont', 'Helvetica');
      doc.registerFont('BoldFont', 'Helvetica-Bold');
    }

    const isTa = lang === 'ta';
    const fmt = (n) => `₹${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

    doc.font('BoldFont').fontSize(16).fillColor('#142A10').text(
      isTa ? `கிரிஷிகார்ட் பால் பண்ணை நிதி அறிக்கை — ${farmName}` : `KrishiGuard Dairy Finance Report — ${farmName}`,
      { width: 515 }
    );
    doc.moveDown(0.3);
    doc.font('BodyFont').fontSize(10).fillColor('#536052').text(
      isTa
        ? `காலம்: ${analytics.from} முதல் ${analytics.to} | வகை: ${reportType}`
        : `Period: ${analytics.from} to ${analytics.to} | Report: ${reportType}`,
      { width: 515 }
    );
    doc.moveDown(0.6);

    // Summary Box
    const boxTop = doc.y;
    doc.rect(40, boxTop, 515, 76).fillAndStroke('#EDF6E5', '#C7DEC0');
    doc.fillColor('#142A10').font('BoldFont').fontSize(10);
    doc.text(
      isTa
        ? `பெற்ற வருமானம்: ${fmt(analytics.summary.incomeReceivedInr)}    |    செலுத்திய செலவு: ${fmt(analytics.summary.expensesPaidInr)}`
        : `Income Received: ${fmt(analytics.summary.incomeReceivedInr)}    |    Expenses Paid: ${fmt(analytics.summary.expensesPaidInr)}`,
      52,
      boxTop + 12,
      { width: 490 }
    );
    doc.text(
      isTa
        ? `நிகர பண உபரி: ${fmt(analytics.summary.netCashSurplusInr)}`
        : `Net Cash Surplus: ${fmt(analytics.summary.netCashSurplusInr)}`,
      52,
      boxTop + 32,
      { width: 490 }
    );
    doc.font('BodyFont').fontSize(9.5).fillColor('#1F2937').text(
      isTa
        ? `வரவேண்டிய நிலுவை: ${fmt(analytics.summary.outstandingReceivablesInr)}    |    செலுத்த வேண்டிய நிலுவை: ${fmt(analytics.summary.outstandingPayablesInr)}`
        : `Outstanding Receivables: ${fmt(analytics.summary.outstandingReceivablesInr)}    |    Outstanding Payables: ${fmt(analytics.summary.outstandingPayablesInr)}`,
      52,
      boxTop + 52,
      { width: 490 }
    );
    doc.y = boxTop + 90;

    // Transactions Table Header
    doc.font('BoldFont').fontSize(11).fillColor('#142A10').text(
      isTa ? `பரிவர்த்தனைகள் (${rows.length})` : `Transactions (${rows.length})`,
      40,
      doc.y
    );
    doc.moveDown(0.4);

    const drawHeader = () => {
      const y = doc.y;
      doc.rect(40, y, 515, 20).fill('#142A10');
      doc.fillColor('#FFFFFF').font('BoldFont').fontSize(8.5);
      doc.text(isTa ? 'தேதி' : 'Date', 46, y + 5, { width: 62 });
      doc.text(isTa ? 'வகை' : 'Type', 110, y + 5, { width: 48 });
      doc.text(isTa ? 'விவரம்' : 'Description', 160, y + 5, { width: 185 });
      doc.text(isTa ? 'மொத்தம்' : 'Total', 350, y + 5, { width: 65, align: 'right' });
      doc.text(isTa ? 'நிலுவை' : 'Outstanding', 420, y + 5, { width: 65, align: 'right' });
      doc.text(isTa ? 'நிலை' : 'Status', 490, y + 5, { width: 60, align: 'right' });
      doc.y = y + 24;
    };

    drawHeader();

    rows.forEach((r, idx) => {
      const titleHeight = doc.heightOfString(String(r.title || ''), { width: 185 });
      const rowHeight = Math.max(20, titleHeight + 8);
      if (doc.y + rowHeight > 770) {
        doc.addPage();
        drawHeader();
      }
      const y = doc.y;
      if (idx % 2 === 1) {
        doc.rect(40, y - 2, 515, rowHeight).fill('#F8FAF7');
      }
      doc.fillColor('#1F2937').font('BodyFont').fontSize(8.5);
      doc.text(String(r.date || ''), 46, y + 2, { width: 62 });
      doc.text(String(r.type || '').toUpperCase(), 110, y + 2, { width: 48 });
      doc.text(String(r.title || ''), 160, y + 2, { width: 185 });
      doc.text(fmt(r.totalAmountInr), 350, y + 2, { width: 65, align: 'right' });
      doc.text(fmt(r.outstandingAmountInr), 420, y + 2, { width: 65, align: 'right' });
      doc.text(String(r.paymentStatus || ''), 490, y + 2, { width: 60, align: 'right' });
      doc.y = y + rowHeight;
    });

    doc.end();
  });
}

async function generateFinanceReportExport({
  userId,
  farmId,
  reportType = 'complete',
  from = null,
  to = null,
  format = 'csv',
  lang = 'en',
}) {
  const farm = await FarmPlot.findOne({ farmId, userId }).lean();
  const farmName = farm?.name || farmId;
  const analytics = await getDairyFinanceSummaryAndAnalytics({ userId, farmId, from, to });
  const txRes = await listDairyTransactions({
    userId,
    farmId,
    from: analytics.from,
    to: analytics.to,
    type: reportType === 'income' ? 'income' : reportType === 'expense' ? 'expense' : null,
    limit: 500,
  });
  const rows =
    reportType === 'outstanding'
      ? txRes.transactions.filter((t) => t.outstandingAmountInr > 0)
      : txRes.transactions;

  if (format === 'pdf') {
    const buffer = await buildUnicodePdfBuffer({
      farmName,
      analytics,
      rows,
      reportType,
      lang,
    });
    return {
      mimeType: 'application/pdf',
      filename: `krishiguard_dairy_${reportType}_${analytics.from}_${analytics.to}.pdf`,
      buffer,
    };
  }

  const header = [
    'Date',
    'Type',
    'Category',
    'Title',
    'Party',
    'Total INR',
    'Settled INR',
    'Outstanding INR',
    'Status',
    'Source',
  ].join(',');
  const csvLines = [
    header,
    ...rows.map((r) =>
      [
        r.date,
        r.type,
        r.category,
        r.title,
        r.partyName,
        r.totalAmountInr,
        r.settledAmountInr,
        r.outstandingAmountInr,
        r.paymentStatus,
        r.sourceModule,
      ]
        .map(escapeCsvCell)
        .join(',')
    ),
  ];
  return {
    mimeType: 'text/csv; charset=utf-8',
    filename: `krishiguard_dairy_${reportType}_${analytics.from}_${analytics.to}.csv`,
    buffer: Buffer.from(`\uFEFF${csvLines.join('\n')}`, 'utf8'),
  };
}

/**
 * Reconcile any interrupted settlements or missing payment balances on startup/retry.
 */
async function reconcileDairyFinance({ userId = null, farmId = null } = {}) {
  const filter = { enterpriseType: 'dairy', recordStatus: { $ne: 'voided' } };
  if (userId) filter.userId = userId;
  if (farmId) filter.farmId = farmId;

  const entries = await FarmFinanceEntry.find(filter);
  let reconciled = 0;

  for (const e of entries) {
    const totalPaise =
      typeof e.totalAmountPaise === 'number'
        ? e.totalAmountPaise
        : Math.round(Number(e.amountInr || 0) * 100);
    const pays = await FarmFinancePayment.find({
      user: e.userId,
      farmId: e.farmId,
      transactionId: e.entryId,
      recordStatus: 'active',
    }).lean();
    const settledPaise = pays.reduce((acc, p) => acc + Number(p.amountPaise || 0), 0);
    const outstandingPaise = Math.max(0, totalPaise - settledPaise);

    if (
      e.totalAmountPaise !== totalPaise ||
      e.settledAmountPaise !== settledPaise ||
      e.outstandingAmountPaise !== outstandingPaise
    ) {
      e.totalAmountPaise = totalPaise;
      e.settledAmountPaise = settledPaise;
      e.outstandingAmountPaise = outstandingPaise;
      e.dairyPaymentStatus = deriveDairyStatus(e.type, totalPaise, settledPaise);
      e.paymentStatus = outstandingPaise === 0 ? 'paid' : settledPaise > 0 ? 'partial' : 'pending';
      await e.save();
      reconciled += 1;
    }
  }
  return { checked: entries.length, reconciled };
}

/**
 * Idempotently sync a confirmed healthcare or breeding cost to the unified dairy ledger.
 * Only creates an entry when amountInr > 0 and farmId is present; reminders/recommendations (cost <= 0) are ignored.
 */
async function syncSourceExpense({
  userId,
  farmId,
  sourceModule,
  sourceEventId,
  category,
  title,
  partyName = '',
  amountInr,
  transactionDate,
  cattleIds = [],
  notes = '',
}) {
  const num = Number(amountInr);
  if (!farmId || !sourceEventId || !Number.isFinite(num) || num <= 0) {
    return null;
  }
  const safeDate = isValidIsoDate(transactionDate) ? transactionDate : getTodayIsoKolkata();
  return createDairyTransaction({
    userId,
    farmId,
    type: 'expense',
    payload: {
      category: EXPENSE_CATEGORIES.has(category) ? category : 'veterinary',
      title: String(title || 'Dairy Expense').trim().slice(0, 160),
      partyName: String(partyName || '').trim().slice(0, 120),
      totalAmountInr: num,
      settledAmountInr: num,
      date: safeDate,
      paymentStatus: 'paid',
      paymentMethod: 'cash',
      cattleIds,
      sourceModule,
      sourceEventId,
      isLockedFromInventory: true,
      notes,
      idempotencyKey: `src:${sourceEventId}`,
    },
  });
}

module.exports = {
  createDairyTransaction,
  recordTransactionPayment,
  listDairyTransactions,
  getDairyTransactionDetails,
  correctDairyTransaction,
  voidDairyTransaction,
  getDairyFinanceSummaryAndAnalytics,
  generateFinanceReportExport,
  reconcileDairyFinance,
  syncSourceExpense,
};
