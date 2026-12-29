const express = require('express');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const router = express.Router({ mergeParams: true });
const auth = require('../middleware/auth');
const FarmPlot = require('../models/FarmPlot');
const PhysicalPlot = require('../models/PhysicalPlot');
const CultivationCycle = require('../models/CultivationCycle');
const SoilTestRecord = require('../models/SoilTestRecord');
const IrrigationLog = require('../models/IrrigationLog');
const FarmFinanceEntry = require('../models/FarmFinanceEntry');
const {
  FarmWorker,
  WorkerAttendance,
  WorkerWageRecord,
} = require('../models/FarmLabour');
const {
  FarmInventoryItem,
  StockMovement,
  FarmDiaryEntry,
  FertilizerApplication,
} = require('../models/FarmOperations');

function mapInventoryCatToFinanceCat(cat) {
  if (cat === 'seed') return 'seeds';
  if (cat === 'fertilizer' || cat === 'organic') return 'fertilizer';
  if (cat === 'pesticide') return 'pesticide';
  if (cat === 'equipment') return 'equipment';
  return 'other';
}
const {
  AREA_EPSILON,
  computeFarmLandUtilization,
  getFarmCanonicalAcres,
  roundArea,
  toCanonicalAcres,
} = require('../utils/areaUnits');
const { withFarmAllocationLock } = require('../utils/farmAllocationLock');
const {
  buildUnifiedFarmMemory,
  generateCropRotationRecommendations,
  answerFarmAdvisorQuestion,
} = require('../services/farmMemoryEngine');
const Task = require('../models/Task');
const {
  mapUiCategoryToLegacy,
  getFarmTasksWithSummary,
  confirmTaskActivity,
  postponeFarmTaskRecord,
  markTaskNotCompletedRecord,
  buildSmartBriefing,
} = require('../services/farmTaskEngine');

const diaryPhotoStorage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    const dir = path.join(__dirname, '../uploads');
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname) || '.jpg';
    cb(null, `diary-${req.params.diaryId}-${Date.now()}${ext}`);
  },
});

const uploadDiaryPhoto = multer({
  storage: diaryPhotoStorage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (allowed.includes(String(file.mimetype || '').toLowerCase())) {
      cb(null, true);
    } else {
      cb(new Error('Only JPEG, PNG, and WebP images are supported'));
    }
  },
});

async function requireOwnedFarm(req, res) {
  const farm = await FarmPlot.findOne({
    farmId: req.params.farmId,
    userId: req.user.id,
  }).lean();
  if (!farm) {
    res.status(404).json({ success: false, message: 'Farm not found' });
    return null;
  }
  return farm;
}

