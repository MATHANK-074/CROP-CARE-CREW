const crypto = require('crypto');
const Livestock = require('../../models/Livestock');
const MilkProductionRecord = require('../../models/MilkProductionRecord');
const MilkAllocation = require('../../models/MilkAllocation');
const MilkSale = require('../../models/MilkSale');
const FarmFinanceEntry = require('../../models/FarmFinanceEntry');
const FarmFinancePayment = require('../../models/FarmFinancePayment');

// Per-(user, farm, date) async mutex to prevent concurrent overselling on standalone MongoDB
const dateAllocationLocks = new Map();

async function withDateAllocationLock(lockKey, fn) {
  const prev = dateAllocationLocks.get(lockKey) || Promise.resolve();
  let release;
  const next = new Promise((resolve) => {
    release = resolve;
  });
  dateAllocationLocks.set(lockKey, prev.then(() => next));
  await prev;
  try {
    return await fn();
  } finally {
    release();
    if (dateAllocationLocks.get(lockKey) === next) {
      dateAllocationLocks.delete(lockKey);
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

function roundLiters(val) {
  return Math.round(Number(val) * 1000) / 1000;
}

function isCattleEligibleForMilk(cow) {
  if (!cow) return { eligible: false, reason: 'Cattle record not found.' };
  const stage = String(cow.cattleStage || '').toLowerCase();
  const sex = String(cow.sex || '').toLowerCase();
  const status = String(cow.status || '').toLowerCase();
  const lactationStatus = String(cow.lactationStatus || '').toLowerCase();

  if (cow.isArchived || status === 'sold' || status === 'deceased') {
    return { eligible: false, reason: 'Sold, deceased, or archived cattle are not eligible.' };
  }
  if (sex === 'male') {
    return { eligible: false, reason: 'Male cattle cannot record milk production.' };
  }
  if (stage === 'newborn_calf' || stage === 'growing_calf') {
    return { eligible: false, reason: 'Calves are not eligible for milk production.' };
  }
  if (lactationStatus === 'dry' || status === 'dry') {
    return { eligible: false, reason: 'Dry-period cattle are excluded from active milking.' };
  }
  if (lactationStatus === 'heifer') {
    return { eligible: false, reason: 'Heifers not yet in lactation are excluded.' };
  }
  // Pregnancy alone does not exclude a currently lactating cow
  if (lactationStatus === 'lactating' || status === 'milking') {
    return { eligible: true };
  }
  return {
    eligible: false,
    reason: 'Lactation status is not confirmed as lactating. Update cattle profile if milking.',
  };
}

async function getEligibleCattleForMilk({ userId, farmId, date = null }) {
  const targetDate = date && isValidIsoDate(date) ? date : getTodayIsoKolkata();
  const [cows, dayRecords] = await Promise.all([
    Livestock.find({ user: userId, farmId, species: 'Cattle' }).sort({ name: 1, tagId: 1 }).lean(),
    MilkProductionRecord.find({ user: userId, farmId, recordingDate: targetDate }).lean(),
  ]);

  const byCow = new Map();
  for (const r of dayRecords) {
    const cid = String(r.cattleId);
    if (!byCow.has(cid)) {
      byCow.set(cid, { morningLiters: null, eveningLiters: null, otherCount: 0 });
    }
    const row = byCow.get(cid);
    if (r.session === 'Morning') row.morningLiters = r.quantityLiters;
    else if (r.session === 'Evening') row.eveningLiters = r.quantityLiters;
    else row.otherCount += 1;
  }

  const eligibleCattle = [];
  const ineligibleCattle = [];

  for (const c of cows) {
    const elig = isCattleEligibleForMilk(c);
    const cid = String(c._id);
    const rec = byCow.get(cid);
    const item = {
      cattleId: cid,
      name: c.name || c.tagId || 'Cow',
      tagId: c.tagId || '',
      breed: c.breed || '',
      photoUrl: c.photoUri || c.photoUrl || null,
      cattleStage: c.cattleStage || 'adult_cow',
      lactationStatus: c.lactationStatus || null,
      status: c.status || null,
      morningRecorded: rec ? rec.morningLiters !== null : false,
      morningLiters: rec ? rec.morningLiters : null,
      eveningRecorded: rec ? rec.eveningLiters !== null : false,
      eveningLiters: rec ? rec.eveningLiters : null,
      otherSessionsCount: rec ? rec.otherCount : 0,
      eligible: elig.eligible,
      eligibilityReason: elig.reason || null,
    };
    if (elig.eligible) eligibleCattle.push(item);
    else ineligibleCattle.push(item);
  }

  return {
    farmId,
    date: targetDate,
    eligibleCattle,
    ineligibleCount: ineligibleCattle.length,
    ineligibleSummary: ineligibleCattle.map((x) => ({
      cattleId: x.cattleId,
      name: x.name,
      reason: x.eligibilityReason,
    })),
  };
}

async function recordMilkProduction({ userId, farmId, payload = {} }) {
  const cattleId = String(payload.cattleId || '').trim();
  if (!cattleId) throw makeError(400, 'CATTLE_REQUIRED', 'cattleId is required.');

  const cow = await Livestock.findOne({ _id: cattleId, user: userId, farmId }).lean();
  if (!cow) throw makeError(404, 'CATTLE_NOT_FOUND', 'Cattle not found on this farm.');

  const elig = isCattleEligibleForMilk(cow);
  if (!elig.eligible) throw makeError(400, 'CATTLE_INELIGIBLE', elig.reason);

  const today = getTodayIsoKolkata();
  const recordingDate = String(payload.recordingDate || today).trim();
  if (!isValidIsoDate(recordingDate)) throw makeError(400, 'INVALID_DATE', 'recordingDate must be YYYY-MM-DD.');
  if (recordingDate > today) throw makeError(400, 'FUTURE_DATE_REJECTED', 'Future milking dates are not allowed.');

  const sessionRaw = String(payload.session || '').trim();
  const session =
    sessionRaw.toLowerCase() === 'morning'
      ? 'Morning'
      : sessionRaw.toLowerCase() === 'evening'
        ? 'Evening'
        : sessionRaw.toLowerCase() === 'other'
          ? 'Other'
          : sessionRaw;
  if (!['Morning', 'Evening', 'Other'].includes(session)) {
    throw makeError(400, 'INVALID_SESSION', 'session must be Morning, Evening, or Other.');
  }
  const additionalSessionId =
    session === 'Other' && payload.additionalSessionId
      ? String(payload.additionalSessionId).trim().slice(0, 60)
      : null;
  const additionalSessionLabel = session === 'Other' ? String(payload.additionalSessionLabel || 'Additional').trim().slice(0, 60) : '';

  const qtyRaw = Number(payload.quantityLiters);
  if (payload.quantityLiters === undefined || payload.quantityLiters === null || payload.quantityLiters === '' || !Number.isFinite(qtyRaw) || qtyRaw < 0 || qtyRaw > 100) {
    throw makeError(400, 'INVALID_QUANTITY', 'quantityLiters must be between 0 and 100.');
  }
  const quantityMl = Math.round(qtyRaw * 1000);
  const quantityLiters = quantityMl / 1000;

  const zeroProductionReason = String(payload.zeroProductionReason || '').trim().slice(0, 200);
  if (quantityMl === 0 && !zeroProductionReason) {
    throw makeError(400, 'ZERO_REASON_REQUIRED', 'A reason is required when recording 0 L milk.');
  }

  let fatPercentage = null;
  if (payload.fatPercentage !== undefined && payload.fatPercentage !== null && payload.fatPercentage !== '') {
    const f = Number(payload.fatPercentage);
    if (!Number.isFinite(f) || f < 0 || f > 15) throw makeError(400, 'INVALID_FAT', 'fatPercentage must be 0–15.');
    fatPercentage = Math.round(f * 100) / 100;
  }

  let snfPercentage = null;
  if (payload.snfPercentage !== undefined && payload.snfPercentage !== null && payload.snfPercentage !== '') {
    const s = Number(payload.snfPercentage);
    if (!Number.isFinite(s) || s < 0 || s > 15) throw makeError(400, 'INVALID_SNF', 'snfPercentage must be 0–15.');
    snfPercentage = Math.round(s * 100) / 100;
  }

  const qualityStatus = ['normal', 'colostrum', 'unsafe_withdrawal', 'spoiled'].includes(payload.qualityStatus)
    ? payload.qualityStatus
    : 'normal';
  const notes = String(payload.notes || '').trim().slice(0, 250);
  const idempotencyKey = String(payload.idempotencyKey || '').trim();
  if (!idempotencyKey) throw makeError(400, 'IDEMPOTENCY_KEY_REQUIRED', 'idempotencyKey is required.');

  const requestHash = buildRequestHash({
    cattleId,
    recordingDate,
    session,
    additionalSessionId,
    additionalSessionLabel,
    quantityMl,
    fatPercentage,
    snfPercentage,
    qualityStatus,
    zeroProductionReason,
    notes,
  });

  const existingIdem = await MilkProductionRecord.findOne({ user: userId, farmId, idempotencyKey }).lean();
  if (existingIdem) {
    if (existingIdem.requestHash !== requestHash) {
      throw makeError(409, 'IDEMPOTENCY_CONFLICT', 'Idempotency key already used with a different payload.');
    }
    return { record: existingIdem, idempotentHit: true };
  }

  try {
    const doc = await MilkProductionRecord.create({
      user: userId,
      farmId,
      cattleId: cow._id,
      cattleNameSnapshot: cow.name || cow.tagId || 'Cattle',
      cattleTagId: cow.tagId || '',
      cattleBreed: cow.breed || '',
      recordingDate,
      milkingTimestamp: new Date(`${recordingDate}T12:00:00.000+05:30`),
      session,
      additionalSessionId,
      additionalSessionLabel,
      quantityMl,
      quantityLiters,
      fatPercentage,
      snfPercentage,
      qualityStatus,
      zeroProductionReason,
      notes,
      idempotencyKey,
      requestHash,
    });
    return { record: doc.toObject(), idempotentHit: false };
  } catch (err) {
    if (err && err.code === 11000) {
      const idemHit = await MilkProductionRecord.findOne({ user: userId, farmId, idempotencyKey }).lean();
      if (idemHit) {
        if (idemHit.requestHash !== requestHash) {
          throw makeError(409, 'IDEMPOTENCY_CONFLICT', 'Idempotency key conflict.');
        }
        return { record: idemHit, idempotentHit: true };
      }
      throw makeError(409, 'DUPLICATE_MILK_RECORD', `A ${session} milk record already exists for this cattle on ${recordingDate}.`);
    }
    throw err;
  }
}

async function listMilkProductionHistory({
  userId,
  farmId,
  cattleId = null,
  from = null,
  to = null,
  session = null,
  page = 1,
  limit = 50,
}) {
  const query = { user: userId, farmId };
  if (cattleId) query.cattleId = cattleId;
  if (session && ['Morning', 'Evening', 'Other'].includes(session)) query.session = session;
  if (from || to) {
    query.recordingDate = {};
    if (from && isValidIsoDate(from)) query.recordingDate.$gte = from;
    if (to && isValidIsoDate(to)) query.recordingDate.$lte = to;
  }

  const p = Math.max(1, Number(page) || 1);
  const l = Math.min(200, Math.max(1, Number(limit) || 50));

  const [records, allMatching] = await Promise.all([
    MilkProductionRecord.find(query)
      .sort({ recordingDate: -1, createdAt: -1 })
      .skip((p - 1) * l)
      .limit(l)
      .lean(),
    MilkProductionRecord.find(query).select('recordingDate quantityMl').lean(),
  ]);

  let totalMl = 0;
  const daysSet = new Set();
  for (const r of allMatching) {
    totalMl += Number(r.quantityMl || 0);
    daysSet.add(r.recordingDate);
  }
  const totalLiters = roundLiters(totalMl / 1000);
  const recordedDaysCount = daysSet.size;
  const avgDailyLiters = recordedDaysCount > 0 ? roundLiters(totalLiters / recordedDaysCount) : null;

  return {
    records,
    summary: {
      totalLiters,
      avgDailyLiters,
      recordedDaysCount,
    },
  };
}

async function getMilkRecordById({ userId, farmId, recordId }) {
  const doc = await MilkProductionRecord.findOne({ user: userId, farmId, recordId }).lean();
  if (!doc) throw makeError(404, 'MILK_RECORD_NOT_FOUND', 'Milk production record not found.');
  return doc;
}

async function correctMilkProductionRecord({ userId, farmId, recordId, payload = {} }) {
  const doc = await MilkProductionRecord.findOne({ user: userId, farmId, recordId });
  if (!doc) throw makeError(404, 'MILK_RECORD_NOT_FOUND', 'Milk production record not found.');

  const expectedVersion = Number(payload.expectedVersion);
  if (Number.isFinite(expectedVersion) && expectedVersion !== doc.version) {
    throw makeError(409, 'STALE_MILK_RECORD', 'Milk record was modified elsewhere. Refresh and retry.');
  }

  const reason = String(payload.reason || '').trim();
  if (!reason) throw makeError(400, 'CORRECTION_REASON_REQUIRED', 'Correction reason is required.');

  if (payload.quantityLiters !== undefined) {
    const q = Number(payload.quantityLiters);
    if (!Number.isFinite(q) || q < 0 || q > 100) {
      throw makeError(400, 'INVALID_QUANTITY', 'quantityLiters must be between 0 and 100.');
    }
    const newMl = Math.round(q * 1000);

    // Ensure correction does not drop total safe milk on this date below confirmed allocations
    if (doc.qualityStatus === 'normal' && newMl < doc.quantityMl) {
      const [prodDocs, allocDocs] = await Promise.all([
        MilkProductionRecord.find({
          user: userId,
          farmId,
          recordingDate: doc.recordingDate,
          qualityStatus: 'normal',
        })
          .select('recordId quantityMl')
          .lean(),
        MilkAllocation.find({ user: userId, farmId, allocationDate: doc.recordingDate })
          .select('quantityMl')
          .lean(),
      ]);
      const otherSafeMl = prodDocs
        .filter((p) => p.recordId !== doc.recordId)
        .reduce((acc, p) => acc + Number(p.quantityMl || 0), 0);
      const totalAllocatedMl = allocDocs.reduce((acc, a) => acc + Number(a.quantityMl || 0), 0);
      if (otherSafeMl + newMl < totalAllocatedMl) {
        throw makeError(
          409,
          'CORRECTION_BELOW_ALLOCATED',
          'Cannot reduce milk below the quantity already allocated or sold on this date.'
        );
      }
    }

    doc.correctionHistory.push({
      previousQuantityLiters: doc.quantityLiters,
      newQuantityLiters: newMl / 1000,
      reason,
      correctedAt: new Date(),
    });
    doc.quantityMl = newMl;
    doc.quantityLiters = newMl / 1000;
    doc.recordStatus = 'corrected';
  }

  if (payload.fatPercentage !== undefined) {
    doc.fatPercentage = payload.fatPercentage === null ? null : Number(payload.fatPercentage);
  }
  if (payload.snfPercentage !== undefined) {
    doc.snfPercentage = payload.snfPercentage === null ? null : Number(payload.snfPercentage);
  }
  if (payload.notes !== undefined) {
    doc.notes = String(payload.notes).trim().slice(0, 250);
  }
  doc.version += 1;
  await doc.save();
  return doc.toObject();
}

async function getMilkDashboardSummary({ userId, farmId, from = null, to = null }) {
  const today = getTodayIsoKolkata();
  const yesterday = shiftIsoDate(today, -1);
  const rangeFrom = from && isValidIsoDate(from) ? from : shiftIsoDate(today, -6);
  const rangeTo = to && isValidIsoDate(to) ? to : today;
  const avgFrom = shiftIsoDate(today, -29);

  const [cows, todayRecords, yesterdayRecords, trendRecords, avgRecords, todaySales] = await Promise.all([
    Livestock.find({ user: userId, farmId, species: 'Cattle' }).lean(),
    MilkProductionRecord.find({ user: userId, farmId, recordingDate: today }).lean(),
    MilkProductionRecord.find({ user: userId, farmId, recordingDate: yesterday }).select('quantityMl').lean(),
    MilkProductionRecord.find({
      user: userId,
      farmId,
      recordingDate: { $gte: rangeFrom, $lte: rangeTo },
    })
      .select('recordingDate quantityMl')
      .lean(),
    MilkProductionRecord.find({
      user: userId,
      farmId,
      recordingDate: { $gte: avgFrom, $lte: today },
    })
      .select('recordingDate quantityMl')
      .lean(),
    MilkSale.find({ user: userId, farmId, saleDate: today }).lean(),
  ]);

  const lactatingCattle = cows.filter((c) => isCattleEligibleForMilk(c).eligible);
  const displayCows = lactatingCattle;

  let todayTotalMl = 0;
  let morningTotalMl = 0;
  let eveningTotalMl = 0;
  let otherTotalMl = 0;
  const byCow = new Map();
  for (const r of todayRecords) {
    const ml = Number(r.quantityMl || 0);
    todayTotalMl += ml;
    const cid = String(r.cattleId);
    if (!byCow.has(cid)) {
      byCow.set(cid, { morningMl: null, eveningMl: null, otherMl: null, totalMl: 0, count: 0 });
    }
    const row = byCow.get(cid);
    row.count += 1;
    row.totalMl += ml;
    if (r.session === 'Morning') {
      morningTotalMl += ml;
      row.morningMl = (row.morningMl || 0) + ml;
    } else if (r.session === 'Evening') {
      eveningTotalMl += ml;
      row.eveningMl = (row.eveningMl || 0) + ml;
    } else {
      otherTotalMl += ml;
      row.otherMl = (row.otherMl || 0) + ml;
    }
  }

  const todayCattleRecords = displayCows.map((c) => {
    const cid = String(c._id);
    const m = byCow.get(cid);
    return {
      cattleId: cid,
      name: c.name || c.tagId || 'Cow',
      tagId: c.tagId || '',
      breed: c.breed || '',
      cattleStage: c.cattleStage || 'adult_cow',
      morningLiters: m && m.morningMl !== null ? roundLiters(m.morningMl / 1000) : null,
      eveningLiters: m && m.eveningMl !== null ? roundLiters(m.eveningMl / 1000) : null,
      otherLiters: m && m.otherMl !== null ? roundLiters(m.otherMl / 1000) : null,
      totalLiters: m ? roundLiters(m.totalMl / 1000) : 0,
      sessionsRecordedCount: m ? m.count : 0,
      hasRecordsToday: Boolean(m && m.count > 0),
    };
  });

  const cattleWithRecordsCount = todayCattleRecords.filter((r) => r.hasRecordsToday).length;
  const recordedSessionsCount = todayRecords.length;
  const todayTotalLiters = roundLiters(todayTotalMl / 1000);

  const previousDayTotalLiters =
    yesterdayRecords.length > 0
      ? roundLiters(yesterdayRecords.reduce((acc, r) => acc + Number(r.quantityMl || 0), 0) / 1000)
      : null;
  const productionDeltaLiters =
    previousDayTotalLiters !== null && todayRecords.length > 0
      ? roundLiters(todayTotalLiters - previousDayTotalLiters)
      : null;

  // Trend aggregation
  const trendMap = new Map();
  let trendTotalMl = 0;
  for (const r of trendRecords) {
    trendTotalMl += Number(r.quantityMl || 0);
    trendMap.set(r.recordingDate, (trendMap.get(r.recordingDate) || 0) + Number(r.quantityMl || 0));
  }
  const points = Array.from(trendMap.entries())
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([date, ml]) => ({ date, totalLiters: roundLiters(ml / 1000) }));

  // 30-day average over recorded days
  const avgDays = new Set();
  let avgTotalMl = 0;
  for (const r of avgRecords) {
    avgTotalMl += Number(r.quantityMl || 0);
    avgDays.add(r.recordingDate);
  }
  const averageDailyYieldLiters =
    avgDays.size > 0 ? roundLiters(avgTotalMl / 1000 / avgDays.size) : null;

  let todaySalesValuePaise = 0;
  let todayPaymentsReceivedPaise = 0;
  for (const s of todaySales) {
    todaySalesValuePaise += Number(s.totalAmountPaise || 0);
    todayPaymentsReceivedPaise += Number(s.receivedAmountPaise || 0);
  }

  return {
    farmId,
    date: today,
    todayTotalLiters,
    morningTotalLiters: roundLiters(morningTotalMl / 1000),
    eveningTotalLiters: roundLiters(eveningTotalMl / 1000),
    otherTotalLiters: roundLiters(otherTotalMl / 1000),
    lactatingCattleCount: lactatingCattle.length,
    cattleWithRecordsCount,
    recordedSessionsCount,
    previousDayTotalLiters,
    productionDeltaLiters,
    todaySalesValueINR: todaySalesValuePaise / 100,
    todayPaymentsReceivedINR: todayPaymentsReceivedPaise / 100,
    averageDailyYieldLiters,
    avgObservationDays: avgDays.size,
    todayCattleRecords,
    trend: {
      totalLiters: roundLiters(trendTotalMl / 1000),
      points,
    },
  };
}

async function getMilkAnalytics({ userId, farmId, from = null, to = null, cattleId = null }) {
  const today = getTodayIsoKolkata();
  const rangeFrom = from && isValidIsoDate(from) ? from : `${today.slice(0, 7)}-01`;
  const rangeTo = to && isValidIsoDate(to) ? to : today;
  const calendarDaysCount =
    Math.max(
      1,
      Math.round((new Date(`${rangeTo}T00:00:00.000Z`).getTime() - new Date(`${rangeFrom}T00:00:00.000Z`).getTime()) / 86_400_000) + 1
    );

  const recQuery = {
    user: userId,
    farmId,
    recordingDate: { $gte: rangeFrom, $lte: rangeTo },
  };
  if (cattleId) recQuery.cattleId = cattleId;

  const [records, sales, allocations] = await Promise.all([
    MilkProductionRecord.find(recQuery).lean(),
    MilkSale.find({ user: userId, farmId, saleDate: { $gte: rangeFrom, $lte: rangeTo } }).lean(),
    MilkAllocation.find({ user: userId, farmId, allocationDate: { $gte: rangeFrom, $lte: rangeTo } }).lean(),
  ]);

  let totalMl = 0;
  let morningMl = 0;
  let eveningMl = 0;
  let otherMl = 0;
  const dailyMap = new Map();
  const cattleMap = new Map();
  let fatSum = 0;
  let fatCount = 0;
  let snfSum = 0;
  let snfCount = 0;

  for (const r of records) {
    const ml = Number(r.quantityMl || 0);
    totalMl += ml;
    if (r.session === 'Morning') morningMl += ml;
    else if (r.session === 'Evening') eveningMl += ml;
    else otherMl += ml;

    if (!dailyMap.has(r.recordingDate)) {
      dailyMap.set(r.recordingDate, {
        date: r.recordingDate,
        totalMl: 0,
        morningMl: 0,
        eveningMl: 0,
        otherMl: 0,
        fatSum: 0,
        fatCount: 0,
        snfSum: 0,
        snfCount: 0,
      });
    }
    const dRow = dailyMap.get(r.recordingDate);
    dRow.totalMl += ml;
    if (r.session === 'Morning') dRow.morningMl += ml;
    else if (r.session === 'Evening') dRow.eveningMl += ml;
    else dRow.otherMl += ml;

    if (typeof r.fatPercentage === 'number') {
      fatSum += r.fatPercentage;
      fatCount += 1;
      dRow.fatSum += r.fatPercentage;
      dRow.fatCount += 1;
    }
    if (typeof r.snfPercentage === 'number') {
      snfSum += r.snfPercentage;
      snfCount += 1;
      dRow.snfSum += r.snfPercentage;
      dRow.snfCount += 1;
    }

    const cid = String(r.cattleId);
    if (!cattleMap.has(cid)) {
      cattleMap.set(cid, {
        cattleId: cid,
        name: r.cattleNameSnapshot,
        tagId: r.cattleTagId || '',
        totalMl: 0,
        sessionsCount: 0,
      });
    }
    const cRow = cattleMap.get(cid);
    cRow.totalMl += ml;
    cRow.sessionsCount += 1;
  }

  const dailyTrends = Array.from(dailyMap.values())
    .sort((a, b) => (a.date < b.date ? -1 : 1))
    .map((d) => ({
      date: d.date,
      totalLiters: roundLiters(d.totalMl / 1000),
      morningLiters: roundLiters(d.morningMl / 1000),
      eveningLiters: roundLiters(d.eveningMl / 1000),
      otherLiters: roundLiters(d.otherMl / 1000),
    }));

  let highestDailyLiters = null;
  let highestDailyDate = null;
  for (const d of dailyTrends) {
    if (highestDailyLiters === null || d.totalLiters > highestDailyLiters) {
      highestDailyLiters = d.totalLiters;
      highestDailyDate = d.date;
    }
  }

  let totalSoldMl = 0;
  let totalSalesPaise = 0;
  let totalReceivedPaise = 0;
  let totalPendingPaise = 0;
  for (const s of sales) {
    totalSoldMl += Number(s.quantityMl || 0);
    totalSalesPaise += Number(s.totalAmountPaise || 0);
    totalReceivedPaise += Number(s.receivedAmountPaise || 0);
    totalPendingPaise += Number(s.pendingAmountPaise || 0);
  }

  const allocTotals = { householdMl: 0, calfFeedingMl: 0, wastageMl: 0, otherMl: 0, saleMl: 0 };
  for (const a of allocations) {
    const ml = Number(a.quantityMl || 0);
    if (a.allocationType === 'household') allocTotals.householdMl += ml;
    else if (a.allocationType === 'calf_feeding') allocTotals.calfFeedingMl += ml;
    else if (a.allocationType === 'wastage') allocTotals.wastageMl += ml;
    else if (a.allocationType === 'sale') allocTotals.saleMl += ml;
    else allocTotals.otherMl += ml;
  }

  const recordedDaysCount = dailyTrends.length;
  const totalLiters = roundLiters(totalMl / 1000);

  return {
    farmId,
    from: rangeFrom,
    to: rangeTo,
    totalLiters,
    averageDailyLiters: recordedDaysCount > 0 ? roundLiters(totalLiters / recordedDaysCount) : null,
    recordedDaysCount,
    calendarDaysCount,
    morningTotalLiters: roundLiters(morningMl / 1000),
    eveningTotalLiters: roundLiters(eveningMl / 1000),
    otherTotalLiters: roundLiters(otherMl / 1000),
    highestDailyLiters,
    highestDailyDate,
    salesSummary: {
      totalSoldLiters: roundLiters(totalSoldMl / 1000),
      totalSalesValueINR: totalSalesPaise / 100,
      totalReceivedINR: totalReceivedPaise / 100,
      totalPendingINR: totalPendingPaise / 100,
    },
    allocationSummary: {
      householdLiters: roundLiters(allocTotals.householdMl / 1000),
      calfFeedingLiters: roundLiters(allocTotals.calfFeedingMl / 1000),
      wastageLiters: roundLiters(allocTotals.wastageMl / 1000),
      otherLiters: roundLiters(allocTotals.otherMl / 1000),
      saleLiters: roundLiters(allocTotals.saleMl / 1000),
    },
    dailyTrends,
    cattleComparison: Array.from(cattleMap.values())
      .map((c) => ({
        cattleId: c.cattleId,
        name: c.name,
        tagId: c.tagId,
        totalLiters: roundLiters(c.totalMl / 1000),
        sessionsCount: c.sessionsCount,
      }))
      .sort((a, b) => b.totalLiters - a.totalLiters),
    qualitySummary: {
      measuredCount: Math.max(fatCount, snfCount),
      avgFatPct: fatCount > 0 ? Math.round((fatSum / fatCount) * 100) / 100 : null,
      avgSnfPct: snfCount > 0 ? Math.round((snfSum / snfCount) * 100) / 100 : null,
      trends: Array.from(dailyMap.values())
        .filter((d) => d.fatCount > 0 || d.snfCount > 0)
        .sort((a, b) => (a.date < b.date ? -1 : 1))
        .map((d) => ({
          date: d.date,
          avgFatPct: d.fatCount > 0 ? Math.round((d.fatSum / d.fatCount) * 100) / 100 : null,
          avgSnfPct: d.snfCount > 0 ? Math.round((d.snfSum / d.snfCount) * 100) / 100 : null,
        })),
    },
  };
}

async function computeDateMilkAvailability({ userId, farmId, date }) {
  const [prodRecords, allocRecords] = await Promise.all([
    MilkProductionRecord.find({ user: userId, farmId, recordingDate: date }).lean(),
    MilkAllocation.find({ user: userId, farmId, allocationDate: date }).lean(),
  ]);

  let totalProducedMl = 0;
  let safeProducedMl = 0;
  let unsafeMl = 0;
  for (const r of prodRecords) {
    const ml = Number(r.quantityMl || 0);
    totalProducedMl += ml;
    if (r.qualityStatus === 'normal') safeProducedMl += ml;
    else unsafeMl += ml;
  }

  let allocatedTotalMl = 0;
  const breakdownMl = { sale: 0, household: 0, calf_feeding: 0, wastage: 0, other: 0 };
  for (const a of allocRecords) {
    const ml = Number(a.quantityMl || 0);
    allocatedTotalMl += ml;
    if (a.allocationType in breakdownMl) breakdownMl[a.allocationType] += ml;
  }

  const availableSaleableMl = Math.max(0, safeProducedMl - allocatedTotalMl);
  return {
    totalProducedMl,
    safeProducedMl,
    unsafeMl,
    allocatedTotalMl,
    availableSaleableMl,
    breakdownMl,
  };
}

async function recordMilkAllocation({ userId, farmId, payload = {} }) {
  const today = getTodayIsoKolkata();
  const allocationDate = String(payload.allocationDate || today).trim();
  if (!isValidIsoDate(allocationDate)) throw makeError(400, 'INVALID_DATE', 'allocationDate must be YYYY-MM-DD.');
  if (allocationDate > today) throw makeError(400, 'FUTURE_DATE_REJECTED', 'Future allocation dates are not allowed.');

  const allocationType = String(payload.allocationType || '').trim();
  if (!['household', 'calf_feeding', 'wastage', 'other'].includes(allocationType)) {
    throw makeError(400, 'INVALID_ALLOCATION_TYPE', 'allocationType must be household, calf_feeding, wastage, or other.');
  }

  const qty = Number(payload.quantityLiters);
  if (!Number.isFinite(qty) || qty <= 0) throw makeError(400, 'INVALID_QUANTITY', 'quantityLiters must be > 0.');
  const quantityMl = Math.round(qty * 1000);
  const notes = String(payload.notes || '').trim().slice(0, 200);
  const idempotencyKey = String(payload.idempotencyKey || '').trim();
  if (!idempotencyKey) throw makeError(400, 'IDEMPOTENCY_KEY_REQUIRED', 'idempotencyKey is required.');

  const requestHash = buildRequestHash({ allocationDate, allocationType, quantityMl, notes });
  const existing = await MilkAllocation.findOne({ user: userId, farmId, idempotencyKey }).lean();
  if (existing) {
    if (existing.requestHash !== requestHash) throw makeError(409, 'IDEMPOTENCY_CONFLICT', 'Idempotency key conflict.');
    return { allocation: existing, idempotentHit: true };
  }

  return withDateAllocationLock(`${userId}:${farmId}:${allocationDate}`, async () => {
    const again = await MilkAllocation.findOne({ user: userId, farmId, idempotencyKey }).lean();
    if (again) return { allocation: again, idempotentHit: true };

    const avail = await computeDateMilkAvailability({ userId, farmId, date: allocationDate });
    const remainingTotalMl = Math.max(0, avail.totalProducedMl - avail.allocatedTotalMl);
    if (quantityMl > remainingTotalMl) {
      throw makeError(
        409,
        'INSUFFICIENT_MILK_AVAILABLE',
        `Only ${roundLiters(remainingTotalMl / 1000)} L of recorded milk is available on ${allocationDate}.`
      );
    }

    const doc = await MilkAllocation.create({
      user: userId,
      farmId,
      allocationDate,
      allocationType,
      quantityMl,
      quantityLiters: quantityMl / 1000,
      notes,
      idempotencyKey,
      requestHash,
    });
    return { allocation: doc.toObject(), idempotentHit: false };
  });
}

async function createMilkFinanceIncome({ userId, farmId, sourceKey, amountPaise, dateStr, description, buyerName, paymentMethod }) {
  if (amountPaise <= 0) return null;
  let existing = await FarmFinanceEntry.findOne({
    userId,
    farmId,
    $or: [{ sourceMovementId: sourceKey }, { idempotencyKey: sourceKey }],
  });
  if (existing) return existing.toObject();

  try {
    const created = await FarmFinanceEntry.create({
      farmId,
      userId,
      enterpriseType: 'dairy',
      type: 'income',
      category: 'milk_sale',
      customCategory: '',
      title: description,
      amountInr: amountPaise / 100,
      totalAmountPaise: amountPaise,
      settledAmountPaise: amountPaise,
      outstandingAmountPaise: 0,
      date: new Date(`${dateStr}T12:00:00.000+05:30`),
      transactionDate: dateStr,
      dairyPaymentStatus: 'received',
      description,
      sourceModule: 'livestock_milk_sale',
      sourceMovementId: sourceKey,
      sourceEventId: sourceKey,
      supplier: buyerName,
      paymentMethod: paymentMethod || null,
      paymentStatus: 'paid',
      isLockedFromInventory: true,
      idempotencyKey: sourceKey,
    });
    await FarmFinancePayment.create({
      user: userId,
      farmId,
      transactionId: created.entryId,
      amountPaise,
      amountInr: amountPaise / 100,
      direction: 'inflow',
      paymentDate: dateStr,
      paymentTimestamp: new Date(`${dateStr}T12:00:00.000+05:30`),
      paymentMethod: paymentMethod || null,
      notes: description,
      idempotencyKey: `init:${created.entryId}`,
      requestHash: sourceKey,
    }).catch(() => {});
    return created.toObject();
  } catch (err) {
    if (err && err.code === 11000) {
      const winner = await FarmFinanceEntry.findOne({
        userId,
        farmId,
        $or: [{ sourceMovementId: sourceKey }, { idempotencyKey: sourceKey }],
      }).lean();
      return winner;
    }
    throw err;
  }
}

async function recordMilkSale({ userId, farmId, payload = {} }) {
  const today = getTodayIsoKolkata();
  const saleDate = String(payload.saleDate || today).trim();
  if (!isValidIsoDate(saleDate)) throw makeError(400, 'INVALID_DATE', 'saleDate must be YYYY-MM-DD.');
  if (saleDate > today) throw makeError(400, 'FUTURE_DATE_REJECTED', 'Future sale dates are not allowed.');

  const buyerType = String(payload.buyerType || '').trim();
  if (!['aavin_coop', 'private_dairy', 'direct_customer', 'other'].includes(buyerType)) {
    throw makeError(400, 'INVALID_BUYER_TYPE', 'Invalid buyerType.');
  }
  const buyerName = String(payload.buyerName || '').trim().slice(0, 120);
  if (!buyerName) throw makeError(400, 'BUYER_NAME_REQUIRED', 'buyerName is required.');

  const qty = Number(payload.quantityLiters);
  const price = Number(payload.pricePerLiterINR);
  if (!Number.isFinite(qty) || qty <= 0) throw makeError(400, 'INVALID_QUANTITY', 'quantityLiters must be > 0.');
  if (!Number.isFinite(price) || price <= 0) throw makeError(400, 'INVALID_PRICE', 'pricePerLiterINR must be > 0.');

  const quantityMl = Math.round(qty * 1000);
  const pricePerLiterPaise = Math.round(price * 100);
  const totalAmountPaise = Math.round((quantityMl / 1000) * pricePerLiterPaise);

  const paymentStatus = String(payload.paymentStatus || 'paid').trim();
  if (!['paid', 'partial', 'pending'].includes(paymentStatus)) {
    throw makeError(400, 'INVALID_PAYMENT_STATUS', 'paymentStatus must be paid, partial, or pending.');
  }

  let receivedAmountPaise = totalAmountPaise;
  if (paymentStatus === 'pending') {
    receivedAmountPaise = 0;
  } else if (paymentStatus === 'partial') {
    const rec = Number(payload.receivedAmountINR);
    if (!Number.isFinite(rec) || rec <= 0) {
      throw makeError(400, 'INVALID_RECEIVED_AMOUNT', 'Partial payment requires receivedAmountINR > 0.');
    }
    receivedAmountPaise = Math.round(rec * 100);
    if (receivedAmountPaise >= totalAmountPaise) {
      throw makeError(400, 'RECEIVED_EXCEEDS_TOTAL', 'Partial payment received amount must be less than total sale amount.');
    }
  }
  const pendingAmountPaise = totalAmountPaise - receivedAmountPaise;

  const paymentMethod = ['cash', 'upi', 'bank_transfer', 'cheque', 'other'].includes(payload.paymentMethod)
    ? payload.paymentMethod
    : null;
  const notes = String(payload.notes || '').trim().slice(0, 250);
  const idempotencyKey = String(payload.idempotencyKey || '').trim();
  if (!idempotencyKey) throw makeError(400, 'IDEMPOTENCY_KEY_REQUIRED', 'idempotencyKey is required.');

  const requestHash = buildRequestHash({
    saleDate,
    buyerType,
    buyerName,
    quantityMl,
    pricePerLiterPaise,
    receivedAmountPaise,
    paymentStatus,
    paymentMethod,
    notes,
  });

  const existing = await MilkSale.findOne({ user: userId, farmId, idempotencyKey }).lean();
  if (existing) {
    if (existing.requestHash !== requestHash) throw makeError(409, 'IDEMPOTENCY_CONFLICT', 'Idempotency key conflict.');
    return { sale: existing, idempotentHit: true };
  }

  return withDateAllocationLock(`${userId}:${farmId}:${saleDate}`, async () => {
    const again = await MilkSale.findOne({ user: userId, farmId, idempotencyKey }).lean();
    if (again) return { sale: again, idempotentHit: true };

    const avail = await computeDateMilkAvailability({ userId, farmId, date: saleDate });
    if (quantityMl > avail.availableSaleableMl) {
      throw makeError(
        409,
        'INSUFFICIENT_SALEABLE_MILK',
        `Only ${roundLiters(avail.availableSaleableMl / 1000)} L of safe saleable milk is available on ${saleDate}.`
      );
    }

    const saleId = crypto.randomUUID();
    const alloc = await MilkAllocation.create({
      user: userId,
      farmId,
      allocationDate: saleDate,
      allocationType: 'sale',
      quantityMl,
      quantityLiters: quantityMl / 1000,
      saleId,
      notes: `Sale to ${buyerName}`,
      idempotencyKey: `sale_alloc:${idempotencyKey}`,
      requestHash,
    });

    const saleDoc = await MilkSale.create({
      saleId,
      user: userId,
      farmId,
      saleDate,
      buyerType,
      buyerName,
      quantityMl,
      quantityLiters: quantityMl / 1000,
      pricePerLiterPaise,
      pricePerLiterINR: pricePerLiterPaise / 100,
      totalAmountPaise,
      totalAmountINR: totalAmountPaise / 100,
      receivedAmountPaise,
      receivedAmountINR: receivedAmountPaise / 100,
      pendingAmountPaise,
      pendingAmountINR: pendingAmountPaise / 100,
      paymentStatus,
      paymentMethod,
      fatPercentage: payload.fatPercentage ?? null,
      snfPercentage: payload.snfPercentage ?? null,
      linkedAllocationId: alloc.allocationId,
      processingStatus: receivedAmountPaise > 0 ? 'pending_finance' : 'completed',
      notes,
      idempotencyKey,
      requestHash,
    });

    if (receivedAmountPaise > 0) {
      try {
        if (payload.__simulateFinanceFailure) throw new Error('SIMULATED_MILK_FINANCE_FAILURE');
        const fin = await createMilkFinanceIncome({
          userId,
          farmId,
          sourceKey: `milk_sale:${saleDoc.saleId}`,
          amountPaise: receivedAmountPaise,
          dateStr: saleDate,
          description: `Milk sale: ${quantityMl / 1000} L to ${buyerName}`,
          buyerName,
          paymentMethod,
        });
        saleDoc.linkedFinanceEntryId = fin ? fin.entryId : null;
        saleDoc.processingStatus = 'completed';
        await saleDoc.save();
      } catch (finErr) {
        saleDoc.processingStatus = 'needs_attention';
        await saleDoc.save();
      }
    }

    return { sale: saleDoc.toObject(), idempotentHit: false };
  });
}

async function recordMilkSalePayment({ userId, farmId, saleId, payload = {} }) {
  const sale = await MilkSale.findOne({ user: userId, farmId, saleId });
  if (!sale) throw makeError(404, 'SALE_NOT_FOUND', 'Milk sale not found.');

  const idempotencyKey = String(payload.idempotencyKey || '').trim();
  if (!idempotencyKey) throw makeError(400, 'IDEMPOTENCY_KEY_REQUIRED', 'idempotencyKey is required.');

  const existingPay = (sale.payments || []).find((p) => p.idempotencyKey === idempotencyKey);
  if (existingPay) {
    return { sale: sale.toObject(), idempotentHit: true };
  }

  const amt = Number(payload.amountINR);
  if (!Number.isFinite(amt) || amt <= 0) throw makeError(400, 'INVALID_PAYMENT', 'amountINR must be > 0.');
  const amountPaise = Math.round(amt * 100);
  if (amountPaise > sale.pendingAmountPaise) {
    throw makeError(409, 'PAYMENT_EXCEEDS_PENDING', `Payment exceeds remaining pending amount (₹${sale.pendingAmountINR}).`);
  }

  const today = getTodayIsoKolkata();
  const paymentDate = String(payload.paymentDate || today).trim();
  if (!isValidIsoDate(paymentDate)) throw makeError(400, 'INVALID_DATE', 'paymentDate must be YYYY-MM-DD.');
  const paymentMethod = ['cash', 'upi', 'bank_transfer', 'cheque', 'other'].includes(payload.paymentMethod)
    ? payload.paymentMethod
    : null;
  const paymentId = crypto.randomUUID();

  const fin = await createMilkFinanceIncome({
    userId,
    farmId,
    sourceKey: `milk_pay:${paymentId}`,
    amountPaise,
    dateStr: paymentDate,
    description: `Milk sale payment: ${sale.buyerName}`,
    buyerName: sale.buyerName,
    paymentMethod,
  });

  sale.payments.push({
    paymentId,
    amountPaise,
    amountINR: amountPaise / 100,
    paymentDate,
    paymentMethod,
    linkedFinanceEntryId: fin ? fin.entryId : null,
    idempotencyKey,
    notes: String(payload.notes || '').trim(),
  });
  sale.receivedAmountPaise += amountPaise;
  sale.receivedAmountINR = sale.receivedAmountPaise / 100;
  sale.pendingAmountPaise = Math.max(0, sale.totalAmountPaise - sale.receivedAmountPaise);
  sale.pendingAmountINR = sale.pendingAmountPaise / 100;
  sale.paymentStatus = sale.pendingAmountPaise === 0 ? 'paid' : 'partial';
  await sale.save();

  return { sale: sale.toObject(), idempotentHit: false };
}

async function getMilkSalesSummary({ userId, farmId, date = null }) {
  const targetDate = date && isValidIsoDate(date) ? date : getTodayIsoKolkata();
  const [avail, sales, allocations] = await Promise.all([
    computeDateMilkAvailability({ userId, farmId, date: targetDate }),
    MilkSale.find({ user: userId, farmId }).sort({ saleDate: -1, createdAt: -1 }).limit(30).lean(),
    MilkAllocation.find({ user: userId, farmId, allocationDate: targetDate }).sort({ createdAt: -1 }).lean(),
  ]);

  let totalSalesPaise = 0;
  let totalReceivedPaise = 0;
  let totalPendingPaise = 0;
  for (const s of sales) {
    totalSalesPaise += Number(s.totalAmountPaise || 0);
    totalReceivedPaise += Number(s.receivedAmountPaise || 0);
    totalPendingPaise += Number(s.pendingAmountPaise || 0);
  }

  return {
    farmId,
    date: targetDate,
    todayProducedLiters: roundLiters(avail.totalProducedMl / 1000),
    todayUnsafeLiters: roundLiters(avail.unsafeMl / 1000),
    allocatedBreakdown: {
      saleLiters: roundLiters(avail.breakdownMl.sale / 1000),
      householdLiters: roundLiters(avail.breakdownMl.household / 1000),
      calfFeedingLiters: roundLiters(avail.breakdownMl.calf_feeding / 1000),
      wastageLiters: roundLiters(avail.breakdownMl.wastage / 1000),
      otherLiters: roundLiters(avail.breakdownMl.other / 1000),
    },
    availableSaleableLiters: roundLiters(avail.availableSaleableMl / 1000),
    totalSalesValueINR: totalSalesPaise / 100,
    totalReceivedINR: totalReceivedPaise / 100,
    totalPendingINR: totalPendingPaise / 100,
    sales,
    allocations,
  };
}

async function reconcilePendingMilkFinance({ userId = null, farmId = null } = {}) {
  const filter = {
    processingStatus: { $in: ['pending_finance', 'needs_attention'] },
    receivedAmountPaise: { $gt: 0 },
  };
  if (userId) filter.user = userId;
  if (farmId) filter.farmId = farmId;
  const pending = await MilkSale.find(filter);
  let recovered = 0;
  for (const sale of pending) {
    const fin = await createMilkFinanceIncome({
      userId: sale.user,
      farmId: sale.farmId,
      sourceKey: `milk_sale:${sale.saleId}`,
      amountPaise: sale.receivedAmountPaise,
      dateStr: sale.saleDate,
      description: `Milk sale: ${sale.quantityLiters} L to ${sale.buyerName}`,
      buyerName: sale.buyerName,
      paymentMethod: sale.paymentMethod,
    });
    sale.linkedFinanceEntryId = fin ? fin.entryId : null;
    sale.processingStatus = 'completed';
    await sale.save();
    recovered += 1;
  }
  return { checked: pending.length, recovered };
}

module.exports = {
  getEligibleCattleForMilk,
  recordMilkProduction,
  listMilkProductionHistory,
  getMilkRecordById,
  correctMilkProductionRecord,
  getMilkDashboardSummary,
  getMilkAnalytics,
  recordMilkAllocation,
  recordMilkSale,
  recordMilkSalePayment,
  getMilkSalesSummary,
  reconcilePendingMilkFinance,
};