// Phase 7.4 — Farm Digital Passport
router.get('/passport', auth, async (req, res) => {
  try {
    const farm = await requireOwnedFarm(req, res);
    if (!farm) return;

    const [plots, cycles, soilTests] = await Promise.all([
      PhysicalPlot.find({ farmId: farm.farmId, userId: req.user.id, status: 'active' }).lean(),
      CultivationCycle.find({ farmId: farm.farmId, userId: req.user.id }).lean(),
      SoilTestRecord.find({ farmId: farm.farmId, userId: req.user.id })
        .sort({ sampleDate: -1 })
        .limit(1)
        .lean(),
    ]);

    const farmAreaAcres = getFarmCanonicalAcres(farm);
    const allocatedAcres = roundArea(
      plots.reduce((s, p) => s + (Number.isFinite(p.canonicalAreaAcres) ? p.canonicalAreaAcres : 0), 0)
    );
    const activeCycles = cycles.filter(
      (c) => c.status === 'active' || c.status === 'harvesting'
    );
    const completedCycles = cycles.filter((c) => c.status === 'completed');
    const util = computeFarmLandUtilization(farm, cycles);
    const cultivatedAcres = util.occupiedAcres;

    const checks = [
      Boolean(farm.name),
      Boolean(
        farm.district ||
          farm.administrativeLocation?.districtName ||
          (farm.latitude && farm.longitude)
      ),
      farmAreaAcres !== null,
      Boolean(farm.landOwnership),
      Boolean(farm.farmingPreferences?.farmingMethod),
      Boolean(farm.waterResources?.waterSources?.length),
      Boolean(
        farm.cropPreferences?.preferredCropIds?.length ||
          farm.cropPreferences?.needsCropSuggestions ||
          cycles.length > 0
      ),
    ];
    const completenessPercent = Math.round(
      (checks.filter(Boolean).length / checks.length) * 100
    );

    return res.json({
      success: true,
      passport: {
        farmId: farm.farmId,
        name: farm.name,
        state: farm.state || farm.administrativeLocation?.stateName || 'Tamil Nadu',
        district: farm.district || farm.administrativeLocation?.districtName || null,
        taluk: farm.taluk || farm.administrativeLocation?.talukName || null,
        village: farm.village || farm.administrativeLocation?.villageName || null,
        latitude: farm.latitude ?? null,
        longitude: farm.longitude ?? null,
        elevationMeters: farm.elevationMeters ?? null,
        coverImage: farm.coverImage || '',
        farmAreaAcres,
        allocatedAcres,
        cultivatedAcres,
        availableAcres: util.availableAcres,
        isOverAllocated: util.isOverAllocated,
        activePlotCount: plots.length,
        activeCropCount: activeCycles.length,
        completedCycleCount: completedCycles.length,
        landOwnership: farm.landOwnership || null,
        farmingMethod: farm.farmingPreferences?.farmingMethod || null,
        cultivationPatterns: farm.farmingPreferences?.cultivationPatterns || [],
        waterSources: farm.waterResources?.waterSources || [],
        irrigationMethods: farm.waterResources?.irrigationMethods || [],
        waterAvailability: farm.waterResources?.waterAvailability || null,
        cropPreferences: farm.cropPreferences || {
          farmingIntent: null,
          preferredCropIds: [],
          needsCropSuggestions: false,
        },
        livestockDetails: farm.livestockDetails || {
          ownershipStatus: null,
          selectedTypes: [],
          counts: {},
        },
        profileVersion: farm.profileVersion ?? 1,
        latestSoilTest: soilTests[0] || null,
        completenessPercent,
        createdAt: farm.createdAt,
        updatedAt: farm.updatedAt,
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

// Phase 7.5 & 7.6 — Cultivation Cycles & Automatic Harvest History
router.get('/cultivations', auth, async (req, res) => {
  try {
    const farm = await requireOwnedFarm(req, res);
    if (!farm) return;

    const statusParam = String(req.query.status || '').toLowerCase();
    const allCycles = await CultivationCycle.find({
      farmId: farm.farmId,
      userId: req.user.id,
    })
      .sort({ plantingDate: -1 })
      .lean();

    const landUtilization = computeFarmLandUtilization(farm, allCycles);
    const summary = {
      total: allCycles.length,
      active: allCycles.filter((c) => c.status === 'active' || c.status === 'harvesting').length,
      completed: allCycles.filter((c) => c.status === 'completed').length,
      failed: allCycles.filter((c) => c.status === 'failed').length,
      cancelled: allCycles.filter((c) => c.status === 'cancelled').length,
    };

    const cycles =
      statusParam === 'active'
        ? allCycles.filter((c) => c.status === 'active' || c.status === 'harvesting')
        : ['completed', 'failed', 'cancelled', 'harvesting'].includes(statusParam)
        ? allCycles.filter((c) => c.status === statusParam)
        : allCycles;

    return res.json({ success: true, cycles, summary, landUtilization });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

router.post('/cultivations', auth, async (req, res) => {
  try {
    const farm = await requireOwnedFarm(req, res);
    if (!farm) return;

    const {
      plotId,
      cropName,
      variety,
      plantingDate,
      expectedHarvestDate,
      actualHarvestDate,
      area,
      areaUnit = 'acres',
      cultivationPattern = 'sole',
      stage = 'seedling',
      status: requestedStatus,
      notes,
      idempotencyKey,
    } = req.body || {};

    if (!cropName || !String(cropName).trim()) {
      return res.status(400).json({ success: false, message: 'Crop name is required' });
    }

    const trimmedIdem =
      typeof idempotencyKey === 'string' && idempotencyKey.trim()
        ? idempotencyKey.trim()
        : undefined;
    if (trimmedIdem) {
      const existingCycle = await CultivationCycle.findOne({
        userId: req.user.id,
        farmId: farm.farmId,
        idempotencyKey: trimmedIdem,
      }).lean();
      if (existingCycle) {
        return res.status(200).json({ success: true, cycle: existingCycle, deduplicated: true });
      }
    }

    if (plotId) {
      const plot = await PhysicalPlot.findOne({
        plotId,
        farmId: farm.farmId,
        userId: req.user.id,
      }).lean();
      if (!plot) {
        return res.status(404).json({ success: false, message: 'Target physical plot not found' });
      }
    }

    const numericArea = area !== undefined && area !== null && area !== '' ? Number(area) : null;
    const canonicalAreaAcres =
      numericArea !== null && Number.isFinite(numericArea) && numericArea > 0
        ? toCanonicalAcres(numericArea, areaUnit)
        : null;

    const resolvedStatus =
      requestedStatus === 'completed' || stage === 'harvested'
        ? 'completed'
        : requestedStatus === 'failed'
        ? 'failed'
        : requestedStatus === 'cancelled'
        ? 'cancelled'
        : requestedStatus === 'harvesting'
        ? 'harvesting'
        : 'active';

    const lockResult = await withFarmAllocationLock(farm.farmId, req.user.id, async (lockedFarm) => {
      if (trimmedIdem) {
        const existingCycle = await CultivationCycle.findOne({
          userId: req.user.id,
          farmId: farm.farmId,
          idempotencyKey: trimmedIdem,
        }).lean();
        if (existingCycle) {
          return { status: 200, body: { success: true, cycle: existingCycle, deduplicated: true } };
        }
      }

      if (
        (resolvedStatus === 'active' || resolvedStatus === 'harvesting') &&
        cultivationPattern !== 'intercrop' &&
        cultivationPattern !== 'mixed' &&
        canonicalAreaAcres !== null
      ) {
        const allCycles = await CultivationCycle.find({
          farmId: farm.farmId,
          userId: req.user.id,
        })
          .select('canonicalAreaAcres cultivationPattern status landReleased')
          .lean();
        const util = computeFarmLandUtilization(lockedFarm, allCycles);
        if (util.totalAcres !== null && util.occupiedAcres + canonicalAreaAcres > util.totalAcres + AREA_EPSILON) {
          return {
            status: 409,
            body: {
              success: false,
              code: 'exceeds_farm_area',
              message: 'Cultivated area cannot exceed available farm land',
              farmAreaAcres: util.totalAcres,
              usedAcres: util.occupiedAcres,
              availableAcres: util.availableAcres,
            },
          };
        }
      }

      const created = await CultivationCycle.create({
        farmId: farm.farmId,
        plotId: plotId || null,
        userId: req.user.id,
        cropName: String(cropName).trim().slice(0, 80),
        variety: typeof variety === 'string' ? variety.trim().slice(0, 80) : '',
        plantingDate: plantingDate ? new Date(plantingDate) : new Date(),
        expectedHarvestDate: expectedHarvestDate ? new Date(expectedHarvestDate) : null,
        actualHarvestDate:
          actualHarvestDate
            ? new Date(actualHarvestDate)
            : resolvedStatus === 'completed'
            ? new Date()
            : null,
        area: numericArea,
        areaUnit,
        canonicalAreaAcres,
        cultivationPattern,
        stage: resolvedStatus === 'completed' ? 'Harvest' : stage,
        stageConfirmedByFarmer: true,
        stageHistory: [
          {
            stage: resolvedStatus === 'completed' ? 'Harvest' : stage,
            confirmedByFarmer: true,
            updatedAt: new Date(),
          },
        ],
        status: resolvedStatus,
        landReleased: resolvedStatus === 'completed' || resolvedStatus === 'cancelled',
        notes: typeof notes === 'string' ? notes.trim().slice(0, 500) : '',
        idempotencyKey: trimmedIdem,
      });

      return { status: 201, body: { success: true, cycle: created } };
    });

    if (lockResult.notFound) {
      return res.status(404).json({ success: false, message: 'Farm not found' });
    }
    if (lockResult.lockTimeout) {
      return res.status(409).json({
        success: false,
        code: 'allocation_busy',
        message: 'Another land allocation is in progress. Please retry.',
      });
    }
    return res.status(lockResult.status).json(lockResult.body);
  } catch (err) {
    if (err && err.code === 11000 && req.body?.idempotencyKey) {
      const existingCycle = await CultivationCycle.findOne({
        userId: req.user.id,
        farmId: req.params.farmId,
        idempotencyKey: String(req.body.idempotencyKey).trim(),
      }).lean();
      if (existingCycle) {
        return res.status(200).json({ success: true, cycle: existingCycle, deduplicated: true });
      }
    }
    return res.status(400).json({ success: false, message: err.message });
  }
});

router.get('/cultivations/:cycleId', auth, async (req, res) => {
  try {
    const farm = await requireOwnedFarm(req, res);
    if (!farm) return;

    const cycle = await CultivationCycle.findOne({
      cycleId: req.params.cycleId,
      farmId: farm.farmId,
      userId: req.user.id,
    }).lean();
    if (!cycle) {
      return res.status(404).json({ success: false, message: 'Cultivation cycle not found' });
    }

    const [soilTests, irrigationLogs, fertilizerLogs, financeEntries] = await Promise.all([
      SoilTestRecord.find({ farmId: farm.farmId, userId: req.user.id })
        .sort({ sampleDate: -1 })
        .limit(5)
        .lean(),
      IrrigationLog.find({ farmId: farm.farmId, userId: req.user.id })
        .sort({ date: -1 })
        .limit(10)
        .lean(),
      FertilizerApplication.find({ farmId: farm.farmId, userId: req.user.id })
        .sort({ date: -1 })
        .limit(10)
        .lean(),
      FarmFinanceEntry.find({
        farmId: farm.farmId,
        userId: req.user.id,
        cycleId: cycle.cycleId,
      })
        .sort({ date: -1 })
        .lean(),
    ]);

    return res.json({
      success: true,
      cycle,
      linkedRecords: {
        soilTests,
        irrigationLogs,
        fertilizerLogs,
        financeEntries,
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

router.put('/cultivations/:cycleId', auth, async (req, res) => {
  try {
    const farm = await requireOwnedFarm(req, res);
    if (!farm) return;

    const {
      stage,
      stageConfirmedByFarmer,
      status,
      landReleased,
      failureReason,
      outcomeNotes,
      actualHarvestDate,
      notes,
      expectedHarvestDate,
      variety,
      area,
      areaUnit,
    } = req.body || {};

    const updates = {};
    if (stage) updates.stage = String(stage).trim().slice(0, 60);
    if (typeof stageConfirmedByFarmer === 'boolean') {
      updates.stageConfirmedByFarmer = stageConfirmedByFarmer;
    }
    if (status) updates.status = status;
    if (typeof landReleased === 'boolean') updates.landReleased = landReleased;
    if (status === 'completed' || status === 'cancelled') {
      updates.landReleased = true;
      if (!actualHarvestDate) updates.actualHarvestDate = new Date();
    }
    if (actualHarvestDate !== undefined) {
      updates.actualHarvestDate = actualHarvestDate ? new Date(actualHarvestDate) : null;
    }
    if (failureReason !== undefined) {
      updates.failureReason = String(failureReason).trim().slice(0, 300);
    }
    if (outcomeNotes !== undefined) {
      updates.outcomeNotes = String(outcomeNotes).trim().slice(0, 400);
    }
    if (notes !== undefined) updates.notes = String(notes).trim().slice(0, 500);
    if (variety !== undefined) updates.variety = String(variety).trim().slice(0, 80);
    if (expectedHarvestDate !== undefined) {
      updates.expectedHarvestDate = expectedHarvestDate ? new Date(expectedHarvestDate) : null;
    }
    if (area !== undefined && area !== null && area !== '') {
      const numArea = Number(area);
      const unit = areaUnit || 'acres';
      if (Number.isFinite(numArea) && numArea >= 0.01) {
        updates.area = numArea;
        updates.areaUnit = unit;
        updates.canonicalAreaAcres = toCanonicalAcres(numArea, unit);
      }
    }

    const updateDoc = { $set: updates };
    if (stage) {
      updateDoc.$push = {
        stageHistory: {
          stage: updates.stage,
          confirmedByFarmer: stageConfirmedByFarmer !== false,
          updatedAt: new Date(),
        },
      };
    }

    const cycle = await CultivationCycle.findOneAndUpdate(
      { cycleId: req.params.cycleId, farmId: farm.farmId, userId: req.user.id },
      updateDoc,
      { new: true, runValidators: true }
    );
    if (!cycle) {
      return res.status(404).json({ success: false, message: 'Cultivation cycle not found' });
    }
    return res.json({ success: true, cycle });
  } catch (err) {
    return res.status(err.statusCode || 400).json({
      success: false,
      code: err.code || 'CONFIRM_ACTIVITY_FAILED',
      message: err.message,
    });
  }
});

router.post('/cultivations/:cycleId/harvests', auth, async (req, res) => {
  try {
    const farm = await requireOwnedFarm(req, res);
    if (!farm) return;

    const {
      harvestDate,
      yieldQty,
      yieldUnit = 'kg',
      quality = 'good',
      soldQty = 0,
      sellingPricePerUnit = 0,
      marketValueInr,
      buyerOrChannel = '',
      notes = '',
      markCompleted = false,
      addToHarvestStock = false,
      idempotencyKey,
    } = req.body || {};

    const qty = Number(yieldQty);
    if (!Number.isFinite(qty) || qty <= 0) {
      return res.status(400).json({ success: false, message: 'Valid positive yield quantity is required' });
    }
    const sold = Math.max(0, Number(soldQty) || 0);
    const unitPrice = Math.max(0, Number(sellingPricePerUnit) || 0);
    const computedRevenue =
      sold > 0 && unitPrice > 0
        ? roundArea(sold * unitPrice, 2)
        : Number(marketValueInr) > 0
        ? roundArea(Number(marketValueInr), 2)
        : 0;

    const cycle = await CultivationCycle.findOne({
      cycleId: req.params.cycleId,
      farmId: farm.farmId,
      userId: req.user.id,
    });
    if (!cycle) {
      return res.status(404).json({ success: false, message: 'Cultivation cycle not found' });
    }

    const trimmedHarvestIdem =
      typeof idempotencyKey === 'string' && idempotencyKey.trim()
        ? idempotencyKey.trim()
        : undefined;
    if (
      trimmedHarvestIdem &&
      cycle.harvestRecords.some((h) => h.idempotencyKey === trimmedHarvestIdem)
    ) {
      return res.status(200).json({ success: true, cycle, deduplicated: true });
    }

    cycle.harvestRecords.push({
      harvestDate: harvestDate ? new Date(harvestDate) : new Date(),
      yieldQty: qty,
      yieldUnit,
      quality,
      soldQty: sold,
      sellingPricePerUnit: unitPrice,
      marketValueInr: computedRevenue,
      buyerOrChannel: String(buyerOrChannel).trim().slice(0, 100),
      notes: String(notes).trim().slice(0, 300),
      idempotencyKey: trimmedHarvestIdem,
    });
    cycle.totalYieldQty = roundArea((cycle.totalYieldQty || 0) + qty, 3);
    cycle.totalRevenueInr = roundArea((cycle.totalRevenueInr || 0) + computedRevenue, 2);
    if (markCompleted) {
      cycle.status = 'completed';
      cycle.stage = 'Harvest';
      cycle.stageConfirmedByFarmer = true;
      cycle.landReleased = true;
      cycle.actualHarvestDate = harvestDate ? new Date(harvestDate) : new Date();
    } else if (cycle.status === 'active') {
      cycle.status = 'harvesting';
    }
    await cycle.save();

    if (computedRevenue > 0) {
      await FarmFinanceEntry.create({
        farmId: farm.farmId,
        plotId: cycle.plotId,
        cycleId: cycle.cycleId,
        userId: req.user.id,
        type: 'income',
        category: 'harvest_sale',
        amountInr: computedRevenue,
        date: harvestDate ? new Date(harvestDate) : new Date(),
        description: `${cycle.cropName} harvest (${sold > 0 ? sold : qty} ${yieldUnit})`,
      });
    }

    if (addToHarvestStock && qty > 0) {
      const harvestDt = harvestDate ? new Date(harvestDate) : new Date();
      const stockItem = await FarmInventoryItem.findOneAndUpdate(
        {
          farmId: farm.farmId,
          userId: req.user.id,
          category: 'harvest_stock',
          name: cycle.cropName,
          unit: yieldUnit,
        },
        {
          $inc: { quantity: qty },
          $set: { cycleId: cycle.cycleId, harvestDate: harvestDt, status: 'active' },
          $setOnInsert: {
            farmId: farm.farmId,
            userId: req.user.id,
            category: 'harvest_stock',
            name: cycle.cropName,
            unit: yieldUnit,
          },
        },
        { upsert: true, new: true }
      );
      const harvestMoveKey = idempotencyKey ? `${idempotencyKey}-hstock` : null;
      const existingMove = harvestMoveKey
        ? await StockMovement.findOne({ userId: req.user.id, farmId: farm.farmId, idempotencyKey: harvestMoveKey }).lean()
        : null;
      if (!existingMove) {
        await StockMovement.create({
          userId: req.user.id,
          farmId: farm.farmId,
          itemId: stockItem.itemId,
          itemName: stockItem.name,
          category: 'harvest_stock',
          movementType: 'harvest_received',
          quantityDelta: qty,
          quantityAfter: stockItem.quantity,
          unit: yieldUnit,
          date: harvestDt,
          cycleId: cycle.cycleId,
          cropName: cycle.cropName,
          purpose: 'Harvest received into stock',
          notes: typeof notes === 'string' ? notes.trim() : '',
          idempotencyKey: harvestMoveKey,
        });
      }
    }

    return res.status(201).json({ success: true, cycle });
  } catch (err) {
    return res.status(err.statusCode || 400).json({
      success: false,
      code: err.code || 'CONFIRM_ACTIVITY_FAILED',
      message: err.message,
    });
  }
});

// Phase 7.7 — Soil Nutrition Intelligence
router.get('/soil-tests', auth, async (req, res) => {
  try {
    const farm = await requireOwnedFarm(req, res);
    if (!farm) return;
    const tests = await SoilTestRecord.find({
      farmId: farm.farmId,
      userId: req.user.id,
    })
      .sort({ sampleDate: -1, createdAt: -1 })
      .lean();

    let trend = null;
    if (tests.length >= 2) {
      const latest = tests[0];
      const compatiblePrev = tests.slice(1).find(
        (t) =>
          (t.npkUnit || 'kg/ha') === (latest.npkUnit || 'kg/ha') &&
          (t.measurementMethod || 'lab_standard') === (latest.measurementMethod || 'lab_standard')
      );
      if (compatiblePrev) {
        const diff = (a, b) =>
          typeof a === 'number' && typeof b === 'number' ? roundArea(a - b, 2) : null;
        trend = {
          phDelta: diff(latest.ph, compatiblePrev.ph),
          nitrogenDelta: diff(latest.nitrogenKgHa, compatiblePrev.nitrogenKgHa),
          phosphorusDelta: diff(latest.phosphorusKgHa, compatiblePrev.phosphorusKgHa),
          potassiumDelta: diff(latest.potassiumKgHa, compatiblePrev.potassiumKgHa),
        };
      }
    }

    return res.json({ success: true, tests, trend });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

router.get('/fertilizer-logs', auth, async (req, res) => {
  try {
    const farm = await requireOwnedFarm(req, res);
    if (!farm) return;
    const logs = await FertilizerApplication.find({
      farmId: farm.farmId,
      userId: req.user.id,
    })
      .sort({ date: -1, createdAt: -1 })
      .lean();
    return res.json({ success: true, logs });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

router.post('/fertilizer-logs', auth, async (req, res) => {
  try {
    const farm = await requireOwnedFarm(req, res);
    if (!farm) return;
    const body = req.body || {};
    const idemKey =
      typeof body.idempotencyKey === 'string' && body.idempotencyKey.trim()
        ? body.idempotencyKey.trim()
        : null;

    if (idemKey) {
      const existing = await FertilizerApplication.findOne({
        userId: req.user.id,
        farmId: farm.farmId,
        idempotencyKey: idemKey,
      }).lean();
      if (existing) return res.status(200).json({ success: true, log: existing, deduplicated: true });
    }

    const qty = Number(body.quantity);
    if (!body.productName || !Number.isFinite(qty) || qty <= 0) {
      return res.status(400).json({ success: false, message: 'Product name and valid positive quantity required' });
    }

    const parsedArea =
      body.appliedArea !== undefined && body.appliedArea !== null && body.appliedArea !== ''
        ? Number(body.appliedArea)
        : null;
    if (parsedArea !== null && (!Number.isFinite(parsedArea) || parsedArea < 0)) {
      return res.status(400).json({ success: false, message: 'Invalid applied area' });
    }

    const parsedCost =
      body.costInr !== undefined && body.costInr !== null && body.costInr !== ''
        ? Number(body.costInr)
        : null;
    if (parsedCost !== null && (!Number.isFinite(parsedCost) || parsedCost < 0)) {
      return res.status(400).json({ success: false, message: 'Invalid cost value' });
    }

    let linkedInventoryItemId = null;
    let linkedStockMovementId = null;
    let deductedItem = null;
    if (body.deductFromInventory && body.inventoryItemId) {
      const invId = String(body.inventoryItemId).trim();
      const updatedInv = await FarmInventoryItem.findOneAndUpdate(
        {
          itemId: invId,
          farmId: farm.farmId,
          userId: req.user.id,
          category: { $ne: 'equipment' },
          quantity: { $gte: qty },
        },
        { $inc: { quantity: -qty } },
        { new: true }
      );
      if (!updatedInv) {
        const exists = await FarmInventoryItem.findOne({
          itemId: invId,
          farmId: farm.farmId,
          userId: req.user.id,
        }).lean();
        if (exists) {
          if (exists.category === 'equipment') {
            return res.status(400).json({ success: false, message: 'Equipment cannot be deducted as consumable stock' });
          }
          return res.status(409).json({
            success: false,
            code: 'insufficient_stock',
            message: `Insufficient inventory stock (${exists.quantity} ${exists.unit} available)`,
            availableQuantity: exists.quantity,
          });
        }
        return res.status(404).json({ success: false, message: 'Selected inventory item not found' });
      }
      deductedItem = updatedInv;
      linkedInventoryItemId = updatedInv.itemId;
    }

    let linkedFinanceEntryId = null;
    if (parsedCost !== null && parsedCost > 0 && body.recordFinanceExpense !== false && !deductedItem) {
      const finEntry = await FarmFinanceEntry.create({
        farmId: farm.farmId,
        cycleId: body.cycleId || null,
        userId: req.user.id,
        type: 'expense',
        category: 'fertilizer',
        amountInr: parsedCost,
        date: body.date ? new Date(body.date) : new Date(),
        description: `${String(body.productName).trim()} (${qty} ${body.unit || 'kg'})`,
      });
      linkedFinanceEntryId = finEntry.entryId;
    }

    const log = await FertilizerApplication.create({
      farmId: farm.farmId,
      plotId: body.plotId || null,
      cycleId: body.cycleId || null,
      cropName: typeof body.cropName === 'string' ? body.cropName.trim() : '',
      userId: req.user.id,
      date: body.date ? new Date(body.date) : new Date(),
      productName: String(body.productName).trim().slice(0, 100),
      nutrientType: body.nutrientType || 'other',
      quantity: qty,
      unit: typeof body.unit === 'string' && body.unit.trim() ? body.unit.trim() : 'kg',
      appliedArea: parsedArea,
      appliedAreaUnit: typeof body.appliedAreaUnit === 'string' && body.appliedAreaUnit.trim() ? body.appliedAreaUnit.trim() : 'acres',
      applicationMethod: body.applicationMethod || 'basal',
      costInr: parsedCost,
      linkedFinanceEntryId,
      linkedInventoryItemId,
      notes: typeof body.notes === 'string' ? body.notes.trim() : '',
      idempotencyKey: idemKey,
    });

    if (deductedItem) {
      const mv = await StockMovement.create({
        userId: req.user.id,
        farmId: farm.farmId,
        itemId: deductedItem.itemId,
        itemName: deductedItem.name,
        category: deductedItem.category,
        movementType: 'usage',
        quantityDelta: -qty,
        quantityAfter: deductedItem.quantity,
        unit: deductedItem.unit,
        date: log.date,
        cycleId: log.cycleId,
        cropName: log.cropName,
        purpose: `Fertilizer Application (${log.applicationMethod})`,
        linkedFertilizerAppId: log.appId,
        notes: log.notes,
        idempotencyKey: idemKey ? `${idemKey}-fertmove` : null,
      });
      linkedStockMovementId = mv.movementId;
      log.linkedStockMovementId = linkedStockMovementId;
      await log.save();
    }

    return res.status(201).json({ success: true, log });
  } catch (err) {
    return res.status(err.statusCode || 400).json({
      success: false,
      code: err.code || 'CONFIRM_ACTIVITY_FAILED',
      message: err.message,
    });
  }
});

router.post('/soil-tests', auth, async (req, res) => {
  try {
    const farm = await requireOwnedFarm(req, res);
    if (!farm) return;
    const body = req.body || {};
    const idemKey =
      typeof body.idempotencyKey === 'string' && body.idempotencyKey.trim()
        ? body.idempotencyKey.trim()
        : null;

    if (idemKey) {
      const existing = await SoilTestRecord.findOne({
        userId: req.user.id,
        farmId: farm.farmId,
        idempotencyKey: idemKey,
      }).lean();
      if (existing) return res.status(200).json({ success: true, test: existing, deduplicated: true });
    }

    const optNum = (v) => {
      if (v === undefined || v === null || v === '') return null;
      const n = Number(v);
      return Number.isFinite(n) ? n : NaN;
    };

    const ph = optNum(body.ph);
    const moisturePercent = optNum(body.moisturePercent);
    const ec = optNum(body.ec);
    const organicCarbon = optNum(body.organicCarbon);
    const nitrogenKgHa = optNum(body.nitrogenKgHa);
    const phosphorusKgHa = optNum(body.phosphorusKgHa);
    const potassiumKgHa = optNum(body.potassiumKgHa);
    const sampleDepthCm = optNum(body.sampleDepthCm);

    const nums = [ph, moisturePercent, ec, organicCarbon, nitrogenKgHa, phosphorusKgHa, potassiumKgHa, sampleDepthCm];
    if (nums.some((n) => Number.isNaN(n) || (n !== null && n < 0))) {
      return res.status(400).json({ success: false, message: 'Soil measurements must be valid non-negative numbers' });
    }
    if (ph !== null && (ph < 0 || ph > 14)) {
      return res.status(400).json({ success: false, message: 'Soil pH must be between 0 and 14' });
    }
    if (moisturePercent !== null && (moisturePercent < 0 || moisturePercent > 100)) {
      return res.status(400).json({ success: false, message: 'Soil moisture must be between 0 and 100%' });
    }

    const microRaw = body.micronutrients || {};
    const micronutrients = {
      zincPpm: optNum(microRaw.zincPpm),
      boronPpm: optNum(microRaw.boronPpm),
      ironPpm: optNum(microRaw.ironPpm),
      sulphurPpm: optNum(microRaw.sulphurPpm),
      manganesePpm: optNum(microRaw.manganesePpm),
      copperPpm: optNum(microRaw.copperPpm),
    };
    if (Object.values(micronutrients).some((n) => Number.isNaN(n) || (n !== null && n < 0))) {
      return res.status(400).json({ success: false, message: 'Micronutrients must be valid non-negative numbers' });
    }

    const test = await SoilTestRecord.create({
      farmId: farm.farmId,
      plotId: body.plotId || null,
      cycleId: body.cycleId || null,
      cropName: typeof body.cropName === 'string' ? body.cropName.trim() : '',
      userId: req.user.id,
      sampleDate: body.sampleDate ? new Date(body.sampleDate) : new Date(),
      sampleLocation: typeof body.sampleLocation === 'string' ? body.sampleLocation.trim() : '',
      sampleDepthCm,
      ph,
      moisturePercent,
      ec,
      ecUnit: body.ecUnit === 'mS/cm' ? 'mS/cm' : 'dS/m',
      organicCarbon,
      nitrogenKgHa,
      phosphorusKgHa,
      potassiumKgHa,
      npkUnit: ['kg/ha', 'ppm', 'mg/kg'].includes(body.npkUnit) ? body.npkUnit : 'kg/ha',
      micronutrients,
      soilTexture: typeof body.soilTexture === 'string' ? body.soilTexture.trim() : '',
      labName: typeof body.labName === 'string' ? body.labName.trim() : '',
      measurementMethod: body.measurementMethod || 'lab_standard',
      source: body.source || 'lab_report',
      notes: typeof body.notes === 'string' ? body.notes.trim() : '',
      idempotencyKey: idemKey,
    });
    return res.status(201).json({ success: true, test });
  } catch (err) {
    return res.status(err.statusCode || 400).json({
      success: false,
      code: err.code || 'CONFIRM_ACTIVITY_FAILED',
      message: err.message,
    });
  }
});

// Phase 7.8 — Water & Irrigation Management
router.get('/irrigation-logs', auth, async (req, res) => {
  try {
    const farm = await requireOwnedFarm(req, res);
    if (!farm) return;
    const logs = await IrrigationLog.find({
      farmId: farm.farmId,
      userId: req.user.id,
    })
      .sort({ date: -1, createdAt: -1 })
      .lean();
    return res.json({ success: true, logs });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

router.post('/irrigation-logs', auth, async (req, res) => {
  try {
    const farm = await requireOwnedFarm(req, res);
    if (!farm) return;
    const body = req.body || {};
    const idemKey =
      typeof body.idempotencyKey === 'string' && body.idempotencyKey.trim()
        ? body.idempotencyKey.trim()
        : null;

    if (idemKey) {
      const existing = await IrrigationLog.findOne({
        userId: req.user.id,
        farmId: farm.farmId,
        idempotencyKey: idemKey,
      }).lean();
      if (existing) return res.status(200).json({ success: true, log: existing, deduplicated: true });
    }

    const logDate = body.date ? new Date(body.date) : new Date();
    if (Number.isNaN(logDate.getTime())) {
      return res.status(400).json({ success: false, message: 'Invalid irrigation date' });
    }
    if (logDate.getTime() > Date.now() + 5 * 60_000) {
      return res.status(400).json({ success: false, message: 'Future irrigation records are not allowed' });
    }

    const optNum = (v) => {
      if (v === undefined || v === null || v === '') return null;
      const n = Number(v);
      return Number.isFinite(n) ? n : NaN;
    };

    const durationMinutes = optNum(body.durationMinutes);
    const flowRateLitersPerMin = optNum(body.flowRateLitersPerMin);
    let waterVolumeLiters = optNum(body.waterVolumeLiters);
    const irrigatedArea = optNum(body.irrigatedArea);
    const costInr = optNum(body.costInr);

    if ([durationMinutes, flowRateLitersPerMin, waterVolumeLiters, irrigatedArea, costInr].some((n) => Number.isNaN(n) || (n !== null && n < 0))) {
      return res.status(400).json({ success: false, message: 'Numeric irrigation fields must be valid non-negative numbers' });
    }

    if ((durationMinutes === null || durationMinutes <= 0) && (waterVolumeLiters === null || waterVolumeLiters <= 0)) {
      return res.status(400).json({ success: false, message: 'Enter either irrigation duration or water quantity' });
    }

    let measurementType = body.measurementType;
    if (waterVolumeLiters === null && flowRateLitersPerMin !== null && flowRateLitersPerMin > 0 && durationMinutes !== null && durationMinutes > 0) {
      waterVolumeLiters = roundArea(flowRateLitersPerMin * durationMinutes, 2);
      measurementType = 'estimated';
    } else if (waterVolumeLiters === null) {
      measurementType = 'unrecorded';
    } else if (measurementType !== 'measured' && measurementType !== 'estimated') {
      measurementType = 'estimated';
    }

    let linkedFinanceEntryId = null;
    if (costInr !== null && costInr > 0 && body.recordFinanceExpense !== false) {
      const finEntry = await FarmFinanceEntry.create({
        farmId: farm.farmId,
        cycleId: body.cycleId || null,
        userId: req.user.id,
        type: 'expense',
        category: 'irrigation',
        amountInr: costInr,
        date: logDate,
        description: `Irrigation (${body.method || 'drip'}${body.cropName ? ` • ${body.cropName}` : ''})`,
      });
      linkedFinanceEntryId = finEntry.entryId;
    }

    const log = await IrrigationLog.create({
      farmId: farm.farmId,
      plotId: body.plotId || null,
      cycleId: body.cycleId || null,
      cropName: typeof body.cropName === 'string' ? body.cropName.trim() : '',
      userId: req.user.id,
      date: logDate,
      method: body.method || 'drip',
      source: typeof body.source === 'string' ? body.source.trim() : '',
      irrigatedArea,
      irrigatedAreaUnit: ['acres', 'cents', 'hectares'].includes(body.irrigatedAreaUnit)
        ? body.irrigatedAreaUnit
        : 'acres',
      durationMinutes,
      flowRateLitersPerMin,
      waterVolumeLiters,
      measurementType,
      costInr,
      linkedFinanceEntryId,
      notes: typeof body.notes === 'string' ? body.notes.trim() : '',
      idempotencyKey: idemKey,
    });
    return res.status(201).json({ success: true, log });
  } catch (err) {
    return res.status(err.statusCode || 400).json({
      success: false,
      code: err.code || 'CONFIRM_ACTIVITY_FAILED',
      message: err.message,
    });
  }
});

router.put('/irrigation-logs/:logId', auth, async (req, res) => {
  try {
    const farm = await requireOwnedFarm(req, res);
    if (!farm) return;
    const log = await IrrigationLog.findOne({
      logId: req.params.logId,
      farmId: farm.farmId,
      userId: req.user.id,
    });
    if (!log) return res.status(404).json({ success: false, message: 'Irrigation log not found' });

    const body = req.body || {};
    if (body.date !== undefined) {
      const d = new Date(body.date);
      if (Number.isNaN(d.getTime()) || d.getTime() > Date.now() + 5 * 60_000) {
        return res.status(400).json({ success: false, message: 'Invalid or future irrigation date' });
      }
      log.date = d;
    }
    if (body.method !== undefined) log.method = body.method;
    if (body.source !== undefined) log.source = String(body.source).trim();
    if (body.durationMinutes !== undefined) {
      log.durationMinutes = body.durationMinutes === '' || body.durationMinutes === null ? null : Number(body.durationMinutes);
    }
    if (body.waterVolumeLiters !== undefined) {
      log.waterVolumeLiters = body.waterVolumeLiters === '' || body.waterVolumeLiters === null ? null : Number(body.waterVolumeLiters);
    }
    if (body.measurementType !== undefined) log.measurementType = body.measurementType;
    if (body.notes !== undefined) log.notes = String(body.notes).trim();

    await log.save();
    return res.json({ success: true, log });
  } catch (err) {
    return res.status(err.statusCode || 400).json({
      success: false,
      code: err.code || 'CONFIRM_ACTIVITY_FAILED',
      message: err.message,
    });
  }
});

// Phase 7.9 — Farm Finances & Labour Records
router.get('/finances', auth, async (req, res) => {
  try {
    const farm = await requireOwnedFarm(req, res);
    if (!farm) return;
    const entFilter = String(req.query.enterpriseType || 'all').trim();
    const query = {
      farmId: farm.farmId,
      userId: req.user.id,
      recordStatus: { $ne: 'voided' },
    };
    if (entFilter === 'crop') {
      query.enterpriseType = { $ne: 'dairy' };
    } else if (entFilter === 'dairy') {
      query.enterpriseType = 'dairy';
    }
    const entries = await FarmFinanceEntry.find(query)
      .sort({ date: -1 })
      .lean();

    let totalRevenue = 0;
    let totalExpenses = 0;
    let labourCost = 0;
    for (const e of entries) {
      if (e.type === 'income') totalRevenue += e.amountInr;
      else {
        totalExpenses += e.amountInr;
        if (e.type === 'labour' || e.category === 'labour') labourCost += e.amountInr;
      }
    }

    const customCatSet = new Set();
    const userCustomRows = await FarmFinanceEntry.find({
      userId: req.user.id,
      category: 'other',
      customCategory: { $ne: '' },
    })
      .select('customCategory')
      .lean();
    for (const r of userCustomRows) {
      if (r.customCategory && r.customCategory.trim()) customCatSet.add(r.customCategory.trim());
    }

    return res.json({
      success: true,
      entries,
      customCategories: Array.from(customCatSet),
      summary: {
        totalRevenue: roundArea(totalRevenue, 2),
        totalExpenses: roundArea(totalExpenses, 2),
        labourCost: roundArea(labourCost, 2),
        netProfit: roundArea(totalRevenue - totalExpenses, 2),
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

router.post('/finances', auth, async (req, res) => {
  try {
    const farm = await requireOwnedFarm(req, res);
    if (!farm) return;
    const body = req.body || {};
    const idemKey =
      typeof body.idempotencyKey === 'string' && body.idempotencyKey.trim()
        ? body.idempotencyKey.trim()
        : null;
    if (idemKey) {
      const existing = await FarmFinanceEntry.findOne({
        userId: req.user.id,
        farmId: farm.farmId,
        idempotencyKey: idemKey,
      }).lean();
      if (existing) return res.status(200).json({ success: true, entry: existing, deduplicated: true });
    }

    const amount = Number(body.amountInr);
    if (!Number.isFinite(amount) || amount <= 0) {
      return res.status(400).json({ success: false, message: 'Valid positive amount is required' });
    }

    const type = body.type || 'expense';
    const category = body.category || (type === 'income' ? 'harvest_sale' : type === 'labour' ? 'labour' : 'other');
    const customCategory = typeof body.customCategory === 'string' ? body.customCategory.trim() : '';
    if (type === 'expense' && category === 'other' && !customCategory) {
      return res.status(400).json({ success: false, message: 'Please specify the custom expense type' });
    }

    const entry = await FarmFinanceEntry.create({
      farmId: farm.farmId,
      plotId: body.plotId || null,
      cycleId: body.cycleId || null,
      userId: req.user.id,
      type,
      category,
      customCategory: category === 'other' ? customCategory : '',
      workerId: body.workerId || null,
      workerName: typeof body.workerName === 'string' ? body.workerName.trim() : '',
      wageRecordId: body.wageRecordId || null,
      amountInr: amount,
      date: body.date ? new Date(body.date) : new Date(),
      workerCount:
        body.workerCount !== undefined && body.workerCount !== ''
          ? Number(body.workerCount)
          : null,
      hoursWorked:
        body.hoursWorked !== undefined && body.hoursWorked !== ''
          ? Number(body.hoursWorked)
          : null,
      description: typeof body.description === 'string' ? body.description.trim() : '',
      idempotencyKey: idemKey,
    });
    return res.status(201).json({ success: true, entry });
  } catch (err) {
    return res.status(err.statusCode || 400).json({
      success: false,
      code: err.code || 'CONFIRM_ACTIVITY_FAILED',
      message: err.message,
    });
  }
});

router.put('/finances/:entryId', auth, async (req, res) => {
  try {
    const farm = await requireOwnedFarm(req, res);
    if (!farm) return;
    const entry = await FarmFinanceEntry.findOne({
      entryId: req.params.entryId,
      farmId: farm.farmId,
      userId: req.user.id,
    });
    if (!entry) return res.status(404).json({ success: false, message: 'Finance entry not found' });

    if (entry.isLockedFromInventory || entry.sourceModule === 'livestock_feed_inventory') {
      return res.status(409).json({
        success: false,
        code: 'LINKED_INVENTORY_EXPENSE',
        message: 'This expense is linked to a Feed Inventory purchase and cannot be edited directly. View or reconcile it from Feed Inventory.',
        sourceMovementId: entry.sourceMovementId || null,
      });
    }

    const body = req.body || {};
    if (body.amountInr !== undefined) {
      const amt = Number(body.amountInr);
      if (!Number.isFinite(amt) || amt <= 0) {
        return res.status(400).json({ success: false, message: 'Valid positive amount is required' });
      }
      entry.amountInr = amt;
    }
    if (body.type !== undefined) entry.type = body.type;
    if (body.category !== undefined) entry.category = body.category;
    if (body.customCategory !== undefined) {
      entry.customCategory = String(body.customCategory).trim();
    }
    if (entry.type === 'expense' && entry.category === 'other' && !entry.customCategory) {
      return res.status(400).json({ success: false, message: 'Please specify the custom expense type' });
    }
    if (entry.category !== 'other') entry.customCategory = '';
    if (body.date !== undefined) entry.date = new Date(body.date);
    if (body.cycleId !== undefined) entry.cycleId = body.cycleId || null;
    if (body.description !== undefined) entry.description = String(body.description).trim();

    await entry.save();
    return res.json({ success: true, entry });
  } catch (err) {
    return res.status(err.statusCode || 400).json({
      success: false,
      code: err.code || 'CONFIRM_ACTIVITY_FAILED',
      message: err.message,
    });
  }
});

// Phase 7.9.1 — Registered Workers, Attendance & Wage Settlement
function normalizeIndianPhone(raw) {
  if (raw === undefined || raw === null) return '';
  const trimmed = String(raw).trim();
  if (!trimmed) return '';
  const digits = trimmed.replace(/[\s\-()]/g, '').replace(/^\+91/, '').replace(/^91(?=\d{10}$)/, '');
  if (!/^[6-9]\d{9}$/.test(digits)) return null;
  return `+91 ${digits}`;
}

router.get('/workers', auth, async (req, res) => {
  try {
    const farm = await requireOwnedFarm(req, res);
    if (!farm) return;
    const includeArchived = req.query.includeArchived === '1';
    const filter = { farmId: farm.farmId, userId: req.user.id };
    if (!includeArchived) filter.status = 'active';
    const workers = await FarmWorker.find(filter).sort({ name: 1 }).lean();
    const wages = await WorkerWageRecord.find({
      farmId: farm.farmId,
      userId: req.user.id,
      workerId: { $ne: null },
    }).lean();

    const wageMap = new Map();
    for (const w of wages) {
      const cur = wageMap.get(w.workerId) || { totalAgreed: 0, totalPaid: 0, totalPending: 0 };
      cur.totalAgreed += w.agreedWage || 0;
      cur.totalPaid += w.amountPaid || 0;
      cur.totalPending += w.pendingAmount || 0;
      wageMap.set(w.workerId, cur);
    }

    const enriched = workers.map((w) => {
      const stats = wageMap.get(w.workerId) || { totalAgreed: 0, totalPaid: 0, totalPending: 0 };
      const paymentStatus =
        stats.totalAgreed === 0
          ? 'none'
          : stats.totalPending <= 0
            ? 'paid'
            : stats.totalPaid > 0
              ? 'partial'
              : 'pending';
      return { ...w, wageSummary: stats, paymentStatus };
    });

    return res.json({ success: true, workers: enriched });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

router.post('/workers', auth, async (req, res) => {
  try {
    const farm = await requireOwnedFarm(req, res);
    if (!farm) return;
    const body = req.body || {};
    const idemKey =
      typeof body.idempotencyKey === 'string' && body.idempotencyKey.trim()
        ? body.idempotencyKey.trim()
        : null;
    if (idemKey) {
      const existing = await FarmWorker.findOne({
        userId: req.user.id,
        farmId: farm.farmId,
        idempotencyKey: idemKey,
      }).lean();
      if (existing) return res.status(200).json({ success: true, worker: existing, deduplicated: true });
    }

    const name = typeof body.name === 'string' ? body.name.trim() : '';
    if (!name) return res.status(400).json({ success: false, message: 'Worker name is required' });

    const phone = normalizeIndianPhone(body.phone);
    if (phone === null) {
      return res.status(400).json({ success: false, message: 'Enter a valid 10-digit Indian mobile number' });
    }

    let defaultWage = null;
    if (body.defaultWage !== undefined && body.defaultWage !== null && body.defaultWage !== '') {
      defaultWage = Number(body.defaultWage);
      if (!Number.isFinite(defaultWage) || defaultWage < 0) {
        return res.status(400).json({ success: false, message: 'Default wage must be a valid non-negative number' });
      }
    }

    const worker = await FarmWorker.create({
      ...(typeof body.workerId === 'string' && body.workerId.trim() ? { workerId: body.workerId.trim() } : {}),
      userId: req.user.id,
      farmId: farm.farmId,
      name,
      phone,
      employmentType: body.employmentType || 'daily_wage',
      defaultWage,
      wageUnit: body.wageUnit || 'per_day',
      workType: typeof body.workType === 'string' && body.workType.trim() ? body.workType.trim() : 'General Farm Work',
      customWorkType: typeof body.customWorkType === 'string' ? body.customWorkType.trim() : '',
      notes: typeof body.notes === 'string' ? body.notes.trim() : '',
      idempotencyKey: idemKey,
    });
    return res.status(201).json({ success: true, worker });
  } catch (err) {
    return res.status(err.statusCode || 400).json({
      success: false,
      code: err.code || 'CONFIRM_ACTIVITY_FAILED',
      message: err.message,
    });
  }
});

router.get('/workers/:workerId', auth, async (req, res) => {
  try {
    const farm = await requireOwnedFarm(req, res);
    if (!farm) return;
    const worker = await FarmWorker.findOne({
      workerId: req.params.workerId,
      farmId: farm.farmId,
      userId: req.user.id,
    }).lean();
    if (!worker) return res.status(404).json({ success: false, message: 'Worker not found' });

    const [attendance, wages] = await Promise.all([
      WorkerAttendance.find({
        workerId: worker.workerId,
        farmId: farm.farmId,
        userId: req.user.id,
      })
        .sort({ date: -1 })
        .lean(),
      WorkerWageRecord.find({
        workerId: worker.workerId,
        farmId: farm.farmId,
        userId: req.user.id,
      })
        .sort({ workDate: -1 })
        .lean(),
    ]);

    let totalWages = 0;
    let totalPaid = 0;
    let totalPending = 0;
    for (const w of wages) {
      totalWages += w.agreedWage || 0;
      totalPaid += w.amountPaid || 0;
      totalPending += w.pendingAmount || 0;
    }

    return res.json({
      success: true,
      worker,
      attendance,
      wages,
      totals: {
        totalWages: roundArea(totalWages, 2),
        totalPaid: roundArea(totalPaid, 2),
        totalPending: roundArea(totalPending, 2),
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

router.put('/workers/:workerId', auth, async (req, res) => {
  try {
    const farm = await requireOwnedFarm(req, res);
    if (!farm) return;
    const worker = await FarmWorker.findOne({
      workerId: req.params.workerId,
      farmId: farm.farmId,
      userId: req.user.id,
    });
    if (!worker) return res.status(404).json({ success: false, message: 'Worker not found' });

    const body = req.body || {};
    if (body.name !== undefined) {
      const n = String(body.name).trim();
      if (!n) return res.status(400).json({ success: false, message: 'Worker name is required' });
      worker.name = n;
    }
    if (body.phone !== undefined) {
      const phone = normalizeIndianPhone(body.phone);
      if (phone === null) {
        return res.status(400).json({ success: false, message: 'Enter a valid 10-digit Indian mobile number' });
      }
      worker.phone = phone;
    }
    if (body.employmentType !== undefined) worker.employmentType = body.employmentType;
    if (body.defaultWage !== undefined) {
      worker.defaultWage =
        body.defaultWage === '' || body.defaultWage === null ? null : Number(body.defaultWage);
    }
    if (body.wageUnit !== undefined) worker.wageUnit = body.wageUnit;
    if (body.workType !== undefined) worker.workType = String(body.workType).trim();
    if (body.customWorkType !== undefined) worker.customWorkType = String(body.customWorkType).trim();
    if (body.notes !== undefined) worker.notes = String(body.notes).trim();

    await worker.save();
    return res.json({ success: true, worker });
  } catch (err) {
    return res.status(err.statusCode || 400).json({
      success: false,
      code: err.code || 'CONFIRM_ACTIVITY_FAILED',
      message: err.message,
    });
  }
});

router.post('/workers/:workerId/archive', auth, async (req, res) => {
  try {
    const farm = await requireOwnedFarm(req, res);
    if (!farm) return;
    const worker = await FarmWorker.findOneAndUpdate(
      { workerId: req.params.workerId, farmId: farm.farmId, userId: req.user.id },
      { $set: { status: 'archived' } },
      { new: true }
    ).lean();
    if (!worker) return res.status(404).json({ success: false, message: 'Worker not found' });
    return res.json({ success: true, worker });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

router.post('/workers/:workerId/restore', auth, async (req, res) => {
  try {
    const farm = await requireOwnedFarm(req, res);
    if (!farm) return;
    const worker = await FarmWorker.findOneAndUpdate(
      { workerId: req.params.workerId, farmId: farm.farmId, userId: req.user.id },
      { $set: { status: 'active' } },
      { new: true }
    ).lean();
    if (!worker) return res.status(404).json({ success: false, message: 'Worker not found' });
    return res.json({ success: true, worker });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

router.get('/attendance', auth, async (req, res) => {
  try {
    const farm = await requireOwnedFarm(req, res);
    if (!farm) return;
    const filter = { farmId: farm.farmId, userId: req.user.id };
    if (typeof req.query.date === 'string' && req.query.date.trim()) {
      filter.date = req.query.date.trim();
    }
    if (typeof req.query.workerId === 'string' && req.query.workerId.trim()) {
      filter.workerId = req.query.workerId.trim();
    }
    const records = await WorkerAttendance.find(filter).sort({ date: -1, createdAt: -1 }).lean();
    return res.json({ success: true, records });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

router.post('/attendance', auth, async (req, res) => {
  try {
    const farm = await requireOwnedFarm(req, res);
    if (!farm) return;
    const body = req.body || {};
    const workerId = typeof body.workerId === 'string' ? body.workerId.trim() : '';
    const date = typeof body.date === 'string' ? body.date.trim() : new Date().toISOString().slice(0, 10);
    if (!workerId || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({ success: false, message: 'Worker ID and valid YYYY-MM-DD date are required' });
    }
    const worker = await FarmWorker.findOne({ workerId, farmId: farm.farmId, userId: req.user.id }).lean();
    if (!worker) return res.status(404).json({ success: false, message: 'Worker not found on this farm' });

    const existing = await WorkerAttendance.findOne({
      userId: req.user.id,
      farmId: farm.farmId,
      workerId,
      date,
    }).lean();
    if (existing) {
      if (body.idempotencyKey && existing.idempotencyKey === body.idempotencyKey) {
        return res.status(200).json({ success: true, record: existing, deduplicated: true });
      }
      return res.status(409).json({
        success: false,
        message: 'Attendance is already recorded for this worker on this date',
      });
    }

    const record = await WorkerAttendance.create({
      userId: req.user.id,
      farmId: farm.farmId,
      workerId,
      workerName: worker.name,
      date,
      status: body.status || 'present',
      activity: typeof body.activity === 'string' ? body.activity.trim() : worker.workType || '',
      cycleId: body.cycleId || null,
      notes: typeof body.notes === 'string' ? body.notes.trim() : '',
      idempotencyKey: body.idempotencyKey || null,
    });
    return res.status(201).json({ success: true, record });
  } catch (err) {
    return res.status(err.statusCode || 400).json({
      success: false,
      code: err.code || 'CONFIRM_ACTIVITY_FAILED',
      message: err.message,
    });
  }
});

router.get('/wages', auth, async (req, res) => {
  try {
    const farm = await requireOwnedFarm(req, res);
    if (!farm) return;
    const wages = await WorkerWageRecord.find({
      farmId: farm.farmId,
      userId: req.user.id,
    })
      .sort({ workDate: -1, createdAt: -1 })
      .lean();
    return res.json({ success: true, wages });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

router.post('/wages', auth, async (req, res) => {
  try {
    const farm = await requireOwnedFarm(req, res);
    if (!farm) return;
    const body = req.body || {};
    const idemKey =
      typeof body.idempotencyKey === 'string' && body.idempotencyKey.trim()
        ? body.idempotencyKey.trim()
        : null;
    if (idemKey) {
      const existing = await WorkerWageRecord.findOne({
        userId: req.user.id,
        farmId: farm.farmId,
        idempotencyKey: idemKey,
      }).lean();
      if (existing) return res.status(200).json({ success: true, wage: existing, deduplicated: true });
    }

    const agreedWage = Number(body.agreedWage);
    const amountPaid = body.amountPaid !== undefined && body.amountPaid !== '' ? Number(body.amountPaid) : 0;
    if (!Number.isFinite(agreedWage) || agreedWage <= 0) {
      return res.status(400).json({ success: false, message: 'Agreed wage must be a positive number' });
    }
    if (!Number.isFinite(amountPaid) || amountPaid < 0 || amountPaid > agreedWage) {
      return res.status(400).json({ success: false, message: 'Amount paid must be between 0 and agreed wage' });
    }

    let workerName = typeof body.workerName === 'string' ? body.workerName.trim() : '';
    let workerId = typeof body.workerId === 'string' && body.workerId.trim() ? body.workerId.trim() : null;
    if (workerId) {
      const worker = await FarmWorker.findOne({ workerId, farmId: farm.farmId, userId: req.user.id }).lean();
      if (!worker) return res.status(404).json({ success: false, message: 'Selected worker not found' });
      workerName = worker.name;
    }
    if (!workerName) workerName = 'General Farm Labour';

    const pendingAmount = roundArea(Math.max(0, agreedWage - amountPaid), 2);
    const paymentStatus = pendingAmount <= 0 ? 'paid' : amountPaid > 0 ? 'partial' : 'pending';
    const workDate = body.workDate ? new Date(body.workDate) : new Date();
    const paymentDate = body.paymentDate ? new Date(body.paymentDate) : workDate;
    const activity = typeof body.activity === 'string' ? body.activity.trim() : '';

    const wage = new WorkerWageRecord({
      userId: req.user.id,
      farmId: farm.farmId,
      workerId,
      workerName,
      cycleId: body.cycleId || null,
      cropName: typeof body.cropName === 'string' ? body.cropName.trim() : '',
      workDate,
      activity,
      agreedWage,
      amountPaid,
      pendingAmount,
      paymentStatus,
      payments: [],
      notes: typeof body.notes === 'string' ? body.notes.trim() : '',
      idempotencyKey: idemKey,
    });

    if (amountPaid > 0) {
      const finEntry = await FarmFinanceEntry.create({
        farmId: farm.farmId,
        cycleId: wage.cycleId,
        userId: req.user.id,
        type: 'labour',
        category: 'labour',
        workerId: wage.workerId,
        workerName: wage.workerName,
        wageRecordId: wage.wageId,
        amountInr: amountPaid,
        date: paymentDate,
        description: `${wage.workerName}${activity ? ` • ${activity}` : ''}`,
        idempotencyKey: idemKey ? `${idemKey}-initpay` : null,
      });
      wage.payments.push({
        amount: amountPaid,
        paymentDate,
        notes: typeof body.paymentNotes === 'string' ? body.paymentNotes.trim() : '',
        linkedFinanceEntryId: finEntry.entryId,
        idempotencyKey: idemKey ? `${idemKey}-initpay` : null,
      });
    }

    await wage.save();
    return res.status(201).json({ success: true, wage });
  } catch (err) {
    return res.status(err.statusCode || 400).json({
      success: false,
      code: err.code || 'CONFIRM_ACTIVITY_FAILED',
      message: err.message,
    });
  }
});

router.post('/wages/:wageId/pay', auth, async (req, res) => {
  try {
    const farm = await requireOwnedFarm(req, res);
    if (!farm) return;
    const wage = await WorkerWageRecord.findOne({
      wageId: req.params.wageId,
      farmId: farm.farmId,
      userId: req.user.id,
    });
    if (!wage) return res.status(404).json({ success: false, message: 'Wage record not found' });

    const body = req.body || {};
    const idemKey =
      typeof body.idempotencyKey === 'string' && body.idempotencyKey.trim()
        ? body.idempotencyKey.trim()
        : null;

    if (idemKey && wage.payments.some((p) => p.idempotencyKey === idemKey)) {
      return res.status(200).json({ success: true, wage, deduplicated: true });
    }

    const amount = Number(body.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      return res.status(400).json({ success: false, message: 'Payment amount must be positive' });
    }
    if (amount > wage.pendingAmount + 0.01) {
      return res.status(400).json({
        success: false,
        message: `Payment cannot exceed pending amount (₹${wage.pendingAmount})`,
      });
    }

    const paymentDate = body.paymentDate ? new Date(body.paymentDate) : new Date();
    const finEntry = await FarmFinanceEntry.create({
      farmId: farm.farmId,
      cycleId: wage.cycleId,
      userId: req.user.id,
      type: 'labour',
      category: 'labour',
      workerId: wage.workerId,
      workerName: wage.workerName,
      wageRecordId: wage.wageId,
      amountInr: amount,
      date: paymentDate,
      description: `${wage.workerName}${wage.activity ? ` • ${wage.activity}` : ''} (Wage payment)`,
      idempotencyKey: idemKey ? `${idemKey}-pay` : null,
    });

    wage.payments.push({
      amount,
      paymentDate,
      notes: typeof body.notes === 'string' ? body.notes.trim() : '',
      linkedFinanceEntryId: finEntry.entryId,
      idempotencyKey: idemKey,
    });
    wage.amountPaid = roundArea(wage.amountPaid + amount, 2);
    wage.pendingAmount = roundArea(Math.max(0, wage.agreedWage - wage.amountPaid), 2);
    wage.paymentStatus = wage.pendingAmount <= 0 ? 'paid' : 'partial';

    await wage.save();
    return res.json({ success: true, wage, financeEntry: finEntry });
  } catch (err) {
    return res.status(err.statusCode || 400).json({
      success: false,
      code: err.code || 'CONFIRM_ACTIVITY_FAILED',
      message: err.message,
    });
  }
});

router.delete('/finances/:entryId', auth, async (req, res) => {
  try {
    const farm = await requireOwnedFarm(req, res);
    if (!farm) return;
    const existing = await FarmFinanceEntry.findOne({
      entryId: req.params.entryId,
      farmId: farm.farmId,
      userId: req.user.id,
    });
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Finance entry not found' });
    }
    if (existing.isLockedFromInventory || existing.sourceModule === 'livestock_feed_inventory') {
      return res.status(409).json({
        success: false,
        code: 'LINKED_INVENTORY_EXPENSE',
        message: 'This expense is linked to a Feed Inventory purchase and cannot be deleted directly.',
        sourceMovementId: existing.sourceMovementId || null,
      });
    }
    await FarmFinanceEntry.deleteOne({ _id: existing._id });
    return res.json({ success: true });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

// Phase 7.10 — Farm Inventory, Stock Movements, Diary & Harvest Stock
router.get('/inventory', auth, async (req, res) => {
  try {
    const farm = await requireOwnedFarm(req, res);
    if (!farm) return;
    const includeArchived = req.query.includeArchived === '1';
    const expiryDaysRaw = Number(req.query.expiryReminderDays);
    const expiryReminderDays =
      Number.isFinite(expiryDaysRaw) && expiryDaysRaw > 0 ? expiryDaysRaw : 30;

    const filter = { farmId: farm.farmId, userId: req.user.id };
    if (!includeArchived) filter.status = { $ne: 'archived' };

    const items = await FarmInventoryItem.find(filter)
      .sort({ updatedAt: -1 })
      .lean();

    const now = Date.now();
    const soonThreshold = now + expiryReminderDays * 86_400_000;

    let lowStockCount = 0;
    let outOfStockCount = 0;
    let expiringSoonCount = 0;
    let expiredCount = 0;
    let recordedStockValueInr = 0;
    let valuedItemCount = 0;
    let unvaluedItemCount = 0;
    const alerts = [];

    for (const item of items) {
      if (item.status === 'archived') continue;
      const isOut = item.quantity <= 0;
      const isLow =
        !isOut &&
        typeof item.minStockThreshold === 'number' &&
        item.minStockThreshold >= 0 &&
        item.quantity <= item.minStockThreshold;

      if (isOut) {
        outOfStockCount += 1;
        alerts.push({
          type: 'out_of_stock',
          itemId: item.itemId,
          itemName: item.name,
          category: item.category,
          quantity: item.quantity,
          unit: item.unit,
          message: `${item.name} is out of stock`,
        });
      } else if (isLow) {
        lowStockCount += 1;
        alerts.push({
          type: 'low_stock',
          itemId: item.itemId,
          itemName: item.name,
          category: item.category,
          quantity: item.quantity,
          unit: item.unit,
          minStockThreshold: item.minStockThreshold,
          message: `${item.name} is low (${item.quantity} / min ${item.minStockThreshold} ${item.unit})`,
        });
      }

      if (item.expiryDate) {
        const expMs = new Date(item.expiryDate).getTime();
        if (!Number.isNaN(expMs)) {
          if (expMs < now) {
            expiredCount += 1;
            alerts.push({
              type: 'expired',
              itemId: item.itemId,
              itemName: item.name,
              category: item.category,
              expiryDate: item.expiryDate,
              message: `${item.name} has expired`,
            });
          } else if (expMs <= soonThreshold) {
            expiringSoonCount += 1;
            alerts.push({
              type: 'expiring_soon',
              itemId: item.itemId,
              itemName: item.name,
              category: item.category,
              expiryDate: item.expiryDate,
              message: `${item.name} expires soon`,
            });
          }
        }
      }

      if (typeof item.unitPriceInr === 'number' && Number.isFinite(item.unitPriceInr) && item.unitPriceInr > 0) {
        recordedStockValueInr += item.quantity * item.unitPriceInr;
        valuedItemCount += 1;
      } else {
        unvaluedItemCount += 1;
      }
    }

    return res.json({
      success: true,
      items,
      summary: {
        totalItems: items.filter((i) => i.status !== 'archived').length,
        lowStockCount,
        outOfStockCount,
        expiringSoonCount,
        expiredCount,
        recordedStockValueInr: valuedItemCount > 0 ? roundArea(recordedStockValueInr, 2) : null,
        valuedItemCount,
        unvaluedItemCount,
        expiryReminderDays,
      },
      alerts,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

router.post('/inventory', auth, async (req, res) => {
  try {
    const farm = await requireOwnedFarm(req, res);
    if (!farm) return;
    const body = req.body || {};
    const idemKey =
      typeof body.idempotencyKey === 'string' && body.idempotencyKey.trim()
        ? body.idempotencyKey.trim()
        : null;

    if (idemKey) {
      const existing = await FarmInventoryItem.findOne({
        userId: req.user.id,
        farmId: farm.farmId,
        idempotencyKey: idemKey,
      }).lean();
      if (existing) return res.status(200).json({ success: true, item: existing, deduplicated: true });
    }

    const name = typeof body.name === 'string' ? body.name.trim().slice(0, 100) : '';
    const qty = Number(body.quantity ?? 0);
    if (!name || !Number.isFinite(qty) || qty < 0) {
      return res.status(400).json({ success: false, message: 'Valid item name and non-negative quantity required' });
    }

    const allowedCats = ['seed', 'fertilizer', 'pesticide', 'organic', 'equipment', 'harvest_stock', 'other'];
    const category = allowedCats.includes(body.category) ? body.category : 'other';
    const customCategory = typeof body.customCategory === 'string' ? body.customCategory.trim() : '';
    if (category === 'other' && !customCategory) {
      return res.status(400).json({ success: false, message: 'Please specify the custom category name' });
    }

    const rawUnit = typeof body.unit === 'string' && body.unit.trim() ? body.unit.trim() : 'kg';
    const customUnit = typeof body.customUnit === 'string' ? body.customUnit.trim() : '';
    if (rawUnit === 'custom' && !customUnit) {
      return res.status(400).json({ success: false, message: 'Please specify the custom unit' });
    }
    const finalUnit = rawUnit === 'custom' ? customUnit : rawUnit;

    const optNum = (v) => {
      if (v === undefined || v === null || v === '') return null;
      const n = Number(v);
      return Number.isFinite(n) && n >= 0 ? n : NaN;
    };

    const minStockThreshold = optNum(body.minStockThreshold);
    const purchasePriceInr = optNum(body.purchasePriceInr);
    const unitPriceRaw = optNum(body.unitPriceInr);
    if ([minStockThreshold, purchasePriceInr, unitPriceRaw].some((n) => Number.isNaN(n))) {
      return res.status(400).json({ success: false, message: 'Threshold and price values must be non-negative numbers' });
    }

    const computedUnitPrice =
      unitPriceRaw !== null
        ? unitPriceRaw
        : purchasePriceInr !== null && qty > 0
          ? roundArea(purchasePriceInr / qty, 2)
          : null;

    const expiryDate = body.expiryDate ? new Date(body.expiryDate) : null;
    if (expiryDate && Number.isNaN(expiryDate.getTime())) {
      return res.status(400).json({ success: false, message: 'Invalid expiry date' });
    }
    const purchaseDate = body.purchaseDate ? new Date(body.purchaseDate) : new Date();
    const batchNumber = typeof body.batchNumber === 'string' ? body.batchNumber.trim() : '';
    const supplierName = typeof body.supplierName === 'string' ? body.supplierName.trim() : '';

    const batches =
      qty > 0 && (batchNumber || expiryDate)
        ? [
            {
              batchNumber,
              quantity: qty,
              unitPriceInr: computedUnitPrice,
              expiryDate,
              purchaseDate,
              supplierName,
            },
          ]
        : [];

    const item = await FarmInventoryItem.create({
      farmId: farm.farmId,
      userId: req.user.id,
      category,
      customCategory: category === 'other' ? customCategory : '',
      name,
      brand: typeof body.brand === 'string' ? body.brand.trim() : '',
      variety: typeof body.variety === 'string' ? body.variety.trim() : '',
      quantity: qty,
      unit: finalUnit,
      customUnit: rawUnit === 'custom' ? customUnit : '',
      minStockThreshold,
      unitPriceInr: computedUnitPrice,
      supplierName,
      supplierPhone: typeof body.supplierPhone === 'string' ? body.supplierPhone.trim() : '',
      batchNumber,
      expiryDate,
      storageLocation: typeof body.storageLocation === 'string' ? body.storageLocation.trim() : '',
      equipmentCondition:
        category === 'equipment' && ['good', 'needs_repair', 'retired'].includes(body.equipmentCondition)
          ? body.equipmentCondition
          : '',
      cycleId: body.cycleId || null,
      harvestDate: body.harvestDate ? new Date(body.harvestDate) : null,
      status: 'active',
      batches,
      notes: typeof body.notes === 'string' ? body.notes.trim() : '',
      idempotencyKey: idemKey,
    });

    let linkedFinanceEntryId = null;
    if (
      body.isNewPurchase === true &&
      body.addToFarmExpenses === true &&
      purchasePriceInr !== null &&
      purchasePriceInr > 0
    ) {
      const finCat = mapInventoryCatToFinanceCat(category);
      const finEntry = await FarmFinanceEntry.create({
        farmId: farm.farmId,
        cycleId: body.cycleId || null,
        userId: req.user.id,
        type: 'expense',
        category: finCat,
        customCategory: finCat === 'other' ? customCategory || name : '',
        amountInr: purchasePriceInr,
        date: purchaseDate,
        description: `Purchased ${name} (${qty} ${finalUnit})${supplierName ? ` • ${supplierName}` : ''}`,
        idempotencyKey: idemKey ? `${idemKey}-fin` : null,
      });
      linkedFinanceEntryId = finEntry.entryId;
    }

    if (qty > 0) {
      await StockMovement.create({
        userId: req.user.id,
        farmId: farm.farmId,
        itemId: item.itemId,
        itemName: item.name,
        category: item.category,
        movementType: body.isNewPurchase === true ? 'stock_in' : 'opening_stock',
        quantityDelta: qty,
        quantityAfter: qty,
        unit: finalUnit,
        date: purchaseDate,
        cycleId: item.cycleId,
        purpose: body.isNewPurchase === true ? 'Initial purchase' : 'Opening stock',
        unitPriceInr: computedUnitPrice,
        totalAmountInr: purchasePriceInr,
        paymentStatus: body.isNewPurchase === true && linkedFinanceEntryId ? 'received' : 'na',
        buyerOrSupplierName: supplierName,
        buyerOrSupplierPhone: item.supplierPhone,
        batchNumber,
        expiryDate,
        linkedFinanceEntryId,
        notes: item.notes,
        idempotencyKey: idemKey ? `${idemKey}-initmove` : null,
      });
    }

    return res.status(201).json({ success: true, item });
  } catch (err) {
    return res.status(err.statusCode || 400).json({
      success: false,
      code: err.code || 'CONFIRM_ACTIVITY_FAILED',
      message: err.message,
    });
  }
});

router.get('/inventory-movements', auth, async (req, res) => {
  try {
    const farm = await requireOwnedFarm(req, res);
    if (!farm) return;
    const filter = { farmId: farm.farmId, userId: req.user.id };
    if (typeof req.query.itemId === 'string' && req.query.itemId.trim()) {
      filter.itemId = req.query.itemId.trim();
    }
    if (typeof req.query.category === 'string' && req.query.category.trim() && req.query.category !== 'all') {
      filter.category = req.query.category.trim();
    }
    if (typeof req.query.movementType === 'string' && req.query.movementType.trim() && req.query.movementType !== 'all') {
      filter.movementType = req.query.movementType.trim();
    }
    const movements = await StockMovement.find(filter)
      .sort({ date: -1, createdAt: -1 })
      .limit(200)
      .lean();
    return res.json({ success: true, movements });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

router.get('/inventory/:itemId', auth, async (req, res) => {
  try {
    const farm = await requireOwnedFarm(req, res);
    if (!farm) return;
    const item = await FarmInventoryItem.findOne({
      itemId: req.params.itemId,
      farmId: farm.farmId,
      userId: req.user.id,
    }).lean();
    if (!item) return res.status(404).json({ success: false, message: 'Inventory item not found' });
    const movements = await StockMovement.find({
      itemId: item.itemId,
      farmId: farm.farmId,
      userId: req.user.id,
    })
      .sort({ date: -1, createdAt: -1 })
      .lean();
    return res.json({ success: true, item, movements });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

router.put('/inventory/:itemId', auth, async (req, res) => {
  try {
    const farm = await requireOwnedFarm(req, res);
    if (!farm) return;
    const item = await FarmInventoryItem.findOne({
      itemId: req.params.itemId,
      farmId: farm.farmId,
      userId: req.user.id,
    });
    if (!item) return res.status(404).json({ success: false, message: 'Inventory item not found' });

    const body = req.body || {};
    if (body.expectedUpdatedAt) {
      const expMs = new Date(body.expectedUpdatedAt).getTime();
      const curMs = new Date(item.updatedAt).getTime();
      if (!Number.isNaN(expMs) && Math.abs(expMs - curMs) > 1000) {
        return res.status(409).json({
          success: false,
          code: 'edit_conflict',
          message: 'This item was updated elsewhere. Refresh and try again.',
        });
      }
    }

    if (body.name !== undefined) {
      const n = String(body.name).trim();
      if (!n) return res.status(400).json({ success: false, message: 'Item name is required' });
      item.name = n.slice(0, 100);
    }
    if (body.brand !== undefined) item.brand = String(body.brand).trim();
    if (body.variety !== undefined) item.variety = String(body.variety).trim();
    if (body.minStockThreshold !== undefined) {
      item.minStockThreshold =
        body.minStockThreshold === '' || body.minStockThreshold === null
          ? null
          : Number(body.minStockThreshold);
    }
    if (body.supplierName !== undefined) item.supplierName = String(body.supplierName).trim();
    if (body.supplierPhone !== undefined) item.supplierPhone = String(body.supplierPhone).trim();
    if (body.storageLocation !== undefined) item.storageLocation = String(body.storageLocation).trim();
    if (body.batchNumber !== undefined) item.batchNumber = String(body.batchNumber).trim();
    if (body.expiryDate !== undefined) {
      item.expiryDate = body.expiryDate ? new Date(body.expiryDate) : null;
    }
    if (body.equipmentCondition !== undefined) {
      item.equipmentCondition = body.equipmentCondition;
    }
    if (body.customCategory !== undefined) {
      item.customCategory = String(body.customCategory).trim();
    }
    if (body.notes !== undefined) item.notes = String(body.notes).trim();

    await item.save();
    return res.json({ success: true, item });
  } catch (err) {
    return res.status(err.statusCode || 400).json({
      success: false,
      code: err.code || 'CONFIRM_ACTIVITY_FAILED',
      message: err.message,
    });
  }
});

router.post('/inventory/:itemId/archive', auth, async (req, res) => {
  try {
    const farm = await requireOwnedFarm(req, res);
    if (!farm) return;
    const item = await FarmInventoryItem.findOneAndUpdate(
      { itemId: req.params.itemId, farmId: farm.farmId, userId: req.user.id },
      { $set: { status: 'archived' } },
      { new: true }
    ).lean();
    if (!item) return res.status(404).json({ success: false, message: 'Inventory item not found' });
    return res.json({ success: true, item });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

router.post('/inventory/:itemId/restore', auth, async (req, res) => {
  try {
    const farm = await requireOwnedFarm(req, res);
    if (!farm) return;
    const item = await FarmInventoryItem.findOneAndUpdate(
      { itemId: req.params.itemId, farmId: farm.farmId, userId: req.user.id },
      { $set: { status: 'active' } },
      { new: true }
    ).lean();
    if (!item) return res.status(404).json({ success: false, message: 'Inventory item not found' });
    return res.json({ success: true, item });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

// Atomic stock movement with negative-stock protection, idempotency & cross-module finance linking
router.post('/inventory/:itemId/move', auth, async (req, res) => {
  try {
    const farm = await requireOwnedFarm(req, res);
    if (!farm) return;
    const body = req.body || {};
    const idemKey =
      typeof body.idempotencyKey === 'string' && body.idempotencyKey.trim()
        ? body.idempotencyKey.trim()
        : null;

    if (idemKey) {
      const existingMove = await StockMovement.findOne({
        userId: req.user.id,
        farmId: farm.farmId,
        idempotencyKey: idemKey,
      }).lean();
      if (existingMove) {
        const curItem = await FarmInventoryItem.findOne({
          itemId: req.params.itemId,
          farmId: farm.farmId,
          userId: req.user.id,
        }).lean();
        return res.status(200).json({
          success: true,
          item: curItem,
          movement: existingMove,
          deduplicated: true,
        });
      }
    }

    const existingItem = await FarmInventoryItem.findOne({
      itemId: req.params.itemId,
      farmId: farm.farmId,
      userId: req.user.id,
    }).lean();
    if (!existingItem) {
      return res.status(404).json({ success: false, message: 'Inventory item not found' });
    }

    const legacyType = body.type;
    let movementType = body.movementType;
    if (!movementType) {
      if (legacyType === 'in') movementType = 'stock_in';
      else if (legacyType === 'out') movementType = 'usage';
    }
    const allowedMoves = ['stock_in', 'usage', 'sale', 'personal_consumption', 'loss_damage', 'adjustment'];
    if (!allowedMoves.includes(movementType)) {
      return res.status(400).json({ success: false, message: 'Valid movement type required' });
    }

    const rawQty = Number(body.quantity);
    if (!Number.isFinite(rawQty) || (movementType !== 'adjustment' && rawQty <= 0) || (movementType === 'adjustment' && rawQty === 0)) {
      return res.status(400).json({ success: false, message: 'Valid non-zero quantity required' });
    }

    if (movementType === 'usage' && existingItem.category === 'equipment') {
      return res.status(400).json({
        success: false,
        message: 'Equipment is reusable and cannot be consumed via usage deduction',
      });
    }

    let delta = 0;
    if (movementType === 'stock_in') delta = Math.abs(rawQty);
    else if (movementType === 'adjustment') delta = body.adjustmentDirection === 'decrease' ? -Math.abs(rawQty) : rawQty;
    else delta = -Math.abs(rawQty);

    const qtyAbs = Math.abs(delta);
    const mvDate = body.date ? new Date(body.date) : new Date();
    if (Number.isNaN(mvDate.getTime())) {
      return res.status(400).json({ success: false, message: 'Invalid movement date' });
    }

    const updateDoc = { $inc: { quantity: delta } };
    let totalAmountInr = null;
    let unitPriceInr = null;
    let paymentStatus = 'na';

    if (movementType === 'stock_in') {
      const purchaseAmt =
        body.purchaseAmountInr !== undefined && body.purchaseAmountInr !== '' && body.purchaseAmountInr !== null
          ? Number(body.purchaseAmountInr)
          : null;
      if (purchaseAmt !== null && (!Number.isFinite(purchaseAmt) || purchaseAmt < 0)) {
        return res.status(400).json({ success: false, message: 'Invalid purchase amount' });
      }
      if (purchaseAmt !== null) {
        totalAmountInr = purchaseAmt;
        unitPriceInr = roundArea(purchaseAmt / qtyAbs, 2);
        const prevQty = Math.max(0, existingItem.quantity || 0);
        const prevUnit = existingItem.unitPriceInr;
        const newWeighted =
          typeof prevUnit === 'number' && prevUnit > 0 && prevQty > 0
            ? roundArea(((prevQty * prevUnit) + purchaseAmt) / (prevQty + qtyAbs), 2)
            : unitPriceInr;
        updateDoc.$set = { ...(updateDoc.$set || {}), unitPriceInr: newWeighted };
      }
      const batchNo = typeof body.batchNumber === 'string' ? body.batchNumber.trim() : '';
      const expDate = body.expiryDate ? new Date(body.expiryDate) : null;
      if (batchNo || expDate) {
        updateDoc.$push = {
          batches: {
            batchNumber: batchNo,
            quantity: qtyAbs,
            unitPriceInr,
            expiryDate: expDate,
            purchaseDate: mvDate,
            supplierName: typeof body.supplierName === 'string' ? body.supplierName.trim() : '',
          },
        };
        if (expDate && !Number.isNaN(expDate.getTime())) {
          updateDoc.$set = { ...(updateDoc.$set || {}), expiryDate: expDate };
        }
      }
    } else if (movementType === 'sale') {
      const sp = Number(body.sellingPricePerUnit);
      if (!Number.isFinite(sp) || sp < 0) {
        return res.status(400).json({ success: false, message: 'Valid selling price per unit required' });
      }
      unitPriceInr = sp;
      totalAmountInr = roundArea(qtyAbs * sp, 2);
      paymentStatus = body.paymentStatus === 'pending' ? 'pending' : 'received';
      updateDoc.$inc.soldQuantity = qtyAbs;
      if (paymentStatus === 'pending') {
        updateDoc.$inc.pendingReceivableInr = totalAmountInr;
      }
    } else if (movementType === 'personal_consumption' || movementType === 'loss_damage') {
      updateDoc.$inc.consumedOrLostQuantity = qtyAbs;
    }

    const filter = {
      itemId: req.params.itemId,
      farmId: farm.farmId,
      userId: req.user.id,
    };
    if (delta < 0) {
      filter.quantity = { $gte: qtyAbs };
    }

    const updated = await FarmInventoryItem.findOneAndUpdate(filter, updateDoc, { new: true });
    if (!updated) {
      const cur = await FarmInventoryItem.findOne({
        itemId: req.params.itemId,
        farmId: farm.farmId,
        userId: req.user.id,
      }).lean();
      return res.status(409).json({
        success: false,
        code: 'insufficient_stock',
        message: `Insufficient stock (${cur?.quantity ?? 0} ${cur?.unit ?? ''} available)`,
        availableQuantity: cur?.quantity ?? 0,
      });
    }

    let linkedFinanceEntryId = null;
    if (
      movementType === 'stock_in' &&
      totalAmountInr !== null &&
      totalAmountInr > 0 &&
      body.addToFarmExpenses === true
    ) {
      const finCat = mapInventoryCatToFinanceCat(existingItem.category);
      const finEntry = await FarmFinanceEntry.create({
        farmId: farm.farmId,
        cycleId: body.cycleId || existingItem.cycleId || null,
        userId: req.user.id,
        type: 'expense',
        category: finCat,
        customCategory: finCat === 'other' ? existingItem.customCategory || existingItem.name : '',
        amountInr: totalAmountInr,
        date: mvDate,
        description: `Stock In: ${existingItem.name} (${qtyAbs} ${existingItem.unit})${body.supplierName ? ` • ${body.supplierName}` : ''}`,
        idempotencyKey: idemKey ? `${idemKey}-fin` : null,
      });
      linkedFinanceEntryId = finEntry.entryId;
    } else if (
      movementType === 'sale' &&
      paymentStatus === 'received' &&
      totalAmountInr !== null &&
      totalAmountInr > 0
    ) {
      const finEntry = await FarmFinanceEntry.create({
        farmId: farm.farmId,
        cycleId: body.cycleId || existingItem.cycleId || null,
        userId: req.user.id,
        type: 'income',
        category: 'harvest_sale',
        amountInr: totalAmountInr,
        date: mvDate,
        description: `Sale: ${existingItem.name} (${qtyAbs} ${existingItem.unit} @ ₹${unitPriceInr})`,
        idempotencyKey: idemKey ? `${idemKey}-fin` : null,
      });
      linkedFinanceEntryId = finEntry.entryId;
    }

    const movement = await StockMovement.create({
      userId: req.user.id,
      farmId: farm.farmId,
      itemId: updated.itemId,
      itemName: updated.name,
      category: updated.category,
      movementType,
      quantityDelta: delta,
      quantityAfter: updated.quantity,
      unit: updated.unit,
      date: mvDate,
      cycleId: body.cycleId || existingItem.cycleId || null,
      cropName: typeof body.cropName === 'string' ? body.cropName.trim() : '',
      purpose: typeof body.purpose === 'string' ? body.purpose.trim() : '',
      unitPriceInr,
      totalAmountInr,
      paymentStatus,
      buyerOrSupplierName:
        typeof body.buyerName === 'string'
          ? body.buyerName.trim()
          : typeof body.supplierName === 'string'
            ? body.supplierName.trim()
            : '',
      buyerOrSupplierPhone:
        typeof body.buyerPhone === 'string'
          ? body.buyerPhone.trim()
          : typeof body.supplierPhone === 'string'
            ? body.supplierPhone.trim()
            : '',
      batchNumber: typeof body.batchNumber === 'string' ? body.batchNumber.trim() : '',
      expiryDate: body.expiryDate ? new Date(body.expiryDate) : null,
      linkedFinanceEntryId,
      notes: typeof body.notes === 'string' ? body.notes.trim() : '',
      idempotencyKey: idemKey,
    });

    return res.json({ success: true, item: updated, movement });
  } catch (err) {
    return res.status(err.statusCode || 400).json({
      success: false,
      code: err.code || 'CONFIRM_ACTIVITY_FAILED',
      message: err.message,
    });
  }
});

const DIARY_CATEGORIES = new Set([
  'observation',
  'activity',
  'issue',
  'memory',
  'irrigation',
  'fertilizer',
  'planting',
  'harvest',
  'other',
]);

function buildUnifiedDiaryTimeline({
  farmId,
  manualEntries,
  cycles,
  irrigationLogs,
  fertilizerApps,
  soilTests,
  usageMovements,
}) {
  const seenIds = new Set();
  const events = [];

  const pushUnique = (ev) => {
    if (!ev || !ev.eventId || seenIds.has(ev.eventId)) return;
    seenIds.add(ev.eventId);
    events.push(ev);
  };

  for (const e of manualEntries) {
    pushUnique({
      eventId: `manual:${e.diaryId}`,
      diaryId: e.diaryId,
      isAutomatic: false,
      sourceModule: 'diary',
      sourceRecordId: e.diaryId,
      farmId,
      cycleId: e.cycleId || null,
      cropName: e.cropName || '',
      category: DIARY_CATEGORIES.has(e.category) ? e.category : 'observation',
      customCategory: e.customCategory || '',
      title: e.title,
      description: e.observation,
      date: new Date(e.date).toISOString(),
      photos: Array.isArray(e.photos) ? e.photos : [],
      sourceType: e.sourceType || 'manual',
      voiceLanguage: e.voiceLanguage || null,
      version: e.version ?? 1,
    });
  }

  for (const c of cycles) {
    if (c.plantingDate) {
      pushUnique({
        eventId: `cycle_planted:${c.cycleId}`,
        isAutomatic: true,
        sourceModule: 'cultivation',
        sourceRecordId: c.cycleId,
        farmId,
        cycleId: c.cycleId,
        cropName: c.cropName || '',
        category: 'planting',
        customCategory: '',
        title: `${c.cropName || 'Crop'} planted`,
        description: `${c.cultivatedArea || ''} ${c.cultivatedAreaUnit || 'acres'} · ${
          c.cultivationPattern || 'sole'
        }`,
        date: new Date(c.plantingDate).toISOString(),
        photos: [],
      });
    }

    if (Array.isArray(c.stageHistory)) {
      c.stageHistory.forEach((sh, idx) => {
        if (!sh || !sh.confirmedByFarmer) return;
        pushUnique({
          eventId: `cycle_stage:${c.cycleId}:${idx}:${sh.stage || 'stage'}`,
          isAutomatic: true,
          sourceModule: 'cultivation',
          sourceRecordId: c.cycleId,
          farmId,
          cycleId: c.cycleId,
          cropName: c.cropName || '',
          category: 'observation',
          customCategory: '',
          title: `${c.cropName || 'Crop'} growth stage: ${String(sh.stage || '').replace(/_/g, ' ')}`,
          description: sh.notes || 'Farmer-confirmed growth stage update',
          date: new Date(sh.recordedAt || c.updatedAt || c.plantingDate).toISOString(),
          photos: [],
        });
      });
    }

    if (Array.isArray(c.harvests)) {
      for (const h of c.harvests) {
        pushUnique({
          eventId: `cycle_harvest:${c.cycleId}:${h.harvestId}`,
          isAutomatic: true,
          sourceModule: 'harvest',
          sourceRecordId: h.harvestId || c.cycleId,
          farmId,
          cycleId: c.cycleId,
          cropName: c.cropName || '',
          category: 'harvest',
          customCategory: '',
          title: `Harvested ${h.yieldQty} ${h.yieldUnit || 'kg'} of ${c.cropName || 'crop'}`,
          description: h.notes || (h.marketValueInr ? `Value: ₹${h.marketValueInr}` : 'Recorded harvest'),
          date: new Date(h.harvestDate || c.actualHarvestDate || c.updatedAt).toISOString(),
          photos: [],
        });
      }
    }

    if (c.status === 'completed') {
      pushUnique({
        eventId: `cycle_completed:${c.cycleId}`,
        isAutomatic: true,
        sourceModule: 'cultivation',
        sourceRecordId: c.cycleId,
        farmId,
        cycleId: c.cycleId,
        cropName: c.cropName || '',
        category: 'harvest',
        customCategory: '',
        title: `${c.cropName || 'Crop'} cycle completed`,
        description: c.outcomeNotes || `Total yield: ${c.totalYieldQty || 0} kg`,
        date: new Date(c.actualHarvestDate || c.updatedAt).toISOString(),
        photos: [],
      });
    } else if (c.status === 'failed') {
      pushUnique({
        eventId: `cycle_failed:${c.cycleId}`,
        isAutomatic: true,
        sourceModule: 'cultivation',
        sourceRecordId: c.cycleId,
        farmId,
        cycleId: c.cycleId,
        cropName: c.cropName || '',
        category: 'issue',
        customCategory: '',
        title: `${c.cropName || 'Crop'} crop loss reported`,
        description: c.failureReason || c.outcomeNotes || 'Cultivation marked as failed',
        date: new Date(c.updatedAt || c.plantingDate).toISOString(),
        photos: [],
      });
    }
  }

  for (const log of irrigationLogs) {
    pushUnique({
      eventId: `irrigation:${log.logId}`,
      isAutomatic: true,
      sourceModule: 'irrigation',
      sourceRecordId: log.logId,
      farmId,
      cycleId: log.cycleId || null,
      cropName: log.cropName || '',
      category: 'irrigation',
      customCategory: '',
      title: `Irrigation (${String(log.method || 'surface').replace(/_/g, ' ')})`,
      description: `${log.durationMinutes || 0} min · ${log.waterVolumeLiters || 0} L${
        log.cropName ? ` · ${log.cropName}` : ''
      }`,
      date: new Date(log.date).toISOString(),
      photos: [],
    });
  }

  for (const app of fertilizerApps) {
    pushUnique({
      eventId: `fertilizer:${app.appId}`,
      isAutomatic: true,
      sourceModule: 'fertilizer',
      sourceRecordId: app.appId,
      farmId,
      cycleId: app.cycleId || null,
      cropName: app.cropName || '',
      category: 'fertilizer',
      customCategory: '',
      title: `Fertilizer: ${app.productName}`,
      description: `${app.quantity} ${app.unit || 'kg'} · ${String(
        app.applicationMethod || 'basal'
      ).replace(/_/g, ' ')}${app.cropName ? ` · ${app.cropName}` : ''}`,
      date: new Date(app.date).toISOString(),
      photos: [],
    });
  }

  for (const st of soilTests) {
    pushUnique({
      eventId: `soil:${st.testId}`,
      isAutomatic: true,
      sourceModule: 'soil',
      sourceRecordId: st.testId,
      farmId,
      cycleId: st.cycleId || null,
      cropName: st.cropName || '',
      category: 'observation',
      customCategory: '',
      title: `Soil test recorded (${String(st.source || 'lab').replace(/_/g, ' ')})`,
      description: [
        st.ph !== null && st.ph !== undefined ? `pH ${st.ph}` : null,
        st.nitrogen !== null && st.nitrogen !== undefined ? `N: ${st.nitrogen}` : null,
        st.phosphorus !== null && st.phosphorus !== undefined ? `P: ${st.phosphorus}` : null,
        st.potassium !== null && st.potassium !== undefined ? `K: ${st.potassium}` : null,
      ]
        .filter(Boolean)
        .join(' · ') || 'Soil parameters recorded',
      date: new Date(st.sampleDate || st.createdAt).toISOString(),
      photos: [],
    });
  }

  for (const mv of usageMovements) {
    pushUnique({
      eventId: `inventory_usage:${mv.movementId}`,
      isAutomatic: true,
      sourceModule: 'inventory',
      sourceRecordId: mv.movementId,
      farmId,
      cycleId: mv.cycleId || null,
      cropName: mv.cropName || '',
      category: 'activity',
      customCategory: '',
      title: `Used ${mv.itemName} (${Math.abs(mv.quantityDelta)} ${mv.unit || 'kg'})`,
      description: mv.purpose || mv.notes || 'Confirmed inventory usage',
      date: new Date(mv.date || mv.createdAt).toISOString(),
      photos: [],
    });
  }

  events.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  return events;
}

router.get('/diary', auth, async (req, res) => {
  try {
    const farm = await requireOwnedFarm(req, res);
    if (!farm) return;

    const [manualEntries, cycles, irrigationLogs, fertilizerApps, soilTests, usageMovements] =
      await Promise.all([
        FarmDiaryEntry.find({ farmId: farm.farmId, userId: req.user.id })
          .sort({ date: -1 })
          .lean(),
        CultivationCycle.find({ farmId: farm.farmId, userId: req.user.id }).lean(),
        IrrigationLog.find({ farmId: farm.farmId, userId: req.user.id }).lean(),
        FertilizerApplication.find({ farmId: farm.farmId, userId: req.user.id }).lean(),
        SoilTestRecord.find({ farmId: farm.farmId, userId: req.user.id }).lean(),
        StockMovement.find({
          farmId: farm.farmId,
          userId: req.user.id,
          movementType: 'usage',
        }).lean(),
      ]);

    const allEvents = buildUnifiedDiaryTimeline({
      farmId: farm.farmId,
      manualEntries,
      cycles,
      irrigationLogs,
      fertilizerApps,
      soilTests,
      usageMovements,
    });

    const categoryFilter = String(req.query.category || '').trim().toLowerCase();
    const cycleFilter = String(req.query.cycleId || '').trim();
    const search = String(req.query.search || '').trim().toLowerCase();
    const fromMs = req.query.from ? Date.parse(String(req.query.from)) : NaN;
    const toMs = req.query.to ? Date.parse(String(req.query.to)) : NaN;

    const filtered = allEvents.filter((ev) => {
      if (categoryFilter && categoryFilter !== 'all' && ev.category !== categoryFilter) {
        return false;
      }
      if (cycleFilter && ev.cycleId !== cycleFilter) {
        return false;
      }
      if (Number.isFinite(fromMs) && new Date(ev.date).getTime() < fromMs) {
        return false;
      }
      if (Number.isFinite(toMs) && new Date(ev.date).getTime() > toMs) {
        return false;
      }
      if (search) {
        const hay = `${ev.title} ${ev.description} ${ev.cropName} ${ev.customCategory}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });

    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    const photoCount = manualEntries.reduce(
      (sum, e) => sum + (Array.isArray(e.photos) ? e.photos.length : 0),
      0
    );
    const cropsTracked = new Set(
      allEvents
        .map((e) => e.cycleId || e.cropName)
        .filter((v) => Boolean(v))
    ).size;

    return res.json({
      success: true,
      entries: manualEntries,
      timeline: filtered,
      summary: {
        totalEntries: allEvents.length,
        entriesThisMonth: allEvents.filter((e) => new Date(e.date).getTime() >= monthStart).length,
        cropsTracked,
        savedPhotos: photoCount,
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

router.post('/diary', auth, async (req, res) => {
  try {
    const farm = await requireOwnedFarm(req, res);
    if (!farm) return;
    const body = req.body || {};
    if (!body.title || !body.observation) {
      return res.status(400).json({ success: false, message: 'Title and observation are required' });
    }

    const idemKey =
      typeof body.idempotencyKey === 'string' && body.idempotencyKey.trim()
        ? body.idempotencyKey.trim()
        : undefined;
    if (idemKey) {
      const existing = await FarmDiaryEntry.findOne({
        farmId: farm.farmId,
        userId: req.user.id,
        idempotencyKey: idemKey,
      }).lean();
      if (existing) {
        return res.status(200).json({ success: true, entry: existing, deduplicated: true });
      }
    }

    let resolvedCycleId = body.cycleId ? String(body.cycleId).trim() : null;
    let resolvedCropName = typeof body.cropName === 'string' ? body.cropName.trim().slice(0, 80) : '';
    if (resolvedCycleId) {
      const cycle = await CultivationCycle.findOne({
        cycleId: resolvedCycleId,
        farmId: farm.farmId,
        userId: req.user.id,
      }).lean();
      if (!cycle) {
        return res.status(404).json({ success: false, message: 'Cultivation cycle not found for this farm' });
      }
      if (!resolvedCropName) resolvedCropName = cycle.cropName || '';
    }

    const category = DIARY_CATEGORIES.has(body.category) ? body.category : 'observation';
    const customCategory =
      category === 'other' && typeof body.customCategory === 'string'
        ? body.customCategory.trim().slice(0, 60)
        : '';

    const photos = Array.isArray(body.photos)
      ? body.photos.filter((p) => typeof p === 'string' && p.startsWith('/uploads/')).slice(0, 5)
      : [];

    const entry = await FarmDiaryEntry.create({
      ...(typeof body.diaryId === 'string' && body.diaryId.trim()
        ? { diaryId: body.diaryId.trim() }
        : {}),
      farmId: farm.farmId,
      plotId: body.plotId || null,
      cycleId: resolvedCycleId,
      cropName: resolvedCropName,
      userId: req.user.id,
      date: body.date ? new Date(body.date) : new Date(),
      category,
      customCategory,
      title: String(body.title).trim().slice(0, 120),
      observation: String(body.observation).trim().slice(0, 1000),
      weatherNote: typeof body.weatherNote === 'string' ? body.weatherNote.trim().slice(0, 120) : '',
      photos,
      sourceType: body.sourceType === 'voice' ? 'voice' : 'manual',
      voiceLanguage: body.voiceLanguage === 'en' || body.voiceLanguage === 'ta' ? body.voiceLanguage : null,
      version: 1,
      idempotencyKey: idemKey,
    });
    return res.status(201).json({ success: true, entry });
  } catch (err) {
    if (err && err.code === 11000 && req.body?.idempotencyKey) {
      const existing = await FarmDiaryEntry.findOne({
        farmId: req.params.farmId,
        userId: req.user.id,
        idempotencyKey: String(req.body.idempotencyKey).trim(),
      }).lean();
      if (existing) {
        return res.status(200).json({ success: true, entry: existing, deduplicated: true });
      }
    }
    return res.status(400).json({ success: false, message: err.message });
  }
});

router.put('/diary/:diaryId', auth, async (req, res) => {
  try {
    const farm = await requireOwnedFarm(req, res);
    if (!farm) return;
    const body = req.body || {};

    const existing = await FarmDiaryEntry.findOne({
      diaryId: req.params.diaryId,
      farmId: farm.farmId,
      userId: req.user.id,
    }).lean();
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Diary entry not found' });
    }

    const expectedVer =
      body.expectedVersion !== undefined && body.expectedVersion !== null
        ? Number(body.expectedVersion)
        : NaN;

    const updates = {};
    if (body.title !== undefined) {
      const t = String(body.title).trim().slice(0, 120);
      if (!t) return res.status(400).json({ success: false, message: 'Title cannot be empty' });
      updates.title = t;
    }
    if (body.observation !== undefined) {
      const obs = String(body.observation).trim().slice(0, 1000);
      if (!obs) return res.status(400).json({ success: false, message: 'Observation cannot be empty' });
      updates.observation = obs;
    }
    if (body.category !== undefined && DIARY_CATEGORIES.has(body.category)) {
      updates.category = body.category;
      updates.customCategory =
        body.category === 'other' && typeof body.customCategory === 'string'
          ? body.customCategory.trim().slice(0, 60)
          : '';
    }
    if (body.date !== undefined) {
      updates.date = new Date(body.date);
    }
    if (body.cycleId !== undefined) {
      if (!body.cycleId) {
        updates.cycleId = null;
        updates.cropName = '';
      } else {
        const cycle = await CultivationCycle.findOne({
          cycleId: String(body.cycleId).trim(),
          farmId: farm.farmId,
          userId: req.user.id,
        }).lean();
        if (!cycle) {
          return res.status(404).json({ success: false, message: 'Cultivation cycle not found' });
        }
        updates.cycleId = cycle.cycleId;
        updates.cropName = typeof body.cropName === 'string' && body.cropName.trim()
          ? body.cropName.trim().slice(0, 80)
          : cycle.cropName || '';
      }
    }
    if (Array.isArray(body.photos)) {
      updates.photos = body.photos
        .filter((p) => typeof p === 'string' && p.startsWith('/uploads/'))
        .slice(0, 5);
    }

    const filter = {
      diaryId: req.params.diaryId,
      farmId: farm.farmId,
      userId: req.user.id,
    };
    if (Number.isInteger(expectedVer) && expectedVer >= 1) {
      if (expectedVer === 1) {
        filter.$or = [{ version: 1 }, { version: { $exists: false } }];
      } else {
        filter.version = expectedVer;
      }
    }

    const updateDoc =
      existing.version === undefined || existing.version === null
        ? { $set: { ...updates, version: 2 } }
        : { $set: updates, $inc: { version: 1 } };

    const updated = await FarmDiaryEntry.findOneAndUpdate(filter, updateDoc, {
      new: true,
      runValidators: true,
    });
    if (!updated) {
      const latest = await FarmDiaryEntry.findOne({
        diaryId: req.params.diaryId,
        farmId: farm.farmId,
        userId: req.user.id,
      }).lean();
      return res.status(409).json({
        success: false,
        code: 'edit_conflict',
        message: 'Diary entry was modified elsewhere. Please reload and review.',
        entry: latest,
      });
    }

    return res.json({ success: true, entry: updated });
  } catch (err) {
    return res.status(err.statusCode || 400).json({
      success: false,
      code: err.code || 'CONFIRM_ACTIVITY_FAILED',
      message: err.message,
    });
  }
});

router.delete('/diary/:diaryId', auth, async (req, res) => {
  try {
    const farm = await requireOwnedFarm(req, res);
    if (!farm) return;
    const deleted = await FarmDiaryEntry.findOneAndDelete({
      diaryId: req.params.diaryId,
      farmId: farm.farmId,
      userId: req.user.id,
    }).lean();
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Diary entry not found' });
    }
    return res.json({ success: true, deletedDiaryId: req.params.diaryId });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

router.post('/diary/:diaryId/photo', auth, uploadDiaryPhoto.single('photo'), async (req, res) => {
  try {
    const farm = await requireOwnedFarm(req, res);
    if (!farm) return;
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Photo file is required' });
    }
    const existing = await FarmDiaryEntry.findOne({
      diaryId: req.params.diaryId,
      farmId: farm.farmId,
      userId: req.user.id,
    }).lean();
    if (!existing) {
      if (req.file.path && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
      return res.status(404).json({ success: false, message: 'Diary entry not found' });
    }
    if (Array.isArray(existing.photos) && existing.photos.length >= 5) {
      if (req.file.path && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
      return res.status(400).json({ success: false, message: 'Maximum 5 photos allowed per diary entry' });
    }

    const photoUrl = `/uploads/${req.file.filename}`;
    const entry = await FarmDiaryEntry.findOneAndUpdate(
      { diaryId: req.params.diaryId, farmId: farm.farmId, userId: req.user.id },
      { $push: { photos: photoUrl }, $inc: { version: 1 } },
      { new: true }
    );
    return res.json({ success: true, entry, photoUrl });
  } catch (err) {
    if (req.file?.path && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
    return res.status(400).json({ success: false, message: err.message });
  }
});

// Phase 7.11 — Farm Memory Engine & Crop Rotation Intelligence
const SOLANACEAE = new Set(['tomato', 'potato', 'brinjal', 'chilli']);
const ALLIACEAE = new Set(['onion', 'garlic']);

router.get('/memory', auth, async (req, res) => {
  try {
    const farm = await requireOwnedFarm(req, res);
    if (!farm) return;

    const [plots, cycles, soilTests, diaryCount] = await Promise.all([
      PhysicalPlot.find({ farmId: farm.farmId, userId: req.user.id, status: 'active' }).lean(),
      CultivationCycle.find({ farmId: farm.farmId, userId: req.user.id })
        .sort({ plantingDate: -1 })
        .lean(),
      SoilTestRecord.find({ farmId: farm.farmId, userId: req.user.id })
        .sort({ sampleDate: -1 })
        .limit(1)
        .lean(),
      FarmDiaryEntry.countDocuments({ farmId: farm.farmId, userId: req.user.id }),
    ]);

    const buildRotationNote = (lastCycle) => {
      if (!lastCycle) return 'No recorded crop cycles yet.';
      const key = String(lastCycle.cropName || '').trim().toLowerCase();
      if (SOLANACEAE.has(key)) {
        return 'Last crop belongs to Solanaceae. Rotate with legumes, millets, or alliums (onion/garlic) to reduce soil-borne disease buildup.';
      }
      if (ALLIACEAE.has(key)) {
        return 'Last crop belongs to Alliaceae. Rotate with cereals, legumes, or leafy vegetables in the next cycle.';
      }
      return `Last recorded crop: ${lastCycle.cropName}. Avoid repeating the exact same crop family back-to-back.`;
    };

    const plotMemories = plots.map((plot) => {
      const plotCycles = cycles.filter((c) => c.plotId === plot.plotId);
      const lastCycle = plotCycles[0] || null;
      return {
        plotId: plot.plotId,
        plotName: plot.name,
        canonicalAreaAcres: plot.canonicalAreaAcres,
        lastCropName: lastCycle?.cropName || null,
        cycleCount: plotCycles.length,
        cropHistory: plotCycles.map((c) => ({
          cycleId: c.cycleId,
          cropName: c.cropName,
          status: c.status,
          plantingDate: c.plantingDate,
          actualHarvestDate: c.actualHarvestDate,
          totalYieldQty: c.totalYieldQty,
        })),
        rotationNote: buildRotationNote(lastCycle),
      };
    });

    // Include farm-level summary memory so rotation guidance works without physical plots
    if (plotMemories.length === 0 && cycles.length > 0) {
      plotMemories.push({
        plotId: farm.farmId,
        plotName: farm.name,
        canonicalAreaAcres: getFarmCanonicalAcres(farm) || 0,
        lastCropName: cycles[0]?.cropName || null,
        cycleCount: cycles.length,
        cropHistory: cycles.map((c) => ({
          cycleId: c.cycleId,
          cropName: c.cropName,
          status: c.status,
          plantingDate: c.plantingDate,
          actualHarvestDate: c.actualHarvestDate,
          totalYieldQty: c.totalYieldQty,
        })),
        rotationNote: buildRotationNote(cycles[0]),
      });
    }

    const unified = await buildUnifiedFarmMemory({ farm, userId: req.user.id });

    return res.json({
      success: true,
      memory: {
        farmId: farm.farmId,
        farmName: farm.name,
        totalRecordedCycles: cycles.length,
        latestSoilTest: soilTests[0] || null,
        diaryEntryCount: diaryCount,
        plotMemories,
        ...unified,
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

router.post('/rotation-recommendations', auth, async (req, res) => {
  try {
    const farm = await requireOwnedFarm(req, res);
    if (!farm) return;
    const body = req.body || {};
    const memory = await buildUnifiedFarmMemory({ farm, userId: req.user.id });
    const result = generateCropRotationRecommendations({
      farm,
      memory,
      sowingMonth: body.sowingMonth ? Number(body.sowingMonth) : new Date().getMonth() + 1,
      intendedAreaAcres:
        body.intendedAreaAcres !== undefined && body.intendedAreaAcres !== null
          ? Number(body.intendedAreaAcres)
          : null,
      waterAvailability:
        body.waterAvailability || farm.waterResources?.waterAvailability || 'seasonal',
      preferredCategory: body.preferredCategory || 'all',
      farmingMethod: body.farmingMethod || farm.farmingPreferences?.farmingMethod || null,
    });
    return res.json({ success: true, farmId: farm.farmId, ...result });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

router.post('/advisor', auth, async (req, res) => {
  try {
    const farm = await requireOwnedFarm(req, res);
    if (!farm) return;
    const body = req.body || {};
    if (!body.question || !String(body.question).trim()) {
      return res.status(400).json({ success: false, message: 'Question is required' });
    }
    const memory = await buildUnifiedFarmMemory({ farm, userId: req.user.id });
    const reply = answerFarmAdvisorQuestion({
      farm,
      memory,
      question: String(body.question),
      language: body.language === 'ta' ? 'ta' : 'en',
    });
    return res.json({ success: true, farmId: farm.farmId, ...reply });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

// Phase 8 — Intelligent Farm Tasks
router.get('/tasks', auth, async (req, res) => {
  try {
    const farm = await requireOwnedFarm(req, res);
    if (!farm) return;
    const result = await getFarmTasksWithSummary({ farm, userId: req.user.id });
    return res.json({ success: true, farmId: farm.farmId, ...result });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

router.get('/tasks/briefing', auth, async (req, res) => {
  try {
    const farm = await requireOwnedFarm(req, res);
    if (!farm) return;
    const lang = String(req.query.language || 'en') === 'ta' ? 'ta' : 'en';
    const briefing = await buildSmartBriefing({ farm, userId: req.user.id, language: lang });
    return res.json({ success: true, briefing });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

router.post('/tasks', auth, async (req, res) => {
  try {
    const farm = await requireOwnedFarm(req, res);
    if (!farm) return;
    const body = req.body || {};
    if (!body.title || !String(body.title).trim()) {
      return res.status(400).json({ success: false, message: 'Task title is required' });
    }

    const idemKey =
      typeof body.idempotencyKey === 'string' && body.idempotencyKey.trim()
        ? body.idempotencyKey.trim()
        : undefined;
    if (idemKey) {
      const existing = await Task.findOne({ user: req.user.id, idempotencyKey: idemKey }).lean();
      if (existing) {
        return res.status(200).json({ success: true, task: existing, deduplicated: true });
      }
    }

    let resolvedCycleId = body.cycleId ? String(body.cycleId).trim() : null;
    let resolvedCropName = typeof body.cropName === 'string' ? body.cropName.trim() : '';
    if (resolvedCycleId) {
      const cycle = await CultivationCycle.findOne({
        cycleId: resolvedCycleId,
        farmId: farm.farmId,
        userId: req.user.id,
      }).lean();
      if (!cycle) {
        return res.status(404).json({ success: false, message: 'Cultivation cycle not found' });
      }
      if (!resolvedCropName) resolvedCropName = cycle.cropName || '';
    }

    const uiCat = [
      'irrigation',
      'nutrition',
      'crop_protection',
      'field_work',
      'harvest',
      'personal',
    ].includes(body.uiCategory)
      ? body.uiCategory
      : 'personal';

    const freq = ['none', 'daily', 'weekly', 'monthly', 'custom'].includes(body.repeatFrequency)
      ? body.repeatFrequency
      : 'none';

    const task = await Task.create({
      farmId: farm.farmId,
      cycleId: resolvedCycleId,
      cropName: resolvedCropName,
      user: req.user.id,
      title: String(body.title).trim().slice(0, 120),
      description:
        typeof body.notes === 'string' && body.notes.trim()
          ? body.notes.trim().slice(0, 600)
          : String(body.title).trim(),
      category: mapUiCategoryToLegacy(uiCat),
      uiCategory: uiCat,
      customCategory: typeof body.customCategory === 'string' ? body.customCategory.trim().slice(0, 60) : '',
      dueDate: body.dueDate ? new Date(body.dueDate) : new Date(),
      dueTime: typeof body.dueTime === 'string' ? body.dueTime.trim().slice(0, 20) : '',
      priority: ['low', 'medium', 'high', 'urgent'].includes(body.priority) ? body.priority : 'medium',
      status: 'pending',
      source: 'user_created',
      taskSource: freq !== 'none' ? 'recurring_reminder' : 'farmer_created',
      recurrence: {
        frequency: freq,
        intervalDays: body.intervalDays ? Number(body.intervalDays) : null,
        seriesId: freq !== 'none' ? require('crypto').randomUUID() : null,
      },
      reminderEnabled: Boolean(body.reminderEnabled),
      idempotencyKey: idemKey,
    });

    return res.status(201).json({ success: true, task });
  } catch (err) {
    if (err && err.code === 11000 && req.body?.idempotencyKey) {
      const existing = await Task.findOne({
        user: req.user.id,
        idempotencyKey: String(req.body.idempotencyKey).trim(),
      }).lean();
      if (existing) {
        return res.status(200).json({ success: true, task: existing, deduplicated: true });
      }
    }
    return res.status(400).json({ success: false, message: err.message });
  }
});

async function findOwnedFarmTask(req, res, farm) {
  const tid = req.params.taskId;
  const query = {
    user: req.user.id,
    farmId: farm.farmId,
    $or: [{ taskId: tid }, ...(require('mongoose').Types.ObjectId.isValid(tid) ? [{ _id: tid }] : [])],
  };
  const task = await Task.findOne(query);
  if (!task) {
    res.status(404).json({ success: false, message: 'Task not found' });
    return null;
  }
  return task;
}

router.put('/tasks/:taskId', auth, async (req, res) => {
  try {
    const farm = await requireOwnedFarm(req, res);
    if (!farm) return;
    const task = await findOwnedFarmTask(req, res, farm);
    if (!task) return;

    const body = req.body || {};
    if (body.title !== undefined) task.title = String(body.title).trim().slice(0, 120);
    if (body.notes !== undefined) task.description = String(body.notes).trim().slice(0, 600);
    if (body.dueDate !== undefined) task.dueDate = new Date(body.dueDate);
    if (body.dueTime !== undefined) task.dueTime = String(body.dueTime).trim().slice(0, 20);
    if (body.priority && ['low', 'medium', 'high', 'urgent'].includes(body.priority)) {
      task.priority = body.priority;
    }
    if (body.status && ['pending', 'in_progress', 'done', 'skipped', 'postponed', 'cancelled'].includes(body.status)) {
      if (body.status === 'done') {
        const hasLinkedRecord = Boolean(task.linkedRecordId || task.activityRecordId);
        const isActivityTask =
          task.taskDomain === 'cattle_care' ||
          task.taskDomain === 'cattle_feeding' ||
          String(task.taskSource || '').startsWith('cattle_') ||
          Boolean(task.animalId) ||
          ['irrigation', 'nutrition', 'crop_protection', 'field_work', 'harvest'].includes(
            String(task.uiCategory || '')
          );
        if (isActivityTask && !hasLinkedRecord) {
          return res.status(400).json({
            success: false,
            code: 'ACTIVITY_RECORD_REQUIRED',
            message: 'Activity-based tasks cannot be marked done directly without a linked activity record.',
          });
        }
      }
      task.status = body.status;
    }
    await task.save();
    return res.json({ success: true, task });
  } catch (err) {
    return res.status(err.statusCode || 400).json({
      success: false,
      code: err.code || 'CONFIRM_ACTIVITY_FAILED',
      message: err.message,
    });
  }
});

router.post('/tasks/:taskId/postpone', auth, async (req, res) => {
  try {
    const farm = await requireOwnedFarm(req, res);
    if (!farm) return;
    const task = await findOwnedFarmTask(req, res, farm);
    if (!task) return;

    const updated = await postponeFarmTaskRecord({
      task,
      userId: req.user.id,
      body: req.body || {},
    });
    return res.json({ success: true, task: updated });
  } catch (err) {
    return res.status(err.statusCode || 400).json({
      success: false,
      code: err.code || 'CONFIRM_ACTIVITY_FAILED',
      message: err.message,
    });
  }
});

router.post('/tasks/:taskId/not-completed', auth, async (req, res) => {
  try {
    const farm = await requireOwnedFarm(req, res);
    if (!farm) return;
    const task = await findOwnedFarmTask(req, res, farm);
    if (!task) return;

    const updated = await markTaskNotCompletedRecord({
      task,
      userId: req.user.id,
      body: req.body || {},
    });
    return res.json({ success: true, task: updated });
  } catch (err) {
    return res.status(err.statusCode || 400).json({
      success: false,
      code: err.code || 'CONFIRM_ACTIVITY_FAILED',
      message: err.message,
    });
  }
});

router.post('/tasks/:taskId/skip', auth, async (req, res) => {
  try {
    const farm = await requireOwnedFarm(req, res);
    if (!farm) return;
    const task = await findOwnedFarmTask(req, res, farm);
    if (!task) return;

    task.status = 'skipped';
    task.completionOutcome = 'skipped';
    task.completionNotes =
      typeof req.body?.reason === 'string' ? req.body.reason.trim().slice(0, 300) : '';
    await task.save();
    return res.json({ success: true, task });
  } catch (err) {
    return res.status(err.statusCode || 400).json({
      success: false,
      code: err.code || 'CONFIRM_ACTIVITY_FAILED',
      message: err.message,
    });
  }
});

router.post('/tasks/:taskId/confirm-activity', auth, async (req, res) => {
  try {
    const farm = await requireOwnedFarm(req, res);
    if (!farm) return;
    const task = await findOwnedFarmTask(req, res, farm);
    if (!task) return;

    const result = await confirmTaskActivity({
      task,
      farm,
      userId: req.user.id,
      body: req.body || {},
    });
    return res.json({ success: true, ...result });
  } catch (err) {
    return res.status(err.statusCode || 400).json({
      success: false,
      code: err.code || 'CONFIRM_ACTIVITY_FAILED',
      message: err.message,
    });
  }
});

module.exports = router;
