const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();
const auth = require('../middleware/auth');
const Livestock = require('../models/Livestock');
const FarmPlot = require('../models/FarmPlot');
const BreedingRecord = require('../models/BreedingRecord');
const MedicalRecord = require('../models/MedicalRecord');
const MilkLog = require('../models/MilkLog');
const Task = require('../models/Task');
const FeedQualityInspection = require('../models/FeedQualityInspection');
const AnimalFeedRecord = require('../models/AnimalFeedRecord');
const FeedStock = require('../models/FeedStock');
const FeedPlanOverride = require('../models/FeedPlanOverride');
const CalendarEvent = require('../models/CalendarEvent');
const {
  classifyCattle,
  detectFeedProfileChanges,
} = require('../services/livestock/cattleClassificationService');
const {
  loadFeedCatalogue,
  buildAvailableFeedMap,
} = require('../services/livestock/feedCatalogueService');
const {
  generateFeedRecommendation,
} = require('../services/livestock/feedRecommendationService');
const {
  createFeedPlan,
  activateFeedPlan,
  createPlanRevision,
  pauseFeedPlan,
  resumeFeedPlan,
  copyFeedPlan,
  getEffectiveFeedPlan,
  getFeedPlanHistory,
  markPlanForReview,
  getFarmFeedRequirements,
} = require('../services/livestock/cattleFeedPlanService');
const {
  buildCattleCareProfile,
} = require('../services/livestock/cattleCareProfileService');
const {
  reconcileCattleCareTasksForAnimal,
  reconcileCattleCareTasksForFarm,
} = require('../services/livestock/cattleCareTaskService');
const {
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
} = require('../services/livestock/feedInventoryService');
const {
  getNotificationSettings,
  updateNotificationSettings,
  getFarmStockCoverage,
  listFeedAlerts,
  getFeedAlertSummary,
  markFeedAlertRead,
  markAllFeedAlertsRead,
  listReplenishmentReminders,
  createReplenishmentReminder,
  updateReplenishmentReminder,
  deleteReplenishmentReminder,
} = require('../services/livestock/feedAlertService');
const {
  syncPurchaseToFarmFinance,
  getLinkedFinanceEntry,
  getFinanceReconciliationList,
  linkExistingManualExpense,
  skipFinanceForMovement,
} = require('../services/livestock/feedFinanceService');
const {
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
} = require('../services/livestock/milkProductionService');
const {
  createDairyTransaction,
  recordTransactionPayment,
  listDairyTransactions,
  getDairyTransactionDetails,
  correctDairyTransaction,
  voidDairyTransaction,
  getDairyFinanceSummaryAndAnalytics,
  generateFinanceReportExport,
  syncSourceExpense,
} = require('../services/livestock/dairyFinanceService');
const CattleFeedPlan = require('../models/CattleFeedPlan');
const { calculateLifeStage } = require('../services/LifecycleService');
const { generateHealthEvaluation } = require('../utils/healthEvaluationGenerator');
const {
  calculateDataConfidence,
  predictMilkYield,
  evaluateHealthRisk,
  calculateLifecycleScore,
  calculateKeepVsSell
} = require('../utils/farmIntelligenceEngine');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = path.join(__dirname, '../uploads');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const ext = path.extname(file.originalname);
    cb(null, `livestock-${req.params.id}-${uniqueSuffix}${ext}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed'), false);
    }
  }
});

// POST /api/livestock/:id/profile-image - Upload animal photo
router.post('/:id/profile-image', auth, upload.single('profileImage'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'No image file provided' });
    }

    const animal = await Livestock.findOne({ _id: req.params.id, user: req.user.id });
    if (!animal) {
      return res.status(404).json({ message: 'Animal not found' });
    }

    const imageUrl = `/uploads/${req.file.filename}`;

    animal.profile_img = imageUrl;
    await animal.save();

    res.json({ message: 'Profile image uploaded successfully', imageUrl });
  } catch (err) {
    console.error('Error uploading livestock image:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

function toClassificationSnapshot(classification) {
  return {
    classificationVersion: classification.classificationVersion,
    lifeStage: classification.lifeStage,
    feedProfiles: classification.feedProfiles,
    classificationStatus: classification.classificationStatus,
    requiresFeedPlanReview: classification.requiresFeedPlanReview,
    reasonCodes: classification.reasonCodes,
    lastClassifiedAt: new Date(),
  };
}

async function buildAnimalClassification(animalDoc, userId) {
  const raw = typeof animalDoc.toObject === 'function' ? animalDoc.toObject() : animalDoc;
  const [latestMilk, latestBreeding, hasApprovedFeedPlan] = await Promise.all([
    MilkLog.findOne({ user: userId, livestock: raw._id }).sort({ date: -1 }).lean(),
    BreedingRecord.findOne({ user: userId, livestock: raw._id }).sort({ eventDate: -1 }).lean(),
    FeedPlanOverride.exists({ user: userId, livestock: raw._id }),
  ]);

  return classifyCattle(raw, {
    latestMilkLiters: latestMilk ? latestMilk.yieldLiters : undefined,
    latestBreedingOutcome: latestBreeding ? latestBreeding.outcome : undefined,
    hasApprovedFeedPlan: Boolean(hasApprovedFeedPlan),
  });
}

// GET /api/livestock - Get all livestock for the authenticated user (optionally filtered by farmId)
router.get('/', auth, async (req, res) => {
  try {
    const query = { user: req.user.id };
    if (req.query.farmId) {
      query.farmId = String(req.query.farmId).trim();
    }
    const livestock = await Livestock.find(query).sort({ createdAt: -1 }).lean();
    const todayLocal = getTodayIsoKolkata();
    const todayStart = new Date(`${todayLocal}T00:00:00.000Z`);
    const todayEnd = new Date(`${todayLocal}T23:59:59.999Z`);
    const animalIds = livestock.map((d) => d._id);
    const todayLogs = animalIds.length
      ? await MilkLog.find({
          user: req.user.id,
          livestock: { $in: animalIds },
          $or: [
            { recordingDate: todayLocal },
            { recordingDate: null, date: { $gte: todayStart, $lte: todayEnd } },
          ],
        }).lean()
      : [];
    const todayMilkMap = new Map();
    for (const ml of todayLogs) {
      const k = String(ml.livestock);
      const prev = todayMilkMap.get(k) || 0;
      todayMilkMap.set(k, Math.round((prev + Number(ml.yieldLiters || 0)) * 1000) / 1000);
    }

    const enriched = livestock.map((doc) => {
      const sp = String(doc.species || '').toLowerCase();
      const cat = String(doc.category || '').toLowerCase();
      const isCattle = sp === 'cattle' || ['cow', 'calf', 'bull'].includes(cat);
      const todayMilk = todayMilkMap.has(String(doc._id)) ? todayMilkMap.get(String(doc._id)) : null;
      return isCattle
        ? { ...doc, todayMilkLiters: todayMilk, classification: classifyCattle(doc) }
        : { ...doc, todayMilkLiters: todayMilk };
    });
    res.json(enriched);
  } catch (error) {
    console.error('Error fetching livestock:', error);
    res.status(500).json({ message: 'Server error while fetching livestock' });
  }
});

// GET /api/livestock/feed-catalogue - Validated F1 Tamil Nadu feed catalogue + farm-scoped inventory availability
router.get('/feed-catalogue', auth, async (req, res) => {
  try {
    const catalogue = loadFeedCatalogue();
    const cleanFarmId = req.query.farmId ? String(req.query.farmId).trim() : null;
    const stockQuery = { user: req.user.id, isActive: { $ne: false } };
    if (cleanFarmId) {
      stockQuery.farmId = cleanFarmId;
    }
    const inventoryItems = await FeedStock.find(stockQuery).lean();
    const { allFeeds, availabilityById } = buildAvailableFeedMap(catalogue.feeds, inventoryItems, []);
    const feedsWithAvailability = allFeeds.map((f) => {
      const avail = availabilityById.get(f.id);
      return {
        ...f,
        availability: avail ? avail.availability : 'unknown',
        availableQuantity: avail ? avail.availableQuantity : null,
        purchasePricePerUnit: avail ? avail.purchasePricePerUnit : f.priceINRPerUnit,
      };
    });

    return res.json({
      version: catalogue.version,
      region: catalogue.region,
      sources: catalogue.sources,
      feeds: feedsWithAvailability,
    });
  } catch (error) {
    if (error.code === 'FEED_CATALOGUE_MISSING') {
      return res.status(503).json({ code: error.code, message: error.message });
    }
    console.error('Error loading feed catalogue:', error);
    return res.status(500).json({ message: 'Server error while loading feed catalogue' });
  }
});

// GET /api/livestock/:id/feed-recommendation - Deterministic F3 feed recommendation
router.get('/:id/feed-recommendation', auth, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ message: 'Animal not found' });
    }
    const query = { _id: req.params.id, user: req.user.id };
    if (req.query.farmId) {
      query.farmId = String(req.query.farmId).trim();
    }
    const animal = await Livestock.findOne(query).lean();
    if (!animal) {
      return res.status(404).json({ message: 'Animal not found' });
    }

    const [classification, inventoryItems, hasApprovedFeedPlan] = await Promise.all([
      buildAnimalClassification(animal, req.user.id),
      FeedStock.find({ user: req.user.id, isActive: { $ne: false } }).lean(),
      FeedPlanOverride.exists({ user: req.user.id, livestock: animal._id }),
    ]);

    const mode = req.query.mode ? String(req.query.mode) : 'available_feed';
    const recommendation = generateFeedRecommendation({
      animal,
      classification,
      mode,
      inventoryItems,
      hasApprovedFeedPlan: Boolean(hasApprovedFeedPlan),
    });

    return res.json({
      classification,
      recommendation,
    });
  } catch (error) {
    if (error.code === 'FEED_CATALOGUE_MISSING') {
      return res.status(503).json({ code: error.code, message: error.message });
    }
    console.error('Error generating feed recommendation:', error);
    return res.status(500).json({ message: 'Server error while generating feed recommendation' });
  }
});

// POST /api/livestock/:id/feed-recommendation/preview - Non-persisting preview with farmer feeds & quantities
router.post('/:id/feed-recommendation/preview', auth, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ message: 'Animal not found' });
    }
    const query = { _id: req.params.id, user: req.user.id };
    if (req.body?.farmId) {
      query.farmId = String(req.body.farmId).trim();
    }
    const animal = await Livestock.findOne(query).lean();
    if (!animal) {
      return res.status(404).json({ message: 'Animal not found' });
    }

    const [classification, inventoryItems, hasApprovedFeedPlan] = await Promise.all([
      buildAnimalClassification(animal, req.user.id),
      FeedStock.find({ user: req.user.id, isActive: { $ne: false } }).lean(),
      FeedPlanOverride.exists({ user: req.user.id, livestock: animal._id }),
    ]);

    const { mode = 'available_feed', availableFeeds = [], farmerQuantities = [] } = req.body || {};
    const recommendation = generateFeedRecommendation({
      animal,
      classification,
      mode,
      availableFeeds: Array.isArray(availableFeeds) ? availableFeeds : [],
      inventoryItems,
      farmerQuantities: Array.isArray(farmerQuantities) ? farmerQuantities : [],
      hasApprovedFeedPlan: Boolean(hasApprovedFeedPlan),
    });

    return res.json({
      classification,
      recommendation,
    });
  } catch (error) {
    if (error.code === 'FEED_CATALOGUE_MISSING') {
      return res.status(503).json({ code: error.code, message: error.message });
    }
    console.error('Error previewing feed recommendation:', error);
    return res.status(500).json({ message: 'Server error while previewing feed recommendation' });
  }
});

// POST /api/livestock/care-tasks/reconcile - Reconcile automatic cattle care tasks for a farm
router.post('/care-tasks/reconcile', auth, async (req, res) => {
  try {
    const cleanFarmId = String(req.body?.farmId || req.query?.farmId || '').trim();
    if (!cleanFarmId) {
      return res.status(400).json({ code: 'FARM_REQUIRED', message: 'farmId is required.' });
    }
    const farm = await FarmPlot.findOne({
      farmId: cleanFarmId,
      userId: req.user.id,
      cultivationStatus: { $ne: 'archived' },
    }).lean();
    if (!farm) {
      return res.status(404).json({ code: 'FARM_NOT_FOUND', message: 'Farm not found.' });
    }
    const result = await reconcileCattleCareTasksForFarm({ userId: req.user.id, farm });
    return res.json({ success: true, ...result });
  } catch (error) {
    console.error('Error reconciling cattle care tasks:', error);
    return res.status(500).json({ message: 'Server error while reconciling cattle care tasks' });
  }
});

const ALLOWED_FARMER_ROUTINE_IDS = new Set([
  'care_adult_feeding_routine',
  'care_morning_milk_recording',
  'care_evening_milk_recording',
]);
const ALLOWED_VET_REMINDER_IDS = new Set([
  'care_farmer_vaccination_followup',
  'care_farmer_deworming_followup',
  'care_veterinary_appointment_reminder',
  'care_confirmed_treatment_followup',
]);

// GET /api/livestock/:id/care-summary - Complete cattle summary (profile, today tasks, routines, vet reminders, history)
router.get('/:id/care-summary', auth, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ message: 'Animal not found' });
    }
    const animal = await Livestock.findOne({ _id: req.params.id, user: req.user.id }).lean();
    if (!animal) {
      return res.status(404).json({ message: 'Animal not found' });
    }

    const TaskModel = require('../models/Task');
    const { getLocalDateIso } = require('../services/livestock/cattleCareTaskService');
    const todayIso = getLocalDateIso(new Date(), 'Asia/Kolkata');

    const [classification, activePlan, animalTasks] = await Promise.all([
      buildAnimalClassification(animal, req.user.id),
      CattleFeedPlan.findOne({ ownerId: req.user.id, animalId: animal._id, status: 'active' })
        .select('_id')
        .lean(),
      TaskModel.find({
        user: req.user.id,
        animalId: animal._id,
        taskDomain: { $in: ['cattle_care', 'cattle_feeding'] },
      })
        .sort({ scheduledLocalDate: -1, createdAt: -1 })
        .limit(30)
        .lean(),
    ]);

    const configuredRoutines =
      animal.careRoutineConfig instanceof Map
        ? Object.fromEntries(animal.careRoutineConfig.entries())
        : { ...(animal.careRoutineConfig || {}) };

    const careProfile = buildCattleCareProfile(animal, {
      classification,
      configuredRoutines,
      hasActiveFeedPlan: Boolean(activePlan),
    });

    const todayTasks = animalTasks.filter(
      (t) => t.scheduledLocalDate === todayIso && t.status !== 'cancelled'
    );
    const todayPendingTasks = todayTasks.filter((t) => t.status !== 'done' && t.status !== 'skipped');
    const todayCompletedTasks = todayTasks.filter((t) => t.status === 'done');
    const historyTasks = animalTasks.filter(
      (t) => t.status === 'done' || t.status === 'skipped' || t.scheduledLocalDate < todayIso
    );

    const vetReminders = Array.isArray(animal.veterinaryReminders)
      ? animal.veterinaryReminders.filter((r) => r.status !== 'cancelled' && r.status !== 'superseded')
      : [];

    return res.json({
      animal: {
        _id: animal._id,
        name: animal.name,
        tagId: animal.tagId,
        earTag: animal.earTag,
        cattleStage: animal.cattleStage,
        sex: animal.sex,
        isArchived: Boolean(animal.isArchived),
      },
      classification,
      careProfile,
      configuredRoutines,
      veterinaryReminders: vetReminders,
      todayPendingTasks,
      todayCompletedTasks,
      historyTasks,
      completionPercent:
        todayTasks.length > 0
          ? Math.round((todayCompletedTasks.length / todayTasks.length) * 100)
          : null,
    });
  } catch (error) {
    console.error('Error fetching cattle care summary:', error);
    return res.status(500).json({ message: 'Server error while fetching cattle care summary' });
  }
});

// PATCH /api/livestock/:id/care-routines - Update farmer-configured routines & documented vet reminders
router.patch('/:id/care-routines', auth, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ message: 'Animal not found' });
    }
    const animal = await Livestock.findOne({ _id: req.params.id, user: req.user.id });
    if (!animal) {
      return res.status(404).json({ message: 'Animal not found' });
    }

    const { configuredRoutines, veterinaryReminder, cancelVeterinaryReminderId } = req.body || {};
    if (configuredRoutines && typeof configuredRoutines === 'object') {
      const current = animal.careRoutineConfig instanceof Map
        ? Object.fromEntries(animal.careRoutineConfig.entries())
        : { ...(animal.careRoutineConfig || {}) };
      for (const [k, v] of Object.entries(configuredRoutines)) {
        if (!ALLOWED_FARMER_ROUTINE_IDS.has(String(k))) {
          return res.status(400).json({
            code: 'INVALID_ROUTINE_TEMPLATE',
            message: `Routine '${k}' cannot be configured as a farmer recurring routine.`,
          });
        }
        current[String(k)] = Boolean(v);
      }
      animal.careRoutineConfig = current;
    }

    if (cancelVeterinaryReminderId) {
      const target = (animal.veterinaryReminders || []).find(
        (r) => r.reminderId === String(cancelVeterinaryReminderId) || String(r._id) === String(cancelVeterinaryReminderId)
      );
      if (target) {
        target.status = 'cancelled';
        target.cancelledAt = new Date();
      }
    }

    if (veterinaryReminder && typeof veterinaryReminder === 'object') {
      const { templateId, confirmedBy, scheduledDate, notes } = veterinaryReminder;
      if (!ALLOWED_VET_REMINDER_IDS.has(String(templateId || '').trim())) {
        return res.status(400).json({
          code: 'INVALID_VET_REMINDER_TEMPLATE',
          message: 'Invalid veterinary reminder template.',
        });
      }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(String(scheduledDate || '').trim())) {
        return res.status(400).json({
          code: 'INVALID_REMINDER_DATE',
          message: 'Veterinary reminder requires a valid YYYY-MM-DD scheduledDate.',
        });
      }
      if (!String(confirmedBy || '').trim() && !String(notes || '').trim()) {
        return res.status(400).json({
          code: 'VET_CONFIRMATION_REQUIRED',
          message: 'Veterinary reminder requires documented confirmation or notes.',
        });
      }
      animal.veterinaryReminders.push({
        templateId: String(templateId).trim(),
        confirmedBy: String(confirmedBy || '').trim(),
        scheduledDate: String(scheduledDate).trim(),
        notes: String(notes || '').trim(),
        sourceClassification: 'farmer_reported_veterinary_instruction',
        status: 'active',
      });
    }

    await animal.save();

    let reconcileResult = null;
    if (animal.farmId) {
      const farm = await FarmPlot.findOne({ farmId: animal.farmId, userId: req.user.id }).lean();
      if (farm) {
        reconcileResult = await reconcileCattleCareTasksForAnimal({
          userId: req.user.id,
          farm,
          animal: animal.toObject(),
        });
      }
    }

    return res.json({ animal, reconcileResult });
  } catch (error) {
    console.error('Error updating care routines:', error);
    return res.status(500).json({ message: 'Server error while updating care routines' });
  }
});

// POST /api/livestock/:id/archive - Archive cattle and cancel obsolete pending tasks
router.post('/:id/archive', auth, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ message: 'Animal not found' });
    }
    const animal = await Livestock.findOne({ _id: req.params.id, user: req.user.id });
    if (!animal) {
      return res.status(404).json({ message: 'Animal not found' });
    }

    animal.isArchived = true;
    animal.archivedAt = new Date();
    await animal.save();

    let reconcileResult = null;
    if (animal.farmId) {
      const farm = await FarmPlot.findOne({ farmId: animal.farmId, userId: req.user.id }).lean();
      if (farm) {
        reconcileResult = await reconcileCattleCareTasksForAnimal({
          userId: req.user.id,
          farm,
          animal: animal.toObject(),
        });
      }
    }

    return res.json({ animal, reconcileResult });
  } catch (error) {
    console.error('Error archiving cattle:', error);
    return res.status(500).json({ message: 'Server error while archiving cattle' });
  }
});

// GET /api/livestock/care-profiles?farmId=... - Automatic care profiles for all cattle in a farm
router.get('/care-profiles', auth, async (req, res) => {
  try {
    const cleanFarmId = String(req.query.farmId || '').trim();
    if (!cleanFarmId) {
      return res.status(400).json({ code: 'FARM_REQUIRED', message: 'farmId is required.' });
    }
    const farm = await FarmPlot.findOne({
      farmId: cleanFarmId,
      userId: req.user.id,
      cultivationStatus: { $ne: 'archived' },
    }).lean();
    if (!farm) {
      return res.status(404).json({ code: 'FARM_NOT_FOUND', message: 'Farm not found.' });
    }

    const animals = await Livestock.find({
      user: req.user.id,
      farmId: cleanFarmId,
      $or: [{ species: 'Cattle' }, { category: { $in: ['Cow', 'Calf', 'Bull'] } }],
    })
      .sort({ createdAt: -1 })
      .lean();

    const activePlans = await CattleFeedPlan.find({
      ownerId: req.user.id,
      farmId: cleanFarmId,
      status: 'active',
    })
      .select('animalId')
      .lean();
    const activeSet = new Set(activePlans.map((p) => String(p.animalId)));

    const careProfiles = animals.map((animal) =>
      buildCattleCareProfile(animal, {
        hasActiveFeedPlan: activeSet.has(String(animal._id)),
      })
    );

    return res.json({ farmId: cleanFarmId, careProfiles });
  } catch (error) {
    console.error('Error building farm care profiles:', error);
    return res.status(500).json({ message: 'Server error while building care profiles' });
  }
});

// GET /api/livestock/:id/care-profile - Automatic care profile for an individual animal
router.get('/:id/care-profile', auth, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ message: 'Animal not found' });
    }
    const query = { _id: req.params.id, user: req.user.id };
    if (req.query.farmId) {
      query.farmId = String(req.query.farmId).trim();
    }
    const animal = await Livestock.findOne(query).lean();
    if (!animal) {
      return res.status(404).json({ message: 'Animal not found' });
    }

    const [classification, activePlan] = await Promise.all([
      buildAnimalClassification(animal, req.user.id),
      CattleFeedPlan.findOne({
        ownerId: req.user.id,
        animalId: animal._id,
        status: 'active',
      })
        .select('_id')
        .lean(),
    ]);

    const careProfile = buildCattleCareProfile(animal, {
      classification,
      hasActiveFeedPlan: Boolean(activePlan),
    });

    return res.json({ classification, careProfile });
  } catch (error) {
    console.error('Error building cattle care profile:', error);
    return res.status(500).json({ message: 'Server error while building cattle care profile' });
  }
});

// GET /api/livestock/feed-plans/summary?farmId=... - Combined read-only farm feed requirements
router.get('/feed-plans/summary', auth, async (req, res) => {
  try {
    const cleanFarmId = String(req.query.farmId || '').trim();
    if (!cleanFarmId) {
      return res.status(400).json({ code: 'FARM_REQUIRED', message: 'farmId is required.' });
    }
    const farm = await FarmPlot.findOne({
      farmId: cleanFarmId,
      userId: req.user.id,
      cultivationStatus: { $ne: 'archived' },
    }).lean();
    if (!farm) {
      return res.status(404).json({ code: 'FARM_NOT_FOUND', message: 'Farm not found.' });
    }

    const animals = await Livestock.find({
      user: req.user.id,
      farmId: cleanFarmId,
      $or: [{ species: 'Cattle' }, { category: { $in: ['Cow', 'Calf', 'Bull'] } }],
    }).lean();

    const summary = await getFarmFeedRequirements({
      ownerId: req.user.id,
      farmId: cleanFarmId,
      animals,
    });
    return res.json(summary);
  } catch (error) {
    console.error('Error fetching farm feed plan summary:', error);
    return res.status(500).json({ message: 'Server error while fetching feed plan summary' });
  }
});

// GET /api/livestock/:id/feed-plans - List all versions for an animal
router.get('/:id/feed-plans', auth, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ message: 'Animal not found' });
    }
    const animal = await Livestock.findOne({ _id: req.params.id, user: req.user.id }).lean();
    if (!animal) {
      return res.status(404).json({ message: 'Animal not found' });
    }
    const plans = await getFeedPlanHistory({ ownerId: req.user.id, animalId: animal._id });
    return res.json({ plans });
  } catch (error) {
    console.error('Error fetching feed plans:', error);
    return res.status(500).json({ message: 'Server error while fetching feed plans' });
  }
});

// GET /api/livestock/:id/feed-plans/active - Get current effective active/scheduled plan
router.get('/:id/feed-plans/active', auth, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ message: 'Animal not found' });
    }
    const animal = await Livestock.findOne({ _id: req.params.id, user: req.user.id }).lean();
    if (!animal) {
      return res.status(404).json({ message: 'Animal not found' });
    }
    const plan = await getEffectiveFeedPlan({ ownerId: req.user.id, animalId: animal._id });
    return res.json({ plan });
  } catch (error) {
    console.error('Error fetching active feed plan:', error);
    return res.status(500).json({ message: 'Server error while fetching active feed plan' });
  }
});

// POST /api/livestock/:id/feed-plans - Create a draft or active feed plan
router.post('/:id/feed-plans', auth, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ message: 'Animal not found' });
    }
    const animal = await Livestock.findOne({ _id: req.params.id, user: req.user.id }).lean();
    if (!animal) {
      return res.status(404).json({ message: 'Animal not found' });
    }
    const farmId = String(req.body?.farmId || animal.farmId || '').trim();
    if (!farmId || (animal.farmId && String(animal.farmId) !== farmId)) {
      return res.status(404).json({ code: 'FARM_NOT_FOUND', message: 'Farm mismatch for animal.' });
    }

    const { plan, idempotentHit } = await createFeedPlan({
      ownerId: req.user.id,
      farmId,
      animal,
      payload: req.body || {},
    });
    return res.status(idempotentHit ? 200 : 201).json({ plan, idempotentHit });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ code: error.code, message: error.message, errors: error.errors });
    }
    console.error('Error creating feed plan:', error);
    return res.status(500).json({ message: 'Server error while creating feed plan' });
  }
});

// PATCH /api/livestock/:id/feed-plans/:planId - Edit draft or create revision from active plan
router.patch('/:id/feed-plans/:planId', auth, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ message: 'Animal not found' });
    }
    const animal = await Livestock.findOne({ _id: req.params.id, user: req.user.id }).lean();
    if (!animal) {
      return res.status(404).json({ message: 'Animal not found' });
    }
    const plan = await createPlanRevision({
      ownerId: req.user.id,
      animal,
      planId: req.params.planId,
      updates: req.body || {},
      expectedVersion: req.body?.expectedVersion,
    });
    return res.json({ plan });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ code: error.code, message: error.message, errors: error.errors });
    }
    console.error('Error updating feed plan:', error);
    return res.status(500).json({ message: 'Server error while updating feed plan' });
  }
});

// POST /api/livestock/:id/feed-plans/:planId/activate
router.post('/:id/feed-plans/:planId/activate', auth, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ message: 'Animal not found' });
    }
    const animal = await Livestock.findOne({ _id: req.params.id, user: req.user.id }).lean();
    if (!animal) {
      return res.status(404).json({ message: 'Animal not found' });
    }
    const plan = await activateFeedPlan({
      ownerId: req.user.id,
      animal,
      planId: req.params.planId,
      expectedVersion: req.body?.expectedVersion,
    });
    return res.json({ plan });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ code: error.code, message: error.message, errors: error.errors });
    }
    console.error('Error activating feed plan:', error);
    return res.status(500).json({ message: 'Server error while activating feed plan' });
  }
});

// POST /api/livestock/:id/feed-plans/:planId/pause
router.post('/:id/feed-plans/:planId/pause', auth, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ message: 'Animal not found' });
    }
    const animal = await Livestock.findOne({ _id: req.params.id, user: req.user.id }).lean();
    if (!animal) {
      return res.status(404).json({ message: 'Animal not found' });
    }
    const plan = await pauseFeedPlan({
      ownerId: req.user.id,
      animalId: animal._id,
      planId: req.params.planId,
    });
    return res.json({ plan });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ code: error.code, message: error.message });
    }
    console.error('Error pausing feed plan:', error);
    return res.status(500).json({ message: 'Server error while pausing feed plan' });
  }
});

// POST /api/livestock/:id/feed-plans/:planId/resume
router.post('/:id/feed-plans/:planId/resume', auth, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ message: 'Animal not found' });
    }
    const animal = await Livestock.findOne({ _id: req.params.id, user: req.user.id }).lean();
    if (!animal) {
      return res.status(404).json({ message: 'Animal not found' });
    }
    const plan = await resumeFeedPlan({
      ownerId: req.user.id,
      animal,
      planId: req.params.planId,
    });
    return res.json({ plan });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ code: error.code, message: error.message, errors: error.errors });
    }
    console.error('Error resuming feed plan:', error);
    return res.status(500).json({ message: 'Server error while resuming feed plan' });
  }
});

// POST /api/livestock/:id/feed-plans/:planId/copy
router.post('/:id/feed-plans/:planId/copy', auth, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ message: 'Animal not found' });
    }
    const sourceAnimal = await Livestock.findOne({ _id: req.params.id, user: req.user.id }).lean();
    if (!sourceAnimal) {
      return res.status(404).json({ message: 'Source animal not found' });
    }
    const sourcePlan = await CattleFeedPlan.findOne({
      ownerId: req.user.id,
      animalId: sourceAnimal._id,
      planId: req.params.planId,
    }).lean();
    if (!sourcePlan) {
      return res.status(404).json({ code: 'PLAN_NOT_FOUND', message: 'Source feed plan not found' });
    }

    const targetAnimalId = String(req.body?.targetAnimalId || '').trim();
    if (!mongoose.Types.ObjectId.isValid(targetAnimalId)) {
      return res.status(400).json({ code: 'INVALID_TARGET_ANIMAL', message: 'Valid targetAnimalId is required.' });
    }
    const targetAnimal = await Livestock.findOne({
      _id: targetAnimalId,
      user: req.user.id,
      farmId: sourceAnimal.farmId,
    }).lean();
    if (!targetAnimal) {
      return res.status(404).json({ code: 'TARGET_ANIMAL_NOT_FOUND', message: 'Target animal not found in this farm.' });
    }

    const copiedPlan = await copyFeedPlan({
      ownerId: req.user.id,
      sourcePlan,
      targetAnimal,
    });
    return res.status(201).json({ plan: copiedPlan });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ code: error.code, message: error.message });
    }
    console.error('Error copying feed plan:', error);
    return res.status(500).json({ message: 'Server error while copying feed plan' });
  }
});

// GET /api/livestock/dashboard/stats - Get fleet-style dashboard statistics
router.get('/dashboard/stats', auth, async (req, res) => {
  try {
    const userId = req.user.id;
    const allLivestock = await Livestock.find({ user: userId });
    
    const totalAnimals = allLivestock.length;
    const milkingCows = allLivestock.filter(a => a.status === 'Milking').length;
    const pregnantCows = allLivestock.filter(a => a.status === 'Pregnant').length;
    const poultryFlocks = allLivestock.filter(a => a.species === 'Poultry').length;

    // Get upcoming alerts from Breeding Records
    const today = new Date();
    const nextWeek = new Date(today);
    nextWeek.setDate(today.getDate() + 7);
    
    // For medical alerts (drying off / vitamins)
    const nextMonth = new Date(today);
    nextMonth.setDate(today.getDate() + 30);
    const twoMonths = new Date(today);
    twoMonths.setDate(today.getDate() + 60);

    // Find cows due for delivery soon (next 7 days)
    const upcomingDeliveries = await BreedingRecord.find({
      user: userId,
      expectedDeliveryDate: { $gte: today, $lte: nextWeek },
      outcome: { $in: ['Pending', 'Confirmed Pregnant'] }
    }).populate('livestock', 'tagId');

    // Find cows due for next heat cycle (needs AI)
    const dueForHeat = await BreedingRecord.find({
      user: userId,
      nextHeatPredictionDate: { $gte: today, $lte: nextWeek }
    }).populate('livestock', 'tagId');

    // Medical Alerts: Drying off (2 months before delivery) or pre-delivery vitamins (1 month before)
    const medicalAlerts = await BreedingRecord.find({
      user: userId,
      expectedDeliveryDate: { $gte: today, $lte: twoMonths },
      outcome: { $in: ['Pending', 'Confirmed Pregnant'] }
    }).populate('livestock', 'tagId');

    res.json({
      metrics: {
        totalAnimals,
        milkingCows,
        pregnantCows,
        poultryFlocks
      },
      alerts: {
        deliveries: upcomingDeliveries,
        heatChecks: dueForHeat,
        medical: medicalAlerts
      }
    });
  } catch (error) {
    console.error('Error fetching livestock stats:', error);
    res.status(500).json({ message: 'Server error while fetching stats' });
  }
});

// POST /api/livestock/cows - Adaptive cattle registration (newborn_calf, growing_calf, adult_cow)
router.post('/cows', auth, async (req, res) => {
  try {
    const {
      farmId,
      cowId,
      idempotencyKey,
      cattleStage = 'adult_cow',
      sex,
      name,
      earTag,
      motherCowId,
      birthWeight,
      currentWeight,
      breedOption = 'not_sure',
      customBreed,
      ageInputType = 'unknown',
      birthDate,
      approxAgeYears,
      approxAgeMonths,
      lactationStatus = 'not_sure',
      baselineMorningMilkLiters,
      baselineEveningMilkLiters,
      breedingSummary = {},
      healthSummary = {},
    } = req.body || {};

    const cleanName = String(name || '').trim();
    if (!cleanName) {
      return res.status(400).json({ code: 'NAME_REQUIRED', message: 'Animal name or identification label is required.' });
    }

    const cleanFarmId = String(farmId || '').trim();
    if (!cleanFarmId) {
      return res.status(400).json({ code: 'FARM_REQUIRED', message: 'Farm selection is required.' });
    }

    const farm = await FarmPlot.findOne({
      farmId: cleanFarmId,
      userId: req.user.id,
      cultivationStatus: { $ne: 'archived' },
    }).lean();
    if (!farm) {
      return res.status(404).json({ code: 'FARM_NOT_FOUND', message: 'Selected farm not found for this user.' });
    }

    const validStage = ['newborn_calf', 'growing_calf', 'adult_cow'].includes(cattleStage)
      ? cattleStage
      : 'adult_cow';
    const validSex =
      validStage === 'adult_cow'
        ? 'female'
        : ['female', 'male', 'unknown'].includes(sex)
        ? sex
        : 'unknown';

    const cleanIdempotency = idempotencyKey ? String(idempotencyKey).trim() : '';
    if (cleanIdempotency) {
      const existingIdem = await Livestock.findOne({
        user: req.user.id,
        idempotencyKey: cleanIdempotency,
      });
      if (existingIdem) {
        return res.status(200).json(existingIdem);
      }
    }

    const cleanEarTag = earTag ? String(earTag).trim() : '';
    if (cleanEarTag) {
      const dupTag = await Livestock.findOne({
        user: req.user.id,
        $or: [{ earTag: cleanEarTag }, { tagId: cleanEarTag }],
      }).lean();
      if (dupTag) {
        return res.status(409).json({
          code: 'DUPLICATE_EAR_TAG',
          message: 'An animal with this Ear Tag already exists in your records.',
        });
      }
    }

    let cleanMotherCowId = null;
    if (validStage === 'newborn_calf' && motherCowId) {
      const motherDoc = await Livestock.findOne({
        user: req.user.id,
        farmId: cleanFarmId,
        $or: [{ cowId: String(motherCowId).trim() }, { _id: mongoose.Types.ObjectId.isValid(motherCowId) ? motherCowId : null }],
      }).lean();
      if (motherDoc) {
        cleanMotherCowId = motherDoc.cowId || String(motherDoc._id);
      }
    }

    let parsedBirthDate = null;
    if ((ageInputType === 'dob' || validStage === 'newborn_calf') && birthDate) {
      const dt = new Date(birthDate);
      const endOfToday = new Date();
      endOfToday.setUTCHours(23, 59, 59, 999);
      if (Number.isNaN(dt.getTime()) || dt > endOfToday) {
        return res.status(400).json({
          code: 'INVALID_BIRTH_DATE',
          message: 'Birth date cannot be invalid or in the future.',
        });
      }
      parsedBirthDate = dt;
    }

    let cleanYears = null;
    let cleanMonths = null;
    if (ageInputType === 'approx') {
      if (approxAgeYears !== null && approxAgeYears !== undefined && approxAgeYears !== '') {
        const y = Number(approxAgeYears);
        if (!Number.isFinite(y) || y < 0 || y > 40) {
          return res.status(400).json({ code: 'INVALID_AGE', message: 'Approximate years must be between 0 and 40.' });
        }
        cleanYears = Math.floor(y);
      }
      if (approxAgeMonths !== null && approxAgeMonths !== undefined && approxAgeMonths !== '') {
        const m = Number(approxAgeMonths);
        if (!Number.isFinite(m) || m < 0 || m > 11) {
          return res.status(400).json({ code: 'INVALID_AGE', message: 'Approximate months must be between 0 and 11.' });
        }
        cleanMonths = Math.floor(m);
      }
    }

    let cleanBirthWeight = null;
    if (birthWeight !== null && birthWeight !== undefined && birthWeight !== '') {
      const bw = Number(birthWeight);
      if (!Number.isFinite(bw) || bw <= 0 || bw > 150) {
        return res.status(400).json({ code: 'INVALID_WEIGHT', message: 'Birth weight must be a positive number.' });
      }
      cleanBirthWeight = Math.round(bw * 100) / 100;
    }

    let cleanCurrentWeight = null;
    if (currentWeight !== null && currentWeight !== undefined && currentWeight !== '') {
      const cw = Number(currentWeight);
      if (!Number.isFinite(cw) || cw <= 0 || cw > 1500) {
        return res.status(400).json({ code: 'INVALID_WEIGHT', message: 'Current weight must be a positive number.' });
      }
      cleanCurrentWeight = Math.round(cw * 100) / 100;
    }

    const isAdultFemale = validStage === 'adult_cow' && validSex === 'female';
    const validLactation =
      isAdultFemale && ['lactating', 'dry', 'heifer', 'not_sure'].includes(lactationStatus)
        ? lactationStatus
        : 'not_sure';

    let morningMilk = null;
    let eveningMilk = null;
    if (isAdultFemale && validLactation === 'lactating') {
      if (baselineMorningMilkLiters !== null && baselineMorningMilkLiters !== undefined && baselineMorningMilkLiters !== '') {
        const m = Number(baselineMorningMilkLiters);
        if (!Number.isFinite(m) || m < 0) {
          return res.status(400).json({ code: 'INVALID_MILK_QUANTITY', message: 'Morning milk quantity must be non-negative.' });
        }
        morningMilk = Math.round(m * 100) / 100;
      }
      if (baselineEveningMilkLiters !== null && baselineEveningMilkLiters !== undefined && baselineEveningMilkLiters !== '') {
        const e = Number(baselineEveningMilkLiters);
        if (!Number.isFinite(e) || e < 0) {
          return res.status(400).json({ code: 'INVALID_MILK_QUANTITY', message: 'Evening milk quantity must be non-negative.' });
        }
        eveningMilk = Math.round(e * 100) / 100;
      }
    }

    const stableCowId = cowId ? String(cowId).trim() : `cow_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const mappedCategory = validStage === 'adult_cow' ? 'Cow' : 'Calf';
    const mappedLifeStage =
      validStage === 'newborn_calf'
        ? 'Calf'
        : validStage === 'growing_calf'
        ? validSex === 'male'
          ? 'Growing Bull'
          : 'Growing Heifer'
        : 'Adult';
    const mappedStatus =
      validStage === 'adult_cow'
        ? validLactation === 'lactating'
          ? 'Milking'
          : validLactation === 'dry'
          ? 'Dry'
          : validLactation === 'heifer'
          ? 'Heifer'
          : 'Growing'
        : 'Growing';

    const breedDisplay =
      breedOption === 'other' && customBreed
        ? String(customBreed).trim()
        : String(breedOption || 'not_sure');

    const newCow = new Livestock({
      user: req.user.id,
      farmId: cleanFarmId,
      cowId: stableCowId,
      idempotencyKey: cleanIdempotency || undefined,
      name: cleanName,
      earTag: cleanEarTag || null,
      tagId: cleanEarTag || stableCowId,
      species: 'Cattle',
      trackingType: 'Individual',
      category: mappedCategory,
      cattleStage: validStage,
      sex: validSex,
      gender: validSex === 'male' ? 'Male' : validSex === 'female' ? 'Female' : 'Mixed',
      motherCowId: cleanMotherCowId,
      birthWeight: cleanBirthWeight,
      currentWeight: cleanCurrentWeight,
      breed: breedDisplay,
      breedOption: String(breedOption || 'not_sure'),
      ageInputType: parsedBirthDate ? 'dob' : ageInputType,
      birthDate: parsedBirthDate,
      approxAgeYears: cleanYears,
      approxAgeMonths: cleanMonths,
      status: mappedStatus,
      lactationStatus: validLactation,
      baselineMorningMilkLiters: morningMilk,
      baselineEveningMilkLiters: eveningMilk,
      breedingSummary: isAdultFemale
        ? {
            pregnancyStatus: ['confirmed_pregnant', 'not_pregnant', 'not_sure', 'not_recorded'].includes(breedingSummary.pregnancyStatus)
              ? breedingSummary.pregnancyStatus
              : 'not_recorded',
            lastCalvingDate: breedingSummary.lastCalvingDate ? String(breedingSummary.lastCalvingDate).trim() : null,
            previousCalvingsCount:
              breedingSummary.previousCalvingsCount !== null &&
              breedingSummary.previousCalvingsCount !== undefined &&
              breedingSummary.previousCalvingsCount !== ''
                ? Math.max(0, Math.floor(Number(breedingSummary.previousCalvingsCount)))
                : null,
            lastInseminationDate: breedingSummary.lastInseminationDate ? String(breedingSummary.lastInseminationDate).trim() : null,
          }
        : {
            pregnancyStatus: 'not_recorded',
            lastCalvingDate: null,
            previousCalvingsCount: null,
            lastInseminationDate: null,
          },
      healthSummary: {
        farmerReportedStatus: healthSummary.farmerReportedStatus
          ? String(healthSummary.farmerReportedStatus).trim()
          : 'not_recorded',
        knownConcerns: healthSummary.knownConcerns ? String(healthSummary.knownConcerns).trim() : null,
        previousVaccination: healthSummary.previousVaccination ? String(healthSummary.previousVaccination).trim() : null,
        ongoingTreatment: healthSummary.ongoingTreatment ? String(healthSummary.ongoingTreatment).trim() : null,
      },
      lifeStage: mappedLifeStage,
    });

    newCow.classificationSnapshot = toClassificationSnapshot(classifyCattle(newCow.toObject()));
    const saved = await newCow.save();
    try {
      await reconcileCattleCareTasksForAnimal({ userId: req.user.id, farm, animal: saved.toObject() });
    } catch (e) {
      console.error('Non-fatal cow registration task reconcile error:', e?.message || e);
    }
    return res.status(201).json(saved);
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        code: 'DUPLICATE_EAR_TAG',
        message: 'An animal with this Ear Tag or ID already exists.',
      });
    }
    console.error('Error registering cow:', error);
    return res.status(500).json({ message: 'Server error while registering cow' });
  }
});

// PATCH /api/livestock/cows/:id/life-stage - Progress life stage while preserving internal ID & history
router.patch('/cows/:id/life-stage', auth, async (req, res) => {
  try {
    const { cattleStage, sex, lactationStatus } = req.body || {};
    if (!['newborn_calf', 'growing_calf', 'adult_cow'].includes(cattleStage)) {
      return res.status(400).json({ code: 'INVALID_STAGE', message: 'Invalid cattleStage value.' });
    }

    const animal = await Livestock.findOne({ _id: req.params.id, user: req.user.id });
    if (!animal) {
      return res.status(404).json({ message: 'Animal not found' });
    }

    const effectiveSex = ['female', 'male', 'unknown'].includes(sex) ? sex : animal.sex || 'unknown';
    if (cattleStage === 'adult_cow' && effectiveSex === 'male') {
      animal.category = 'Bull';
      animal.lifeStage = 'Adult';
      animal.lactationStatus = 'not_sure';
      animal.baselineMorningMilkLiters = null;
      animal.baselineEveningMilkLiters = null;
      animal.breedingSummary = {
        pregnancyStatus: 'not_recorded',
        lastCalvingDate: null,
        previousCalvingsCount: null,
        lastInseminationDate: null,
      };
    } else if (cattleStage === 'adult_cow') {
      animal.category = 'Cow';
      animal.lifeStage = 'Adult';
      if (['lactating', 'dry', 'heifer', 'not_sure'].includes(lactationStatus)) {
        animal.lactationStatus = lactationStatus;
      }
    } else if (cattleStage === 'growing_calf') {
      animal.category = 'Calf';
      animal.lifeStage = effectiveSex === 'male' ? 'Growing Bull' : 'Growing Heifer';
    } else {
      animal.category = 'Calf';
      animal.lifeStage = 'Calf';
    }

    const prevClassification = await buildAnimalClassification(animal, req.user.id);
    animal.cattleStage = cattleStage;
    animal.sex = effectiveSex;
    animal.gender = effectiveSex === 'male' ? 'Male' : effectiveSex === 'female' ? 'Female' : 'Mixed';

    const nextClassification = await buildAnimalClassification(animal, req.user.id);
    animal.classificationSnapshot = toClassificationSnapshot(nextClassification);

    await animal.save();
    await markPlanForReview({
      ownerId: req.user.id,
      animal,
      prevClassification,
      nextClassification,
    });
    if (animal.farmId) {
      const farm = await FarmPlot.findOne({ farmId: animal.farmId, userId: req.user.id }).lean();
      if (farm) {
        await reconcileCattleCareTasksForAnimal({ userId: req.user.id, farm, animal: animal.toObject() });
      }
    }
    return res.json(animal);
  } catch (error) {
    console.error('Error updating cattle life stage:', error);
    return res.status(500).json({ message: 'Server error while updating life stage' });
  }
});

// GET /api/livestock/:id/classification - Deterministic F2 cattle classification
router.get('/:id/classification', auth, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ message: 'Animal not found' });
    }
    const animal = await Livestock.findOne({ _id: req.params.id, user: req.user.id });
    if (!animal) {
      return res.status(404).json({ message: 'Animal not found' });
    }
    const classification = await buildAnimalClassification(animal, req.user.id);
    return res.json(classification);
  } catch (error) {
    console.error('Error classifying cattle:', error);
    return res.status(500).json({ message: 'Server error while classifying cattle' });
  }
});

// PATCH /api/livestock/:id/classification-inputs - Update physiological/lifecycle dimensions & detect changes
router.patch('/:id/classification-inputs', auth, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ message: 'Animal not found' });
    }
    const animal = await Livestock.findOne({ _id: req.params.id, user: req.user.id });
    if (!animal) {
      return res.status(404).json({ message: 'Animal not found' });
    }

    const prevClassification = await buildAnimalClassification(animal, req.user.id);
    const hasApprovedFeedPlan = Boolean(
      await FeedPlanOverride.exists({ user: req.user.id, livestock: animal._id })
    );

    const {
      cattleStage,
      sex,
      weaningStatus,
      malePurpose,
      lactationStatus,
      pregnancyStatus,
      birthDate,
      currentWeight,
      birthWeight,
      baselineMorningMilkLiters,
      baselineEveningMilkLiters,
      dietaryRestriction,
    } = req.body || {};

    if (birthDate !== undefined) {
      if (birthDate === null || birthDate === '') {
        animal.birthDate = null;
      } else {
        const dt = new Date(birthDate);
        const endOfToday = new Date();
        endOfToday.setUTCHours(23, 59, 59, 999);
        if (Number.isNaN(dt.getTime()) || dt > endOfToday) {
          return res.status(400).json({
            code: 'INVALID_BIRTH_DATE',
            message: 'Birth date cannot be invalid or in the future.',
          });
        }
        animal.birthDate = dt;
        animal.ageInputType = 'dob';
      }
    }

    if (cattleStage !== undefined && ['newborn_calf', 'growing_calf', 'adult_cow'].includes(cattleStage)) {
      animal.cattleStage = cattleStage;
      if (cattleStage === 'adult_cow') {
        animal.category = (sex || animal.sex) === 'male' ? 'Bull' : 'Cow';
        animal.lifeStage = 'Adult';
      } else {
        animal.category = 'Calf';
        animal.lifeStage =
          cattleStage === 'newborn_calf'
            ? 'Calf'
            : (sex || animal.sex) === 'male'
            ? 'Growing Bull'
            : 'Growing Heifer';
      }
    }

    if (sex !== undefined && ['female', 'male', 'unknown'].includes(sex)) {
      animal.sex = sex;
      animal.gender = sex === 'male' ? 'Male' : sex === 'female' ? 'Female' : 'Mixed';
    }

    if (
      weaningStatus !== undefined &&
      ['milk_dependent', 'weaning', 'weaned', 'not_applicable', 'unknown'].includes(weaningStatus)
    ) {
      animal.weaningStatus = weaningStatus;
    }

    if (
      malePurpose !== undefined &&
      ['growing', 'maintenance', 'breeding', 'agricultural_work', 'not_applicable', 'unknown'].includes(malePurpose)
    ) {
      animal.malePurpose = malePurpose;
    }

    if (lactationStatus !== undefined && ['lactating', 'dry', 'heifer', 'not_sure'].includes(lactationStatus)) {
      animal.lactationStatus = lactationStatus;
      if (lactationStatus === 'dry') {
        animal.status = 'Dry';
        animal.baselineMorningMilkLiters = null;
        animal.baselineEveningMilkLiters = null;
      } else if (lactationStatus === 'lactating') {
        animal.status = 'Milking';
      } else if (lactationStatus === 'heifer') {
        animal.status = 'Heifer';
      }
    }

    if (
      pregnancyStatus !== undefined &&
      ['confirmed_pregnant', 'not_pregnant', 'not_sure', 'not_recorded'].includes(pregnancyStatus)
    ) {
      animal.breedingSummary = {
        ...(animal.breedingSummary || {}),
        pregnancyStatus,
      };
    }

    if (currentWeight !== undefined) {
      if (currentWeight === null || currentWeight === '') {
        animal.currentWeight = null;
      } else {
        const cw = Number(currentWeight);
        if (!Number.isFinite(cw) || cw <= 0 || cw > 1500) {
          return res.status(400).json({ code: 'INVALID_WEIGHT', message: 'Current weight must be a positive number.' });
        }
        animal.currentWeight = Math.round(cw * 100) / 100;
      }
    }

    if (birthWeight !== undefined) {
      if (birthWeight === null || birthWeight === '') {
        animal.birthWeight = null;
      } else {
        const bw = Number(birthWeight);
        if (!Number.isFinite(bw) || bw <= 0 || bw > 150) {
          return res.status(400).json({ code: 'INVALID_WEIGHT', message: 'Birth weight must be a positive number.' });
        }
        animal.birthWeight = Math.round(bw * 100) / 100;
      }
    }

    if (baselineMorningMilkLiters !== undefined) {
      const m = baselineMorningMilkLiters === null ? null : Number(baselineMorningMilkLiters);
      if (m !== null && (!Number.isFinite(m) || m < 0)) {
        return res.status(400).json({ code: 'INVALID_MILK_QUANTITY', message: 'Milk yield must be non-negative.' });
      }
      animal.baselineMorningMilkLiters = m === null ? null : Math.round(m * 100) / 100;
    }

    if (baselineEveningMilkLiters !== undefined) {
      const e = baselineEveningMilkLiters === null ? null : Number(baselineEveningMilkLiters);
      if (e !== null && (!Number.isFinite(e) || e < 0)) {
        return res.status(400).json({ code: 'INVALID_MILK_QUANTITY', message: 'Milk yield must be non-negative.' });
      }
      animal.baselineEveningMilkLiters = e === null ? null : Math.round(e * 100) / 100;
    }

    if (dietaryRestriction && typeof dietaryRestriction === 'object') {
      const nextStatus = ['none_recorded', 'review_required', 'veterinary_restriction', 'unknown'].includes(
        dietaryRestriction.status
      )
        ? dietaryRestriction.status
        : animal.dietaryRestriction?.status || 'unknown';
      animal.dietaryRestriction = {
        status: nextStatus,
        note: dietaryRestriction.note !== undefined ? (dietaryRestriction.note ? String(dietaryRestriction.note).trim() : null) : animal.dietaryRestriction?.note || null,
      };
    }

    const nextClassification = await buildAnimalClassification(animal, req.user.id);
    const changeDetection = detectFeedProfileChanges(prevClassification, nextClassification, {
      hasApprovedFeedPlan,
    });
    animal.classificationSnapshot = toClassificationSnapshot(nextClassification);

    await animal.save();
    await markPlanForReview({
      ownerId: req.user.id,
      animal,
      prevClassification,
      nextClassification,
    });
    if (animal.farmId) {
      const farm = await FarmPlot.findOne({ farmId: animal.farmId, userId: req.user.id }).lean();
      if (farm) {
        await reconcileCattleCareTasksForAnimal({ userId: req.user.id, farm, animal: animal.toObject() });
      }
    }
    return res.json({ animal, classification: nextClassification, changeDetection });
  } catch (error) {
    console.error('Error updating cattle classification inputs:', error);
    return res.status(500).json({ message: 'Server error while updating cattle classification' });
  }
});

// POST /api/livestock - Add a new animal
router.post('/', auth, async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();
  
  try {
    const { 
      tagId, species, trackingType, flockSize, category, breed, birthDate, ageString, buyingPrice, 
      gender, status, weight, birthWeight, currentWeight, source, motherTagId, fatherTagId,
      expectedDeliveryDate, notes 
    } = req.body;
    
    // Auto-calculate life stage
    const lifeStage = calculateLifeStage(birthDate, gender);

    let mother = null;
    if (motherTagId && (source === 'Farm-born' || source === 'Farm-born (AI)')) {
      mother = await Livestock.findOne({ tagId: motherTagId, user: req.user.id }).session(session);
      if (!mother) {
        throw new Error('MOTHER_NOT_FOUND');
      }
    }

    const newAnimal = new Livestock({
      user: req.user.id,
      tagId, species, trackingType, flockSize, category, breed, birthDate, ageString, buyingPrice, 
      gender, status, weight, birthWeight, currentWeight, source, motherTagId, fatherTagId, lifeStage, notes
    });

    const savedAnimal = await newAnimal.save({ session });

    if (mother) {
      mother.status = 'Milking';
      await mother.save({ session });
      
      const dDate = new Date(birthDate || new Date());
      const nextHeat = new Date(dDate);
      nextHeat.setDate(dDate.getDate() + 45); // Predict heat in 45 days

      await BreedingRecord.findOneAndUpdate(
        { livestock: mother._id, user: req.user.id, outcome: { $in: ['Pending', 'Confirmed Pregnant'] } },
        { 
          outcome: 'Delivered Calf',
          actualDeliveryDate: dDate,
          nextHeatPredictionDate: nextHeat
        },
        { sort: { eventDate: -1 }, session }
      );
    }

    // If bought pregnant, instantly register a BreedingRecord so alerts track it!
    if (!mother && status === 'Pregnant' && expectedDeliveryDate) {
      const newRecord = new BreedingRecord({
        user: req.user.id,
        livestock: savedAnimal._id,
        eventType: 'Natural Mating', // Assumed for market-bought pregnant cows
        eventDate: new Date(), // Today
        expectedDeliveryDate: new Date(expectedDeliveryDate),
        outcome: 'Confirmed Pregnant',
        notes: 'Pre-pregnant market purchase'
      });
      await newRecord.save({ session });
    }

    await session.commitTransaction();
    res.status(201).json(savedAnimal);
  } catch (error) {
    await session.abortTransaction();
    if (error.message === 'MOTHER_NOT_FOUND') {
      return res.status(400).json({ message: 'Mother animal not found in your farm records.' });
    }
    if (error.code === 11000) {
      return res.status(400).json({ message: 'An animal with this Tag ID already exists.' });
    }
    console.error('Error adding livestock:', error);
    res.status(500).json({ message: 'Server error while adding livestock' });
  } finally {
    session.endSession();
  }
});

// PUT /api/livestock/:id - Update an animal's profile
router.put('/:id', auth, async (req, res) => {
  try {
    const { 
      tagId, species, trackingType, flockSize, category, breed, birthDate, ageString, buyingPrice, 
      gender, status, weight, birthWeight, currentWeight, source, motherTagId, fatherTagId,
      expectedDeliveryDate, notes 
    } = req.body;
    
    // Auto-calculate life stage
    const lifeStage = calculateLifeStage(birthDate, gender);

    const animal = await Livestock.findOne({ _id: req.params.id, user: req.user.id });
    if (!animal) {
      return res.status(404).json({ message: 'Animal not found' });
    }

    // Check for unique tagId if it was changed
    if (tagId !== animal.tagId) {
      const existing = await Livestock.findOne({ tagId, user: req.user.id });
      if (existing) {
        return res.status(400).json({ message: 'An animal with this Tag ID already exists.' });
      }
    }

    // Update fields
    Object.assign(animal, {
      tagId, species, trackingType, flockSize, category, breed, birthDate, ageString, buyingPrice, 
      gender, status, weight, birthWeight, currentWeight, source, motherTagId, fatherTagId, lifeStage, notes
    });

    const savedAnimal = await animal.save();
    res.json(savedAnimal);
  } catch (error) {
    console.error('Error updating livestock:', error);
    res.status(500).json({ message: 'Server error while updating livestock' });
  }
});

// POST /api/livestock/birth - Register a new birth (calf)
router.post('/birth', auth, async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const { 
      tagId, breed, birthDate, birthWeight, gender, motherTagId, fatherTagId, notes,
      birthType, initialHealthStatus, colostrumGiven
    } = req.body;
    
    // Default values for a calf
    const species = 'Cattle';
    const trackingType = 'Individual';
    const category = 'Calf';
    const source = 'Farm-born';
    
    // Auto-calculate life stage (should be 'Calf')
    const lifeStage = calculateLifeStage(birthDate, gender);

    let mother = null;
    if (motherTagId) {
      mother = await Livestock.findOne({ tagId: motherTagId, user: req.user.id }).session(session);
      if (!mother) {
        throw new Error('MOTHER_NOT_FOUND');
      }
    }

    const newCalf = new Livestock({
      user: req.user.id,
      tagId, species, trackingType, category, breed, birthDate, gender, 
      birthWeight, currentWeight: birthWeight, source, motherTagId, fatherTagId, lifeStage, 
      notes: `Birth Type: ${birthType}, Colostrum: ${colostrumGiven}. ${notes || ''}`,
      status: 'Growing'
    });

    const savedCalf = await newCalf.save({ session });

    if (mother) {
      mother.status = 'Milking';
      await mother.save({ session });
      
      const dDate = new Date(birthDate || new Date());
      const nextHeat = new Date(dDate);
      nextHeat.setDate(dDate.getDate() + 45); // Predict heat in 45 days

      await BreedingRecord.findOneAndUpdate(
        { livestock: mother._id, user: req.user.id, outcome: { $in: ['Pending', 'Confirmed Pregnant'] } },
        { 
          outcome: 'Delivered Calf',
          actualDeliveryDate: dDate,
          nextHeatPredictionDate: nextHeat
        },
        { sort: { eventDate: -1 }, session }
      );
    }

    // Generate initial health record
    if (initialHealthStatus) {
      const newMedical = new MedicalRecord({
        user: req.user.id,
        livestock: savedCalf._id,
        type: 'Other',
        name: 'Birth Health Check',
        reason: 'Newborn Assessment',
        status: 'COMPLETED',
        notes: `Initial Status: ${initialHealthStatus}`,
        date: new Date(birthDate)
      });
      await newMedical.save({ session });
    }

    // Schedule 1st deworming/vaccination (e.g., in 7 days)
    const nextWeek = new Date(birthDate);
    nextWeek.setDate(nextWeek.getDate() + 7);
    
    const scheduledVax = new MedicalRecord({
      user: req.user.id,
      livestock: savedCalf._id,
      type: 'Vaccine',
      name: 'Initial Calf Deworming/Vaccine',
      status: 'UPCOMING',
      nextDueDate: nextWeek
    });
    await scheduledVax.save({ session });

    await session.commitTransaction();
    res.status(201).json(savedCalf);
  } catch (error) {
    await session.abortTransaction();
    if (error.message === 'MOTHER_NOT_FOUND') {
      return res.status(400).json({ message: 'Mother animal not found in your farm records.' });
    }
    if (error.code === 11000) {
      return res.status(400).json({ message: 'An animal with this Tag ID already exists.' });
    }
    console.error('Error registering birth:', error);
    res.status(500).json({ message: 'Server error while registering birth' });
  } finally {
    session.endSession();
  }
});

// GET /api/livestock/:id/timeline - Get unified lifecycle timeline
router.get('/:id/timeline', auth, async (req, res) => {
  try {
    const animalId = req.params.id;
    const animal = await Livestock.findOne({ _id: animalId, user: req.user.id });
    if (!animal) return res.status(404).json({ message: 'Animal not found' });

    // Fetch all related records
    const medical = await MedicalRecord.find({ livestock: animalId }).sort({ date: 1, nextDueDate: 1 });
    const breeding = await BreedingRecord.find({ livestock: animalId }).sort({ eventDate: 1 });
    
    // Construct timeline events
    const timeline = [];

    // 1. Birth Event
    if (animal.birthDate) {
      timeline.push({
        id: `birth-${animalId}`,
        type: 'Birth',
        title: 'Born',
        date: animal.birthDate,
        details: animal.source === 'Farm-born' ? 'Born on farm' : 'Purchased/Added',
        status: 'COMPLETED'
      });
    }

    // 2. Medical Events
    medical.forEach(m => {
      // If it was completed, add it as a past event
      if (m.date && m.status === 'COMPLETED') {
        timeline.push({
          id: `med-done-${m._id}`,
          type: 'Medical',
          title: m.name,
          date: m.date,
          details: `Type: ${m.type}. ${m.notes || ''}`,
          status: 'COMPLETED'
        });
      }
      // If it is scheduled/upcoming
      if (m.nextDueDate && m.status === 'UPCOMING') {
        timeline.push({
          id: `med-due-${m._id}`,
          type: 'Medical',
          title: m.name,
          date: m.nextDueDate,
          details: `Scheduled ${m.type}. ${m.notes || ''}`,
          status: 'UPCOMING'
        });
      }
    });

    // 3. Breeding Events
    breeding.forEach(b => {
      timeline.push({
        id: `breed-${b._id}`,
        type: 'Breeding',
        title: b.eventType,
        date: b.eventDate,
        details: `Outcome: ${b.outcome}. ${b.notes || ''}`,
        status: b.outcome === 'Pending' ? 'UPCOMING' : 'COMPLETED'
      });

      if (b.expectedDeliveryDate && (b.outcome === 'Pending' || b.outcome === 'Confirmed Pregnant')) {
        timeline.push({
          id: `delivery-${b._id}`,
          type: 'Calving',
          title: 'Expected Calving',
          date: b.expectedDeliveryDate,
          details: 'Based on breeding record',
          status: 'UPCOMING'
        });
      }
    });

    // Sort timeline by date
    timeline.sort((a, b) => new Date(b.date) - new Date(a.date));

    res.json(timeline);
  } catch (error) {
    console.error('Error fetching timeline:', error);
    res.status(500).json({ message: 'Server error while fetching timeline' });
  }
});

// GET /api/livestock/milk/analytics - Get farm-wide milk analytics
router.get('/milk/analytics', auth, async (req, res) => {
  try {
    const userId = req.user.id;
    
    // Get all milk logs for the user, populate livestock details
    const logs = await MilkLog.find({ user: userId }).populate('livestock', 'tagId status category breed').sort({ date: 1 });
    
    const today = new Date();
    today.setUTCHours(0,0,0,0);
    const tomorrow = new Date(today);
    tomorrow.setUTCDate(today.getUTCDate() + 1);

    const sevenDaysAgo = new Date(today);
    sevenDaysAgo.setUTCDate(today.getUTCDate() - 6);

    // Get all potential milking cows early for fill-forward logic
    const activeCows = await Livestock.find({ user: userId, status: { $in: ['Milking', 'Pregnant'] } });

    // 1 & 2. Trend Data (Last 7 Days) & Today's Yield using Fill-Forward
    const trendMap = {};
    for (let i = 0; i < 7; i++) {
      const d = new Date(sevenDaysAgo);
      d.setUTCDate(sevenDaysAgo.getUTCDate() + i);
      const dateStr = d.toISOString().split('T')[0];
      
      let dayMorning = 0;
      let dayEvening = 0;
      let dayTotal = 0;

      activeCows.forEach(cow => {
         const cowLogs = logs.filter(l => l.livestock && l.livestock._id.toString() === cow._id.toString() && l.date.toISOString().split('T')[0] <= dateStr);
         if (cowLogs.length > 0) {
            const latestDateStr = cowLogs[cowLogs.length - 1].date.toISOString().split('T')[0];
            const latestDayLogs = cowLogs.filter(l => l.date.toISOString().split('T')[0] === latestDateStr);
            latestDayLogs.forEach(l => {
               if (l.session === 'Morning') dayMorning += (l.yieldLiters || 0);
               if (l.session === 'Evening') dayEvening += (l.yieldLiters || 0);
               dayTotal += (l.yieldLiters || 0);
            });
         }
      });
      
      trendMap[dateStr] = { date: dateStr, yield: dayTotal, morning: dayMorning, evening: dayEvening };
    }

    const todayDateStr = today.toISOString().split('T')[0];
    const todayData = trendMap[todayDateStr] || { yield: 0, morning: 0, evening: 0 };
    
    let todayTotal = todayData.yield;
    let todayMorning = todayData.morning;
    let todayEvening = todayData.evening;

    // 3. Leaderboard (All-Time and Today actual vs filled)
    // For leaderboard, we still use the actual logs for All-Time, but we can use the filled value for 'Today' to match the dashboard.
    const cowYields = {};
    activeCows.forEach(cow => {
       const tag = cow.tagId;
       cowYields[tag] = { tagId: tag, totalYield: 0, todayYield: 0 };
       
       // Calculate All-Time Total from actual logs
       const cowLogs = logs.filter(l => l.livestock && l.livestock._id.toString() === cow._id.toString());
       cowLogs.forEach(l => {
         cowYields[tag].totalYield += (l.yieldLiters || 0);
       });

       // Calculate Today's Yield (Filled Forward)
       const pastLogs = cowLogs.filter(l => l.date.toISOString().split('T')[0] <= todayDateStr);
       if (pastLogs.length > 0) {
         const latestDateStr = pastLogs[pastLogs.length - 1].date.toISOString().split('T')[0];
         const latestDayLogs = pastLogs.filter(l => l.date.toISOString().split('T')[0] === latestDateStr);
         latestDayLogs.forEach(l => {
            cowYields[tag].todayYield += (l.yieldLiters || 0);
         });
       }
    });

    const trend = Object.values(trendMap);
    
    const leaderboard = Object.values(cowYields)
      .sort((a, b) => b.totalYield - a.totalYield)
      .slice(0, 5); // Top 5 cows

    // --- FORECASTING LOGIC ---
    let forecast7Days = 0;
    let forecast30Days = 0;
    const dryingOffSoon = [];
    
    // Get breeding records for pregnant cows to find expected delivery dates
    const breedingRecords = await BreedingRecord.find({ user: userId, outcome: 'Confirmed Pregnant' }).sort({ eventDate: -1 });
    
    // Get last 7 days of milk logs to calculate current base averages
    const recentMilkLogs = await MilkLog.find({ user: userId, date: { $gte: sevenDaysAgo } });

    activeCows.forEach(cow => {
      // Find average daily yield over the last 7 days for this cow
      const cowLogs = recentMilkLogs.filter(log => log.livestock.toString() === cow._id.toString());
      if (cowLogs.length === 0) return; // Cannot forecast without baseline

      const totalLiters = cowLogs.reduce((sum, log) => sum + (log.yieldLiters || 0), 0);
      const uniqueDays = new Set(cowLogs.map(log => log.date.toISOString().split('T')[0])).size;
      let dailyBaseYield = totalLiters / (uniqueDays || 1);

      // Find if she is pregnant and has an EDD
      let dryDate = null;
      if (cow.status === 'Pregnant') {
        const latestBreeding = breedingRecords.find(br => br.livestock.toString() === cow._id.toString());
        if (latestBreeding && latestBreeding.expectedDeliveryDate) {
          dryDate = new Date(latestBreeding.expectedDeliveryDate);
          dryDate.setDate(dryDate.getDate() - 60); // 60 days before delivery
          
          // Check if drying off soon (within 30 days)
          const daysToDry = Math.ceil((dryDate - today) / (1000 * 60 * 60 * 24));
          if (daysToDry > 0 && daysToDry <= 30) {
            dryingOffSoon.push({ tagId: cow.tagId, dryDate: dryDate, daysToDry });
          }
        }
      }

      // Calculate future 30 days
      for (let dayOffset = 1; dayOffset <= 30; dayOffset++) {
        const futureDate = new Date(today);
        futureDate.setDate(today.getDate() + dayOffset);

        let yieldToday = 0;

        // If cow has reached dry date, yield is 0
        if (dryDate && futureDate >= dryDate) {
          yieldToday = 0;
        } else {
          // Apply a generic natural decay of 0.33% per day (approx 10% per month)
          const decayFactor = Math.pow(1 - 0.0033, dayOffset);
          yieldToday = dailyBaseYield * decayFactor;
          
          // If pregnant and approaching dry period (within 30 days of dry date), decay faster!
          if (dryDate) {
             const daysToDry = Math.ceil((dryDate - futureDate) / (1000 * 60 * 60 * 24));
             if (daysToDry <= 30 && daysToDry > 0) {
                 // Additional heavy drop as she prepares to dry
                 yieldToday = yieldToday * (daysToDry / 30);
             }
          }
        }

        if (dayOffset <= 7) {
          forecast7Days += yieldToday;
        }
        forecast30Days += yieldToday;
      }
    });
    // --- END FORECASTING LOGIC ---

    res.json({
      today: { total: todayTotal, morning: todayMorning, evening: todayEvening },
      trend,
      leaderboard,
      forecast: {
        next7Days: forecast7Days,
        next30Days: forecast30Days,
        dryingOffSoon
      }
    });
    
  } catch (error) {
    console.error('Error fetching milk analytics:', error);
    res.status(500).json({ message: 'Server error fetching milk analytics' });
  }
});

// POST /api/livestock/:id/breeding - Log a breeding event
router.post('/:id/breeding', auth, async (req, res) => {
  try {
    const { eventType, eventDate, semenDetails, notes, cost, aiTechnician } = req.body;
    const livestockId = req.params.id;

    // Verify ownership
    const animal = await Livestock.findOne({ _id: livestockId, user: req.user.id });
    if (!animal) {
      return res.status(404).json({ message: 'Animal not found' });
    }

    let expectedDeliveryDate = null;
    if (eventType === 'Artificial Insemination' || eventType === 'Natural Mating') {
      // Add ~283 days for cow gestation
      const date = new Date(eventDate);
      date.setDate(date.getDate() + 283);
      expectedDeliveryDate = date;
      
      // Update animal status
      animal.status = 'Pregnant';
      await animal.save();
    }

    const numericCost = Number(cost || 0);
    const newRecord = new BreedingRecord({
      user: req.user.id,
      livestock: livestockId,
      eventType,
      eventDate,
      semenDetails,
      expectedDeliveryDate,
      cost: Number.isFinite(numericCost) && numericCost > 0 ? numericCost : 0,
      aiTechnician: aiTechnician ? String(aiTechnician).trim() : undefined,
      notes
    });

    const savedRecord = await newRecord.save();
    if (Number.isFinite(numericCost) && numericCost > 0 && animal.farmId) {
      const txDate = new Date(eventDate || Date.now()).toISOString().slice(0, 10);
      await syncSourceExpense({
        userId: req.user.id,
        farmId: animal.farmId,
        sourceModule: 'livestock_breeding',
        sourceEventId: `breeding:${savedRecord._id.toString()}`,
        category: 'breeding_ai',
        title: `${eventType} — ${animal.name || animal.tagId || 'Cattle'}`,
        partyName: aiTechnician ? String(aiTechnician).trim() : 'AI / Breeding Service',
        amountInr: numericCost,
        transactionDate: txDate,
        cattleIds: [animal._id],
        notes: notes || semenDetails || '',
      }).catch((e) => console.error('Breeding finance sync warning:', e.message));
    }
    res.status(201).json(savedRecord);
  } catch (error) {
    console.error('Error logging breeding event:', error);
    res.status(500).json({ message: 'Server error while logging event' });
  }
});

// GET /api/livestock/:id/breeding - Get breeding history for specific animal
router.get('/:id/breeding', auth, async (req, res) => {
  try {
    const records = await BreedingRecord.find({ 
      user: req.user.id, 
      livestock: req.params.id 
    }).sort({ eventDate: -1 });
    
    res.json(records);
  } catch (error) {
    console.error('Error fetching breeding history:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// POST /api/livestock/:id/medical - Log a medical/injection event
router.post('/:id/medical', auth, async (req, res) => {
  try {
    const { type, name, date, notes, cost, status, administeredBy } = req.body;
    const livestockId = req.params.id;

    // Verify ownership
    const animal = await Livestock.findOne({ _id: livestockId, user: req.user.id });
    if (!animal) {
      return res.status(404).json({ message: 'Animal not found' });
    }

    const numericCost = Number(cost || 0);
    const resolvedStatus = status || 'COMPLETED';
    const newRecord = new MedicalRecord({
      user: req.user.id,
      farmId: animal.farmId || null,
      livestock: livestockId,
      type,
      name,
      status: resolvedStatus,
      date: date || new Date(),
      cost: Number.isFinite(numericCost) && numericCost > 0 ? numericCost : 0,
      administeredBy: administeredBy ? String(administeredBy).trim() : undefined,
      notes
    });

    const savedRecord = await newRecord.save();
    if (resolvedStatus === 'COMPLETED' && Number.isFinite(numericCost) && numericCost > 0 && animal.farmId) {
      const cat =
        type === 'Vaccine'
          ? 'vaccination'
          : type === 'Vitamin' || type === 'Treatment'
            ? 'medicines'
            : 'veterinary';
      const txDate = new Date(date || Date.now()).toISOString().slice(0, 10);
      await syncSourceExpense({
        userId: req.user.id,
        farmId: animal.farmId,
        sourceModule: 'cattle_health',
        sourceEventId: `medical:${savedRecord._id.toString()}`,
        category: cat,
        title: `${name || type} — ${animal.name || animal.tagId || 'Cattle'}`,
        partyName: administeredBy ? String(administeredBy).trim() : 'Veterinary / Pharmacy',
        amountInr: numericCost,
        transactionDate: txDate,
        cattleIds: [animal._id],
        notes: notes || '',
      }).catch((e) => console.error('Medical finance sync warning:', e.message));
    }
    res.status(201).json(savedRecord);
  } catch (error) {
    console.error('Error logging medical event:', error);
    res.status(500).json({ message: 'Server error while logging medical event' });
  }
});

// GET /api/livestock/:id/medical - Get medical history for specific animal
router.get('/:id/medical', auth, async (req, res) => {
  try {
    const records = await MedicalRecord.find({ 
      user: req.user.id, 
      livestock: req.params.id 
    }).sort({ date: -1 });
    
    res.json(records);
  } catch (error) {
    console.error('Error fetching medical history:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// POST /api/livestock/:id/milk - Log milk yield
router.post('/:id/milk', auth, async (req, res) => {
  try {
    const livestockId = req.params.id;
    const { date, session, yieldLiters, fatPercentage, snfPercentage, notes } = req.body;

    const animal = await Livestock.findOne({ _id: livestockId, user: req.user.id });
    if (!animal) return res.status(404).json({ message: 'Animal not found' });

    const log = new MilkLog({
      user: req.user.id,
      livestock: livestockId,
      date: date || new Date(),
      session,
      yieldLiters,
      fatPercentage,
      snfPercentage,
      notes
    });

    const savedLog = await log.save();
    res.status(201).json(savedLog);
  } catch (error) {
    console.error('Error logging milk:', error);
    res.status(500).json({ message: 'Server error' });
  }
});
// POST /api/livestock/:id/milk/daily - Log daily milk yield (Morning & Evening)
router.post('/:id/milk/daily', auth, async (req, res) => {
  try {
    const livestockId = req.params.id;
    const { date, morningYield, eveningYield, notes } = req.body;

    const animal = await Livestock.findOne({ _id: livestockId, user: req.user.id });
    if (!animal) return res.status(404).json({ message: 'Animal not found' });

    if (animal.status !== 'Milking') {
      return res.status(400).json({ message: 'Animal is not currently milking.' });
    }

    const mYield = parseFloat(morningYield) || 0;
    const eYield = parseFloat(eveningYield) || 0;

    if (mYield < 0 || eYield < 0) {
      return res.status(400).json({ message: 'Milk yield cannot be negative.' });
    }
    
    if (mYield === 0 && eYield === 0) {
      return res.status(400).json({ message: 'At least one session yield must be greater than zero.' });
    }

    const logDate = date ? new Date(date) : new Date();
    // Normalize date to start of day for accurate duplicate checking
    const startOfDay = new Date(logDate);
    startOfDay.setUTCHours(0, 0, 0, 0);
    const endOfDay = new Date(logDate);
    endOfDay.setUTCHours(23, 59, 59, 999);

    // Check for duplicates
    const existingLogs = await MilkLog.find({
      user: req.user.id,
      livestock: livestockId,
      date: { $gte: startOfDay, $lte: endOfDay }
    });

    if (existingLogs.length > 0) {
      return res.status(409).json({ message: 'Milk records already exist for this date. Please edit existing records.' });
    }

    const logsToSave = [];
    if (mYield > 0) {
      logsToSave.push(new MilkLog({
        user: req.user.id,
        livestock: livestockId,
        date: logDate,
        session: 'Morning',
        yieldLiters: mYield,
        notes
      }));
    }
    
    if (eYield > 0) {
      logsToSave.push(new MilkLog({
        user: req.user.id,
        livestock: livestockId,
        date: logDate, // keep same exact date string for grouping
        session: 'Evening',
        yieldLiters: eYield,
        notes
      }));
    }

    const savedLogs = await MilkLog.insertMany(logsToSave);
    res.status(201).json(savedLogs);
  } catch (error) {
    console.error('Error logging daily milk:', error);
    res.status(500).json({ message: 'Server error' });
  }
});


// GET /api/livestock/:id/milk - Get milk yield history & summary
router.get('/:id/milk', auth, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ message: 'Animal not found' });
    }
    const animal = await Livestock.findOne({ _id: req.params.id, user: req.user.id }).lean();
    if (!animal) {
      return res.status(404).json({ message: 'Animal not found' });
    }
    const cleanFarmId = req.query.farmId ? String(req.query.farmId).trim() : null;
    if (cleanFarmId && animal.farmId && String(animal.farmId) !== cleanFarmId) {
      return res.status(404).json({ message: 'Animal does not belong to selected farm' });
    }

    const query = { user: req.user.id, livestock: animal._id };
    const period = String(req.query.period || 'all').trim();
    const todayLocal = getTodayIsoKolkata();
    if (period === 'week' || period === 'month') {
      const anchor = new Date(`${todayLocal}T00:00:00.000Z`);
      anchor.setUTCDate(anchor.getUTCDate() - (period === 'week' ? 6 : 29));
      const startIso = anchor.toISOString().slice(0, 10);
      query.$or = [
        { recordingDate: { $gte: startIso, $lte: todayLocal } },
        { recordingDate: null, date: { $gte: anchor } },
      ];
    }

    const rawLogs = await MilkLog.find(query).sort({ recordingDate: -1, date: -1, createdAt: -1 }).lean();
    const records = rawLogs.map((r) => ({
      ...r,
      recordingDate: r.recordingDate || (r.date ? new Date(r.date).toISOString().slice(0, 10) : ''),
    }));
    records.sort((a, b) => {
      if (a.recordingDate !== b.recordingDate) return a.recordingDate < b.recordingDate ? 1 : -1;
      if (a.session === b.session) return 0;
      return a.session === 'Morning' ? -1 : 1;
    });

    const totalMilkLiters = Math.round(
      records.reduce((sum, r) => sum + Number(r.yieldLiters || 0), 0) * 1000
    ) / 1000;
    const distinctDays = new Set(records.map((r) => r.recordingDate).filter(Boolean)).size;
    const averagePerRecordedDayLiters =
      distinctDays > 0 ? Math.round((totalMilkLiters / distinctDays) * 100) / 100 : null;

    if (req.query.withSummary === '1') {
      return res.json({
        animal,
        records,
        summary: {
          totalMilkLiters,
          recordedDays: distinctDays,
          averagePerRecordedDayLiters,
        },
      });
    }
    return res.json(records);
  } catch (error) {
    console.error('Error fetching milk logs:', error);
    return res.status(500).json({ message: 'Server error' });
  }
});

function isMilkingTaskMatchingSession(task, session) {
  if (!task || task.taskDomain !== 'cattle_care' || task.status === 'done') return false;
  const tpl = String(task.careTemplateId || '').toLowerCase();
  const title = String(task.title || '').toLowerCase();
  const taskSession = String(task.session || '').toLowerCase();
  if (session === 'Morning') {
    if (tpl.includes('evening') || title.includes('evening') || taskSession === 'evening') return false;
    return tpl.includes('morning_milk') || (title.includes('milk') && (title.includes('morning') || taskSession === 'morning'));
  }
  if (session === 'Evening') {
    if (tpl.includes('morning') || title.includes('morning') || taskSession === 'morning') return false;
    return tpl.includes('evening_milk') || (title.includes('milk') && (title.includes('evening') || taskSession === 'evening'));
  }
  return false;
}

async function evaluateMilkEligibility(animal, recordingDate, todayLocal) {
  if (!animal) return { ok: false, code: 'ANIMAL_NOT_FOUND', message: 'Animal not found.' };
  const isCalf =
    animal.cattleStage === 'newborn_calf' ||
    animal.cattleStage === 'growing_calf' ||
    String(animal.category || '').toLowerCase() === 'calf';
  const isMale =
    animal.sex === 'male' ||
    animal.gender === 'Male' ||
    String(animal.category || '').toLowerCase() === 'bull';
  if (isCalf || isMale) {
    return {
      ok: false,
      code: 'INELIGIBLE_ANIMAL',
      message: 'Calves and male cattle are not eligible for milk recording.',
    };
  }
  const isCurrentlyLactating =
    animal.lactationStatus === 'lactating' || animal.status === 'Milking';

  if (recordingDate === todayLocal) {
    if (!isCurrentlyLactating) {
      return {
        ok: false,
        code: 'COW_NOT_LACTATING',
        message: 'Only confirmed lactating cows can be recorded for today.',
      };
    }
    return { ok: true };
  }

  // Historical date: check lifecycle history without rejecting dry cows with valid historical lactation
  if (animal.birthDate) {
    const dobIso = new Date(animal.birthDate).toISOString().slice(0, 10);
    if (recordingDate < dobIso) {
      return {
        ok: false,
        code: 'BEFORE_BIRTH_DATE',
        message: 'Recording date cannot be earlier than the cow birth date.',
      };
    }
  }
  if (isCurrentlyLactating) return { ok: true };
  if (animal.breedingSummary?.lastCalvingDate && animal.breedingSummary.lastCalvingDate <= recordingDate) {
    return { ok: true };
  }
  const hadPriorMilk = await MilkLog.exists({ livestock: animal._id });
  if (hadPriorMilk) return { ok: true };

  return {
    ok: false,
    code: 'HISTORICAL_ELIGIBILITY_UNVERIFIED',
    message: 'Historical lactation eligibility could not be verified for this cow on the selected date.',
  };
}

// POST /api/livestock/:id/milk/record - Record a single Morning or Evening milk entry
router.post('/:id/milk/record', auth, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ message: 'Animal not found' });
    }
    const animal = await Livestock.findOne({ _id: req.params.id, user: req.user.id });
    if (!animal) {
      return res.status(404).json({ message: 'Animal not found' });
    }

    const body = req.body || {};
    const resolvedFarmId = String(body.farmId || animal.farmId || '').trim() || null;
    if (resolvedFarmId && animal.farmId && String(animal.farmId) !== resolvedFarmId) {
      return res.status(404).json({ code: 'FARM_MISMATCH', message: 'Animal does not belong to selected farm.' });
    }
    if (resolvedFarmId) {
      const farm = await FarmPlot.findOne({
        farmId: resolvedFarmId,
        userId: req.user.id,
        cultivationStatus: { $ne: 'archived' },
      }).lean();
      if (!farm) {
        return res.status(404).json({ code: 'FARM_NOT_FOUND', message: 'Farm not found.' });
      }
    }

    const idempotencyKey = body.idempotencyKey ? String(body.idempotencyKey).trim() : undefined;
    if (idempotencyKey) {
      const existingByKey = await MilkLog.findOne({ user: req.user.id, idempotencyKey }).lean();
      if (existingByKey) {
        return res.status(200).json({ record: existingByKey, idempotentHit: true, completedTaskId: null });
      }
    }

    const todayLocal = getTodayIsoKolkata();
    const recordingDate = String(body.recordingDate || todayLocal).trim();
    if (!isValidIsoDate(recordingDate)) {
      return res.status(400).json({ code: 'INVALID_DATE', message: 'Invalid recordingDate (YYYY-MM-DD).' });
    }
    if (recordingDate > todayLocal) {
      return res.status(400).json({ code: 'FUTURE_DATE_REJECTED', message: 'Future milking dates are not allowed.' });
    }

    const session = String(body.session || '').trim();
    if (!['Morning', 'Evening'].includes(session)) {
      return res.status(400).json({ code: 'INVALID_SESSION', message: 'Session must be Morning or Evening.' });
    }

    if (body.yieldLiters === undefined || body.yieldLiters === null || body.yieldLiters === '') {
      return res.status(400).json({ code: 'MISSING_QUANTITY', message: 'Milk quantity is required.' });
    }
    const qtyNum = Number(body.yieldLiters);
    if (!Number.isFinite(qtyNum) || qtyNum < 0 || qtyNum > 100) {
      return res.status(400).json({
        code: 'INVALID_QUANTITY',
        message: 'Milk quantity must be between 0 and 100 litres.',
      });
    }
    const yieldLiters = Math.round(qtyNum * 1000) / 1000;

    const elig = await evaluateMilkEligibility(animal, recordingDate, todayLocal);
    if (!elig.ok) {
      return res.status(400).json({ code: elig.code, message: elig.message });
    }

    const startOfDay = new Date(`${recordingDate}T00:00:00.000Z`);
    const endOfDay = new Date(`${recordingDate}T23:59:59.999Z`);
    const duplicate = await MilkLog.findOne({
      user: req.user.id,
      livestock: animal._id,
      session,
      $or: [
        { recordingDate },
        { recordingDate: null, date: { $gte: startOfDay, $lte: endOfDay } },
      ],
    }).lean();
    if (duplicate) {
      return res.status(409).json({
        code: 'DUPLICATE_MILK_RECORD',
        message: 'A milk record already exists for this cow, date, and session.',
        existingRecord: duplicate,
      });
    }

    const notes = body.notes ? String(body.notes).trim().slice(0, 200) : '';
    const record = await MilkLog.create({
      user: req.user.id,
      farmId: resolvedFarmId,
      livestock: animal._id,
      date: new Date(`${recordingDate}T${session === 'Morning' ? '06:00:00.000Z' : '17:00:00.000Z'}`),
      recordingDate,
      session,
      yieldLiters,
      quantityUnit: 'L',
      notes,
      linkedTaskId: body.linkedTaskId ? String(body.linkedTaskId).trim() : null,
      idempotencyKey,
    });

    if (resolvedFarmId) {
      await recordMilkProduction({
        userId: req.user.id,
        farmId: resolvedFarmId,
        payload: {
          cattleId: String(animal._id),
          recordingDate,
          session,
          quantityLiters: yieldLiters,
          notes,
          zeroProductionReason: yieldLiters === 0 ? notes || 'Zero production recorded' : '',
          idempotencyKey: `mlog:${idempotencyKey}`,
        },
      }).catch(() => {});
    }

    // Complete matching milking care task (Morning never completes Evening)
    let completedTaskId = null;
    if (body.linkedTaskId) {
      const explicitTask = await Task.findOne({
        taskId: String(body.linkedTaskId).trim(),
        user: req.user.id,
        animalId: animal._id,
        scheduledLocalDate: recordingDate,
        ...(resolvedFarmId ? { farmId: resolvedFarmId } : {}),
      });
      if (explicitTask && isMilkingTaskMatchingSession(explicitTask, session)) {
        explicitTask.status = 'done';
        explicitTask.completedDate = new Date();
        explicitTask.completedBy = req.user.id;
        explicitTask.linkedRecordType = 'MilkLog';
        explicitTask.linkedRecordId = String(record._id);
        explicitTask.activityRecordType = 'MilkLog';
        explicitTask.activityRecordId = String(record._id);
        await explicitTask.save();
        completedTaskId = explicitTask.taskId;
      }
    } else if (resolvedFarmId) {
      const candidateTasks = await Task.find({
        user: req.user.id,
        farmId: resolvedFarmId,
        animalId: animal._id,
        taskDomain: 'cattle_care',
        scheduledLocalDate: recordingDate,
        status: { $ne: 'done' },
      });
      const eligibleTasks = candidateTasks.filter((t) => isMilkingTaskMatchingSession(t, session));
      if (eligibleTasks.length === 1) {
        eligibleTasks[0].status = 'done';
        eligibleTasks[0].completedDate = new Date();
        eligibleTasks[0].completedBy = req.user.id;
        eligibleTasks[0].linkedRecordType = 'MilkLog';
        eligibleTasks[0].linkedRecordId = String(record._id);
        eligibleTasks[0].activityRecordType = 'MilkLog';
        eligibleTasks[0].activityRecordId = String(record._id);
        await eligibleTasks[0].save();
        completedTaskId = eligibleTasks[0].taskId;
      }
    }

    return res.status(201).json({ record, idempotentHit: false, completedTaskId });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        code: 'DUPLICATE_MILK_RECORD',
        message: 'A milk record already exists for this cow, date, and session.',
      });
    }
    console.error('Error recording milk:', error);
    return res.status(500).json({ message: 'Server error recording milk' });
  }
});

// PATCH /api/livestock/:id/milk/:logId - Edit existing milk quantity or notes
router.patch('/:id/milk/:logId', auth, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id) || !mongoose.Types.ObjectId.isValid(req.params.logId)) {
      return res.status(404).json({ message: 'Record not found' });
    }
    const existing = await MilkLog.findOne({
      _id: req.params.logId,
      livestock: req.params.id,
      user: req.user.id,
    });
    if (!existing) {
      return res.status(404).json({ message: 'Milk record not found' });
    }
    const body = req.body || {};
    if (body.yieldLiters !== undefined) {
      const qtyNum = Number(body.yieldLiters);
      if (!Number.isFinite(qtyNum) || qtyNum < 0 || qtyNum > 100) {
        return res.status(400).json({ code: 'INVALID_QUANTITY', message: 'Milk quantity must be between 0 and 100 litres.' });
      }
      existing.yieldLiters = Math.round(qtyNum * 1000) / 1000;
    }
    if (body.notes !== undefined) {
      existing.notes = String(body.notes || '').trim().slice(0, 200);
    }
    await existing.save();
    return res.json({ record: existing });
  } catch (error) {
    console.error('Error updating milk record:', error);
    return res.status(500).json({ message: 'Server error updating milk record' });
  }
});

// POST /api/livestock/:id/delivery - Log automated delivery (creates calf, updates mother)
router.post('/:id/delivery', auth, async (req, res) => {
  try {
    const { calfGender, calfWeight, deliveryDate } = req.body;
    const livestockId = req.params.id;

    // 1. Get Mother
    const mother = await Livestock.findOne({ _id: livestockId, user: req.user.id });
    if (!mother) return res.status(404).json({ message: 'Mother not found' });

    // 2. Change Mother status to Milking
    mother.status = 'Milking';
    await mother.save();

    // 3. Auto-generate Calf
    const calf = new Livestock({
      user: req.user.id,
      tagId: `CALF-OF-${mother.tagId}-${Math.floor(Math.random() * 1000)}`,
      category: 'Calf',
      breed: mother.breed,
      birthDate: deliveryDate || new Date(),
      ageString: '0 months',
      gender: calfGender || 'Female',
      status: 'Growing',
      weight: calfWeight || 0,
      notes: `Auto-generated calf from ${mother.tagId}`
    });
    const savedCalf = await calf.save();

    // 4. Update Breeding Record (if exists) to mark as Delivered and set Next Heat
    const dDate = new Date(deliveryDate || new Date());
    const nextHeat = new Date(dDate);
    nextHeat.setDate(dDate.getDate() + 45); // Predict heat in 45 days

    await BreedingRecord.findOneAndUpdate(
      { livestock: livestockId, user: req.user.id, outcome: { $in: ['Pending', 'Confirmed Pregnant'] } },
      { 
        outcome: 'Delivered Calf',
        actualDeliveryDate: dDate,
        nextHeatPredictionDate: nextHeat
      },
      { sort: { eventDate: -1 } } // Get most recent pregnancy
    );

    res.status(201).json({ message: 'Delivery logged successfully!', calf: savedCalf });
  } catch (error) {
    console.error('Error logging delivery:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// POST /api/livestock/:id/viability - Generate AI Health Viability
router.post('/:id/viability', auth, async (req, res) => {
  try {
    const livestockId = req.params.id;
    const cow = await Livestock.findOne({ _id: livestockId, user: req.user.id });
    if (!cow) {
      return res.status(404).json({ message: 'Livestock not found' });
    }

    const medicalRecords = await MedicalRecord.find({ livestock: livestockId, user: req.user.id }).sort({ date: -1 });

    const evaluation = await generateHealthEvaluation(cow, medicalRecords);
    console.log("AI Evaluation result:", evaluation);

    // Map keys to handle potential capitalization issues from Gemini
    const mappedEvaluation = {
      recommendation: evaluation.recommendation || evaluation.Recommendation || 'Monitor',
      healthScore: evaluation.healthScore || evaluation.HealthScore || evaluation.score || 0,
      reasoning: evaluation.reasoning || evaluation.Reasoning || 'No reasoning provided.'
    };

    // Save to the DB
    cow.set('aiHealthEvaluation', {
      ...mappedEvaluation,
      lastEvaluated: new Date()
    });
    await cow.save();

    res.json(cow.aiHealthEvaluation);
  } catch (error) {
    console.error('Error running AI viability check:', error);
    res.status(500).json({ message: 'Server error during AI evaluation' });
  }
});

// GET /api/livestock/asset-dashboard - Comprehensive Farm Asset & Profit Intelligence
router.get('/asset-dashboard', auth, async (req, res) => {
  try {
    const userId = req.user.id;
    const animals = await Livestock.find({ user: userId });
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const sixtyDaysAgo = new Date();
    sixtyDaysAgo.setDate(sixtyDaysAgo.getDate() - 60);

    const recentLogs = await MilkLog.find({ user: userId, date: { $gte: thirtyDaysAgo } });
    const prevLogs = await MilkLog.find({ user: userId, date: { $gte: sixtyDaysAgo, $lt: thirtyDaysAgo } });

    const breedingRecords = await BreedingRecord.find({ user: userId }).sort({ eventDate: -1 });
    const medicalRecords = await MedicalRecord.find({ user: userId }).sort({ date: -1 });
    const feedRecords = await AnimalFeedRecord.find({ user: userId, date: { $gte: thirtyDaysAgo } });
    const prevFeedRecords = await AnimalFeedRecord.find({ user: userId, date: { $gte: sixtyDaysAgo, $lt: thirtyDaysAgo } });
    const calendarEvents = await CalendarEvent.find({ user: userId, status: 'Pending' });

    let totalAssetValue = 0;
    let monthlyRevenue = 0;
    let monthlyExpenses = 0;
    let prevMonthlyRevenue = 0;
    let prevMonthlyExpenses = 0;
    
    // User configurable defaults (could be passed in req.query or fetched from a settings DB, using hardcoded defaults for now as requested)
    const milkPricePerL = parseFloat(req.query.milkPrice) || 45; // INR per liter
    const dailyFeedCost = parseFloat(req.query.feedCost) || 120; // INR per cow per day
    const dailyMedicalCost = parseFloat(req.query.medicalCost) || 20; // INR average maintenance

    const animalAssets = [];
    const alerts = [];
    let retainCount = 0;
    let monitorCount = 0;
    let saleConsiderationCount = 0;
    let vetReviewCount = 0;

    for (const animal of animals) {
      // 1. Core Data
      const animalLogs = recentLogs.filter(log => log.livestock.toString() === animal._id.toString());
      const animalBreeding = breedingRecords.filter(br => br.livestock.toString() === animal._id.toString());
      const animalMedical = medicalRecords.filter(mr => mr.livestock.toString() === animal._id.toString());
      
      // Age Calc
      let ageYears = 3; // default
      if (animal.birthDate) {
        ageYears = (new Date() - new Date(animal.birthDate)) / (1000 * 60 * 60 * 24 * 365.25);
      } else if (animal.ageString) {
        const match = animal.ageString.match(/(\d+)\s*years?/i);
        if (match) ageYears = parseInt(match[1]);
      }

      // Milk Calcs
      let currentAvgYield = 0; // last 7 days
      let thirtyDayAvgYield = 0;
      let last3DaysAvgYield = 0;
      let todayYield = 0;
      let peakYield = 0;

      const todayStr = new Date().toISOString().split('T')[0];
      
      // Group by date
      const dailyYields = {};
      animalLogs.forEach(log => {
        const dStr = new Date(log.date).toISOString().split('T')[0];
        dailyYields[dStr] = (dailyYields[dStr] || 0) + (log.yieldLiters || 0);
      });

      const yieldValues = Object.values(dailyYields);
      if (yieldValues.length > 0) {
        thirtyDayAvgYield = yieldValues.reduce((a, b) => a + b, 0) / Math.max(yieldValues.length, 1);
        peakYield = Math.max(...yieldValues);
        
        // simple heuristic for 3-day and 7-day
        const sortedDates = Object.keys(dailyYields).sort().reverse();
        if (sortedDates.includes(todayStr)) todayYield = dailyYields[todayStr];
        
        let sum7 = 0, count7 = 0;
        let sum3 = 0, count3 = 0;
        for (let i = 0; i < Math.min(7, sortedDates.length); i++) {
          sum7 += dailyYields[sortedDates[i]];
          count7++;
          if (i < 3) {
            sum3 += dailyYields[sortedDates[i]];
            count3++;
          }
        }
        currentAvgYield = count7 > 0 ? sum7 / count7 : 0;
        last3DaysAvgYield = count3 > 0 ? sum3 / count3 : 0;
      }

      // Check Pregnancy & EDD
      let isPregnant = animal.status === 'Pregnant';
      let edd = null;
      let daysToDryOff = null;
      if (isPregnant) {
        const latestBreeding = animalBreeding.find(b => b.outcome === 'Confirmed Pregnant');
        if (latestBreeding && latestBreeding.expectedDeliveryDate) {
          edd = new Date(latestBreeding.expectedDeliveryDate);
          const dryDate = new Date(edd);
          dryDate.setDate(dryDate.getDate() - 60);
          daysToDryOff = Math.ceil((dryDate - new Date()) / (1000 * 60 * 60 * 24));
        }
      }

      // 2. Intelligence: Data Confidence
      const dataConfidence = calculateDataConfidence(animalLogs, 30);

      // 3. Intelligence: Milk Forecasting
      const milkForecast = predictMilkYield(animal, thirtyDayAvgYield, todayYield, peakYield, isPregnant, daysToDryOff);

      // 4. Intelligence: Health Risk Evaluation
      const recentMedical = animalMedical.filter(mr => (new Date() - new Date(mr.date)) < 30 * 24 * 60 * 60 * 1000);
      const recentMedicalCount = recentMedical.length;
      const healthEval = evaluateHealthRisk(animal, thirtyDayAvgYield, todayYield, recentMedicalCount, isPregnant, daysToDryOff);
      
      const healthRiskScore = healthEval.score;
      const riskLevel = healthEval.riskLevel;
      const healthReasons = healthEval.factors;

      if (riskLevel === 'CRITICAL') {
        alerts.push({ animal: animal.tagId, severity: 'Critical', message: 'Critical Health Risk Detected', action: 'Veterinary Review Required' });
      }
      
      // Check upcoming due dates for alerts
      animalMedical.forEach(mr => {
         if (mr.nextDueDate && new Date(mr.nextDueDate) > new Date()) {
            alerts.push({
               animal: animal.tagId,
               severity: 'Info',
               message: `Upcoming Medical/Vaccination: ${mr.name}`,
               action: `Due: ${new Date(mr.nextDueDate).toLocaleDateString()}`
            });
         }
      });

      // 5. Economics
      const estMonthlyRevenue = thirtyDayAvgYield * 30 * milkPricePerL;
      
      // Calculate actual historical costs from DB (last 30 days)
      const recentBreeding = animalBreeding.filter(br => (new Date() - new Date(br.eventDate)) < 30 * 24 * 60 * 60 * 1000);
      const recentMedicalCosts = recentMedical.reduce((sum, mr) => sum + (mr.cost || 0), 0);
      const recentBreedingCosts = recentBreeding.reduce((sum, br) => sum + (br.cost || 0), 0);
      
      const animalFeedLogs = feedRecords.filter(fr => fr.livestock.toString() === animal._id.toString());
      let recentFeedCost = animalFeedLogs.reduce((sum, fr) => sum + (fr.cost || 0), 0);
      
      let usedDefaultFeed = false;
      if (recentFeedCost === 0) {
         recentFeedCost = dailyFeedCost * 30; // INR 120/day * 30 days
         usedDefaultFeed = true;
      }

      let totalMaintenanceCost = recentMedicalCosts + recentBreedingCosts;
      let usedDefaultMedical = false;
      if (totalMaintenanceCost === 0) {
         totalMaintenanceCost = dailyMedicalCost * 30;
         usedDefaultMedical = true;
      }

      const netContribution = estMonthlyRevenue - recentFeedCost - totalMaintenanceCost;
      
      monthlyRevenue += estMonthlyRevenue;
      monthlyExpenses += (recentFeedCost + totalMaintenanceCost);

      // Previous 30 Days Logic
      const animalPrevLogs = prevLogs.filter(log => log.livestock.toString() === animal._id.toString());
      let prev30DayYieldTotal = 0;
      animalPrevLogs.forEach(log => { prev30DayYieldTotal += (log.yieldLiters || 0); });
      const prevThirtyDayAvgYield = animalPrevLogs.length > 0 ? prev30DayYieldTotal / 30 : 0;
      
      const prevAnimalMedical = medicalRecords.filter(mr => mr.livestock.toString() === animal._id.toString() && (new Date() - new Date(mr.date)) >= 30 * 24 * 60 * 60 * 1000 && (new Date() - new Date(mr.date)) < 60 * 24 * 60 * 60 * 1000);
      const prevAnimalBreeding = breedingRecords.filter(br => br.livestock.toString() === animal._id.toString() && (new Date() - new Date(br.eventDate)) >= 30 * 24 * 60 * 60 * 1000 && (new Date() - new Date(br.eventDate)) < 60 * 24 * 60 * 60 * 1000);
      
      const prevEstMonthlyRevenue = prevThirtyDayAvgYield * 30 * milkPricePerL;
      
      const prevMedicalCosts = prevAnimalMedical.reduce((sum, mr) => sum + (mr.cost || 0), 0);
      const prevBreedingCosts = prevAnimalBreeding.reduce((sum, br) => sum + (br.cost || 0), 0);
      let prevMaintenanceCost = prevMedicalCosts + prevBreedingCosts;
      if (prevMaintenanceCost === 0) prevMaintenanceCost = dailyMedicalCost * 30;

      const prevAnimalFeedLogs = prevFeedRecords.filter(fr => fr.livestock.toString() === animal._id.toString());
      let prevFeedCost = prevAnimalFeedLogs.reduce((sum, fr) => sum + (fr.cost || 0), 0);
      if (prevFeedCost === 0) prevFeedCost = dailyFeedCost * 30;

      prevMonthlyRevenue += prevEstMonthlyRevenue;
      prevMonthlyExpenses += (prevFeedCost + prevMaintenanceCost);

      const isEstimatedValue = !animal.buyingPrice;
      let assetValue = animal.buyingPrice || (50000 + (thirtyDayAvgYield * 2000) - (ageYears * 2000));
      if (assetValue < 10000) assetValue = 15000;
      totalAssetValue += assetValue;

      // 6. Intelligence: Lifecycle Score
      const recentAI = animalBreeding.filter(b => b.eventType === 'Artificial Insemination');
      const aiAttempts = recentAI.length;
      const lifecycleEval = calculateLifecycleScore(animal, healthRiskScore, thirtyDayAvgYield, netContribution, ageYears, aiAttempts, isPregnant);

      const lifecycleScore = lifecycleEval.score;
      const recommendation = lifecycleEval.recommendation;
      const lifecycleReasons = lifecycleEval.reasons;

      if (recommendation === 'VETERINARY REVIEW') vetReviewCount++;
      else if (recommendation === 'CONSIDER SALE') saleConsiderationCount++;
      else if (recommendation === 'MONITOR') monitorCount++;
      else retainCount++;

      // 7. Intelligence: Keep vs Sell (12 months)
      const keepVsSell = calculateKeepVsSell({
          estMonthlyRevenue,
          estMonthlyFeed: recentFeedCost,
          estMonthlyMedical: totalMaintenanceCost,
          netContribution,
          assetValue
      }, animal);
      
      // Performance Trend
      let trend = 'STABLE â†’';
      if (animalLogs.length < 5) trend = 'INSUFFICIENT DATA';
      else {
        const longTermDrop = peakYield > 0 && thirtyDayAvgYield < peakYield ? ((peakYield - thirtyDayAvgYield)/peakYield)*100 : 0;
        if (longTermDrop > 20 || (netContribution < 0 && animal.status === 'Milking')) trend = 'DECLINING â†“';
        if (healthRiskScore > 75) trend = 'CRITICAL â†“â†“';
        if (thirtyDayAvgYield > peakYield * 0.9 && thirtyDayAvgYield > 10) trend = 'STRONG â†‘';
      }

      animalAssets.push({
        animal,
        metrics: {
          ageYears,
          todayYield,
          currentAvgYield,
          thirtyDayAvgYield,
          peakYield,
          isPregnant,
          daysToDryOff,
          healthRiskScore,
          riskLevel,
          healthReasons,
          estMonthlyRevenue,
          estMonthlyFeed: recentFeedCost,
          estMonthlyMedical: totalMaintenanceCost,
          usedDefaultFeed,
          usedDefaultMedical,
          netContribution,
          assetValue,
          isEstimatedValue,
          keepVsSell,
          dataConfidence,
          milkForecast,
          lifecycleScore,
          lifecycleReasons,
          recommendation,
          trend
        }
      });
    }

    // Farm-wide or general alerts from Calendar
    calendarEvents.forEach(event => {
       const animalTag = event.livestock ? animals.find(a => a._id.toString() === event.livestock.toString())?.tagId : 'Farm';
       alerts.push({
           animal: animalTag || 'Farm',
           severity: event.eventType === 'Vet Visit' || event.eventType === 'Vaccination' ? 'Warning' : 'Info',
           message: `${event.eventType}: ${event.title}`,
           action: `Due: ${new Date(event.eventDate).toLocaleDateString()}`
       });
    });

    const netProfit = monthlyRevenue - monthlyExpenses;
    const portfolioHealth = Math.max(0, 100 - ( (saleConsiderationCount + vetReviewCount) / Math.max(animals.length, 1) * 100 ));

    const total30DayMilkVolume = monthlyRevenue / milkPricePerL;
    let costPerLitre = 0;
    if (total30DayMilkVolume > 0) {
      costPerLitre = monthlyExpenses / total30DayMilkVolume;
    }
    const estimatedMargin = milkPricePerL - costPerLitre;
    const breakEvenDailyYield = monthlyExpenses > 0 ? (monthlyExpenses / milkPricePerL / 30) : 0;
    
    const prevNetProfit = prevMonthlyRevenue - prevMonthlyExpenses;
    let profitChangePct = null;
    if (prevNetProfit !== 0 && (prevMonthlyRevenue > 0 || prevMonthlyExpenses > 0)) {
        profitChangePct = ((netProfit - prevNetProfit) / Math.abs(prevNetProfit)) * 100;
    }

    const financialKPIs = {
        total30DayMilkVolume,
        costPerLitre,
        estimatedMargin,
        breakEvenDailyYield,
        prevNetProfit,
        profitChangePct
    };const farmForecast = {
       days7: { revenue: 0, expenses: 0, profit: 0 },
       days30: { revenue: 0, expenses: 0, profit: 0 },
       days90: { revenue: 0, expenses: 0, profit: 0 }
    };

    let projected30DayLossYield = 0;
    const productionLossPredictions = [];
    let highRiskCount = 0;
    let strongContributorsCount = 0;

    animalAssets.forEach(asset => {
       const m = asset.metrics;
       
       // Revenue forecasts based on milk predictions
       const p7DailyRev = m.milkForecast.predicted7Day * milkPricePerL;
       const p30DailyRev = m.milkForecast.predicted30Day * milkPricePerL;

       farmForecast.days7.revenue += (p7DailyRev * 7);
       farmForecast.days30.revenue += (p30DailyRev * 30);
       farmForecast.days90.revenue += (p30DailyRev * 90);
       
       // Expenses forecasts based on 30-day historical burn rate
       const dailyFeed = m.estMonthlyFeed / 30;
       const dailyMed = m.estMonthlyMedical / 30;
       const dailyExpense = dailyFeed + dailyMed;

       farmForecast.days7.expenses += (dailyExpense * 7);
       farmForecast.days30.expenses += (dailyExpense * 30);
       farmForecast.days90.expenses += (dailyExpense * 90);

       // Production Loss
       const expected30DayYield = m.thirtyDayAvgYield * 30;
       const projected30DayYield = m.milkForecast.predicted30Day * 30;
       if (expected30DayYield > projected30DayYield && m.milkForecast.declinePercent > 10) {
          const loss = expected30DayYield - projected30DayYield;
          projected30DayLossYield += loss;
          productionLossPredictions.push({
             animal: asset.animal.tagId,
             currentProduction: expected30DayYield,
             projectedProduction: projected30DayYield,
             potentialLoss: loss,
             revenueImpact: loss * milkPricePerL,
             reason: m.milkForecast.reason
          });
       }

       if (m.riskLevel === 'CRITICAL' || m.riskLevel === 'HIGH') highRiskCount++;
       if (m.netContribution > 0 && m.trend === 'STRONG â†‘') strongContributorsCount++;
    });

    farmForecast.days7.profit = farmForecast.days7.revenue - farmForecast.days7.expenses;
    farmForecast.days30.profit = farmForecast.days30.revenue - farmForecast.days30.expenses;
    farmForecast.days90.profit = farmForecast.days90.revenue - farmForecast.days90.expenses;

    // Intelligence Summary (Dynamically generated to match specific user request)
    const isProfitable = netProfit > 0;
    const prodStability = projected30DayLossYield > 50 ? 'declining due to upcoming dry-offs' : 'stable across the herd';
    const monitorText = monitorCount > 0 ? `${monitorCount} animal(s) require monitoring.` : 'No animals require monitoring.';
    const vetText = vetReviewCount > 0 ? `${vetReviewCount} critical veterinary alerts are currently active.` : 'No critical veterinary alerts are currently active.';
    
    let intelligenceSummary = `Your farm is currently operating ${isProfitable ? 'profitably' : 'at a loss'}.\n\n`;
    intelligenceSummary += `Milk production is ${prodStability}.\n`;
    intelligenceSummary += `${monitorText}\n`;
    intelligenceSummary += `${vetText}\n\n`;
    intelligenceSummary += `Estimated 30-day net profit:\nâ‚¹${Math.round(netProfit).toLocaleString('en-IN')}`;

    // Priority Actions (Sort alerts by severity)
    const priorityMap = { 'Critical': 4, 'Warning': 3, 'High': 2, 'Medium': 1, 'Info': 0 };
    const priorityActions = alerts.sort((a, b) => (priorityMap[b.severity] || 0) - (priorityMap[a.severity] || 0));

    res.json({
      portfolio: {
        totalAnimals: animals.length,
        totalAssetValue,
        monthlyRevenue,
        monthlyExpenses,
        netProfit,
        portfolioHealth,
        avgProfitPerAnimal: animals.length > 0 ? netProfit / animals.length : 0,
        financialKPIs,
        distribution: {
          retain: retainCount,
          monitor: monitorCount,
          lifecycleReview: saleConsiderationCount,
          vetReview: vetReviewCount
        }
      },
      farmForecast,
      intelligenceSummary,
      priorityActions,
      productionLossPredictions,
      animalAssets
    });

  } catch (error) {
    console.error('Error fetching asset dashboard:', error);
    res.status(500).json({ message: 'Server error fetching asset dashboard' });
  }
});

// ==================== HEALTH OBSERVATION RECORDS (RECORD HEALTH) ====================
const ALLOWED_HEALTH_SYMPTOMS = new Set([
  'fever_suspected',
  'diarrhoea',
  'cough',
  'reduced_feeding',
  'difficulty_walking',
  'swelling',
  'breathing_difficulty',
  'nasal_discharge',
  'eye_discharge',
  'injury',
  'udder_swelling',
  'udder_redness_pain',
  'other',
]);

const URGENT_SYMPTOMS = new Set(['breathing_difficulty']);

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

function isEligibleHealthObservationTask(task) {
  if (!task || task.taskDomain !== 'cattle_care' || task.status === 'done') return false;
  const tpl = String(task.careTemplateId || '').toLowerCase();
  const title = String(task.title || '').toLowerCase();
  if (
    tpl.includes('feed') ||
    tpl.includes('water') ||
    tpl.includes('bedding') ||
    tpl.includes('shed') ||
    tpl.includes('vaccin') ||
    title.includes('feed') ||
    title.includes('bedding') ||
    title.includes('shed') ||
    title.includes('vaccin') ||
    title.includes('drinking water')
  ) {
    return false;
  }
  return tpl.includes('health') || title.includes('health observation') || title.includes('general health');
}

// POST /api/livestock/:id/health-records/photo - Upload symptom/observation photo
router.post('/:id/health-records/photo', auth, upload.single('photo'), async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ message: 'Animal not found' });
    }
    if (!req.file) {
      return res.status(400).json({ message: 'No image file provided' });
    }
    const animal = await Livestock.findOne({ _id: req.params.id, user: req.user.id }).lean();
    if (!animal) {
      return res.status(404).json({ message: 'Animal not found' });
    }
    return res.status(201).json({ imageUrl: `/uploads/${req.file.filename}` });
  } catch (err) {
    console.error('Error uploading health record photo:', err);
    return res.status(500).json({ message: 'Server error uploading photo' });
  }
});

// GET /api/livestock/:id/health-records - Animal-specific health history
router.get('/:id/health-records', auth, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ message: 'Animal not found' });
    }
    const animal = await Livestock.findOne({ _id: req.params.id, user: req.user.id }).lean();
    if (!animal) {
      return res.status(404).json({ message: 'Animal not found' });
    }
    const cleanFarmId = req.query.farmId ? String(req.query.farmId).trim() : null;
    if (cleanFarmId && animal.farmId && String(animal.farmId) !== cleanFarmId) {
      return res.status(404).json({ message: 'Animal does not belong to selected farm' });
    }

    const query = { user: req.user.id, livestock: animal._id };
    const filter = String(req.query.filter || 'all').trim();
    if (filter === 'no_concerns') {
      query.generalCondition = 'no_concerns';
    } else if (filter === 'concerns') {
      query.generalCondition = { $in: ['showing_symptoms', 'not_sure'] };
    } else if (filter === 'follow_up') {
      query.followUpDate = { $nin: [null, ''] };
    }

    const records = await MedicalRecord.find(query)
      .sort({ observationDate: -1, date: -1, createdAt: -1 })
      .lean();

    return res.json({ animal, records });
  } catch (err) {
    console.error('Error fetching health records:', err);
    return res.status(500).json({ message: 'Server error fetching health records' });
  }
});

// POST /api/livestock/:id/health-records - Create health observation record
router.post('/:id/health-records', auth, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ message: 'Animal not found' });
    }
    const animal = await Livestock.findOne({ _id: req.params.id, user: req.user.id });
    if (!animal) {
      return res.status(404).json({ message: 'Animal not found' });
    }

    const body = req.body || {};
    const resolvedFarmId = String(body.farmId || animal.farmId || '').trim() || null;
    if (resolvedFarmId && animal.farmId && String(animal.farmId) !== resolvedFarmId) {
      return res.status(404).json({ code: 'FARM_MISMATCH', message: 'Animal does not belong to selected farm.' });
    }
    if (resolvedFarmId) {
      const farm = await FarmPlot.findOne({
        farmId: resolvedFarmId,
        userId: req.user.id,
        cultivationStatus: { $ne: 'archived' },
      }).lean();
      if (!farm) {
        return res.status(404).json({ code: 'FARM_NOT_FOUND', message: 'Farm not found.' });
      }
    }

    const idempotencyKey = body.idempotencyKey ? String(body.idempotencyKey).trim() : undefined;
    if (idempotencyKey) {
      const existing = await MedicalRecord.findOne({ user: req.user.id, idempotencyKey }).lean();
      if (existing) {
        return res.status(200).json({ record: existing, idempotentHit: true, completedTaskId: null });
      }
    }

    const generalCondition = String(body.generalCondition || '').trim();
    if (!['no_concerns', 'showing_symptoms', 'not_sure'].includes(generalCondition)) {
      return res.status(400).json({
        code: 'INVALID_CONDITION',
        message: 'General condition must be no_concerns, showing_symptoms, or not_sure.',
      });
    }

    const observationDate = String(body.observationDate || getTodayIsoKolkata()).trim();
    if (!isValidIsoDate(observationDate)) {
      return res.status(400).json({ code: 'INVALID_OBSERVATION_DATE', message: 'Invalid observationDate (YYYY-MM-DD).' });
    }
    if (observationDate > getTodayIsoKolkata()) {
      return res.status(400).json({ code: 'FUTURE_DATE_REJECTED', message: 'Future observation dates are not allowed.' });
    }

    const appetite = body.appetite ? String(body.appetite).trim() : 'unknown';
    if (!['normal', 'reduced', 'not_eating', 'unknown'].includes(appetite)) {
      return res.status(400).json({ code: 'INVALID_APPETITE', message: 'Invalid appetite value.' });
    }

    const activityLevel = body.activityLevel ? String(body.activityLevel).trim() : 'unknown';
    if (!['active', 'less_active', 'weak', 'unknown'].includes(activityLevel)) {
      return res.status(400).json({ code: 'INVALID_ACTIVITY', message: 'Invalid activityLevel value.' });
    }

    const observedSymptoms = Array.isArray(body.observedSymptoms)
      ? Array.from(new Set(body.observedSymptoms.map((s) => String(s || '').trim()).filter(Boolean)))
      : [];
    for (const sym of observedSymptoms) {
      if (!ALLOWED_HEALTH_SYMPTOMS.has(sym)) {
        return res.status(400).json({ code: 'INVALID_SYMPTOM', message: `Unsupported symptom: ${sym}` });
      }
    }
    if (generalCondition === 'no_concerns' && observedSymptoms.length > 0) {
      return res.status(400).json({
        code: 'CONTRADICTORY_HEALTH_OBSERVATION',
        message: 'Cannot combine no_concerns with active observed symptoms.',
      });
    }

    let temperatureValue = null;
    if (body.temperatureValue !== undefined && body.temperatureValue !== null && body.temperatureValue !== '') {
      const tNum = Number(body.temperatureValue);
      if (!Number.isFinite(tNum) || tNum < 30 || tNum > 45) {
        return res.status(400).json({ code: 'INVALID_TEMPERATURE', message: 'Body temperature must be between 30 and 45 °C.' });
      }
      temperatureValue = Number(tNum.toFixed(1));
    }

    let weightValue = null;
    if (body.weightValue !== undefined && body.weightValue !== null && body.weightValue !== '') {
      const wNum = Number(body.weightValue);
      if (!Number.isFinite(wNum) || wNum <= 0 || wNum > 2000) {
        return res.status(400).json({ code: 'INVALID_WEIGHT', message: 'Body weight must be between 0.1 and 2000 kg.' });
      }
      weightValue = Number(wNum.toFixed(1));
    }

    const photos = Array.isArray(body.photos)
      ? body.photos.map((p) => String(p || '').trim()).filter(Boolean)
      : [];
    for (const p of photos) {
      if (/^(file|content|ph):/i.test(p)) {
        return res.status(400).json({
          code: 'INVALID_PHOTO_URI',
          message: 'Temporary device photo URIs cannot be saved directly. Upload the photo first.',
        });
      }
    }

    const vetConsulted = body.vetConsulted ? String(body.vetConsulted).trim() : 'not_recorded';
    if (!['yes', 'no', 'not_recorded'].includes(vetConsulted)) {
      return res.status(400).json({ code: 'INVALID_VET_CONSULTED', message: 'Invalid vetConsulted value.' });
    }

    const followUpDate = body.followUpDate ? String(body.followUpDate).trim() : null;
    if (followUpDate && !isValidIsoDate(followUpDate)) {
      return res.status(400).json({ code: 'INVALID_FOLLOW_UP_DATE', message: 'Invalid followUpDate (YYYY-MM-DD).' });
    }

    const hasUrgentConcern = observedSymptoms.some((s) => URGENT_SYMPTOMS.has(s));
    const conditionTitle =
      generalCondition === 'no_concerns'
        ? 'Health Observation — No concerns observed'
        : generalCondition === 'showing_symptoms'
        ? 'Health Observation — Symptoms observed'
        : 'Health Observation — Uncertain';

    const record = await MedicalRecord.create({
      user: req.user.id,
      farmId: resolvedFarmId,
      livestock: animal._id,
      type: 'HealthObservation',
      name: conditionTitle,
      reason: body.otherSymptomNotes ? String(body.otherSymptomNotes).trim() : '',
      status: 'COMPLETED',
      date: new Date(`${observationDate}T06:00:00.000Z`),
      observationDate,
      generalCondition,
      appetite,
      activityLevel,
      observedSymptoms,
      otherSymptomNotes: String(body.otherSymptomNotes || '').trim(),
      temperatureValue,
      temperatureUnit: temperatureValue !== null ? 'C' : null,
      weightValue,
      weightUnit: weightValue !== null ? 'kg' : null,
      photos,
      vetConsulted,
      vetDetails: {
        nameOrContact: vetConsulted === 'yes' ? String(body.vetDetails?.nameOrContact || '').trim() : '',
        advice: vetConsulted === 'yes' ? String(body.vetDetails?.advice || '').trim() : '',
      },
      followUpDate,
      nextDueDate: followUpDate ? new Date(`${followUpDate}T06:00:00.000Z`) : undefined,
      hasUrgentConcern,
      linkedTaskId: body.linkedTaskId ? String(body.linkedTaskId).trim() : null,
      idempotencyKey,
      cost: Number.isFinite(Number(body.cost)) && Number(body.cost) > 0 ? Number(body.cost) : 0,
      notes: String(body.notes || '').trim(),
    });

    if (Number(body.cost) > 0 && resolvedFarmId) {
      await syncSourceExpense({
        userId: req.user.id,
        farmId: resolvedFarmId,
        sourceModule: 'cattle_health',
        sourceEventId: `medical:${record._id.toString()}`,
        category: vetConsulted === 'yes' ? 'veterinary' : 'medicines',
        title: `${conditionTitle} — ${animal.name || animal.tagId || 'Cattle'}`,
        partyName: body.vetDetails?.nameOrContact ? String(body.vetDetails.nameOrContact).trim() : 'Veterinary Care',
        amountInr: Number(body.cost),
        transactionDate: observationDate,
        cattleIds: [animal._id],
        notes: String(body.notes || body.otherSymptomNotes || '').trim(),
      }).catch((e) => console.error('Health record finance sync warning:', e.message));
    }

    // Update animal summary without diagnosing diseases
    animal.healthSummary = {
      ...(animal.healthSummary || {}),
      farmerReportedStatus:
        generalCondition === 'no_concerns'
          ? 'no_concerns_observed'
          : generalCondition === 'showing_symptoms'
          ? 'symptoms_observed'
          : 'not_sure',
      knownConcerns:
        observedSymptoms.length > 0
          ? observedSymptoms.join(', ')
          : animal.healthSummary?.knownConcerns || null,
    };
    if (weightValue !== null) {
      animal.currentWeight = weightValue;
    }
    await animal.save();

    // Link & complete applicable cattle health observation task only when valid and unambiguous
    let completedTaskId = null;
    if (body.linkedTaskId) {
      const explicitTask = await Task.findOne({
        taskId: String(body.linkedTaskId).trim(),
        user: req.user.id,
        animalId: animal._id,
        ...(resolvedFarmId ? { farmId: resolvedFarmId } : {}),
      });
      if (explicitTask && isEligibleHealthObservationTask(explicitTask)) {
        explicitTask.status = 'done';
        explicitTask.completedDate = new Date();
        explicitTask.completedBy = req.user.id;
        explicitTask.linkedRecordType = 'MedicalRecord';
        explicitTask.linkedRecordId = String(record._id);
        explicitTask.activityRecordType = 'MedicalRecord';
        explicitTask.activityRecordId = String(record._id);
        await explicitTask.save();
        completedTaskId = explicitTask.taskId;
      }
    } else if (resolvedFarmId) {
      const candidateTasks = await Task.find({
        user: req.user.id,
        farmId: resolvedFarmId,
        animalId: animal._id,
        taskDomain: 'cattle_care',
        scheduledLocalDate: observationDate,
        status: { $ne: 'done' },
      });
      const eligible = candidateTasks.filter(isEligibleHealthObservationTask);
      if (eligible.length === 1) {
        eligible[0].status = 'done';
        eligible[0].completedDate = new Date();
        eligible[0].completedBy = req.user.id;
        eligible[0].linkedRecordType = 'MedicalRecord';
        eligible[0].linkedRecordId = String(record._id);
        eligible[0].activityRecordType = 'MedicalRecord';
        eligible[0].activityRecordId = String(record._id);
        await eligible[0].save();
        completedTaskId = eligible[0].taskId;
      }
    }

    return res.status(201).json({ record, idempotentHit: false, completedTaskId });
  } catch (err) {
    if (err.code === 11000 && req.body?.idempotencyKey) {
      const existing = await MedicalRecord.findOne({
        user: req.user.id,
        idempotencyKey: String(req.body.idempotencyKey).trim(),
      }).lean();
      if (existing) {
        return res.status(200).json({ record: existing, idempotentHit: true, completedTaskId: null });
      }
    }
    console.error('Error creating health record:', err);
    return res.status(500).json({ message: 'Server error saving health record' });
  }
});

// PATCH /api/livestock/:id/health-records/:recordId - Edit existing health record notes/follow-up
router.patch('/:id/health-records/:recordId', auth, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id) || !mongoose.Types.ObjectId.isValid(req.params.recordId)) {
      return res.status(404).json({ message: 'Record not found' });
    }
    const existing = await MedicalRecord.findOne({
      _id: req.params.recordId,
      livestock: req.params.id,
      user: req.user.id,
    });
    if (!existing) {
      return res.status(404).json({ message: 'Health record not found' });
    }
    const body = req.body || {};
    if (body.notes !== undefined) existing.notes = String(body.notes || '').trim();
    if (body.vetConsulted !== undefined && ['yes', 'no', 'not_recorded'].includes(String(body.vetConsulted))) {
      existing.vetConsulted = String(body.vetConsulted);
    }
    if (body.vetDetails !== undefined) {
      existing.vetDetails = {
        nameOrContact: String(body.vetDetails?.nameOrContact || '').trim(),
        advice: String(body.vetDetails?.advice || '').trim(),
      };
    }
    if (body.followUpDate !== undefined) {
      const fDate = body.followUpDate ? String(body.followUpDate).trim() : null;
      if (fDate && !isValidIsoDate(fDate)) {
        return res.status(400).json({ code: 'INVALID_FOLLOW_UP_DATE', message: 'Invalid followUpDate.' });
      }
      existing.followUpDate = fDate;
      existing.nextDueDate = fDate ? new Date(`${fDate}T06:00:00.000Z`) : undefined;
    }
    await existing.save();
    return res.json({ record: existing });
  } catch (err) {
    console.error('Error updating health record:', err);
    return res.status(500).json({ message: 'Server error while updating health record' });
  }
});

// ==================== FI2 FEED INVENTORY & ADD STOCK ROUTES ====================
async function verifyOwnedFarm(userId, farmId) {
  const clean = String(farmId || '').trim();
  if (!clean) return { error: { status: 400, code: 'FARM_REQUIRED', message: 'farmId is required.' } };
  const farm = await FarmPlot.findOne({
    farmId: clean,
    userId,
    cultivationStatus: { $ne: 'archived' },
  }).lean();
  if (!farm) return { error: { status: 404, code: 'FARM_NOT_FOUND', message: 'Farm not found.' } };
  return { farmId: clean, farm };
}

router.get('/feed-inventory', auth, async (req, res) => {
  try {
    const check = await verifyOwnedFarm(req.user.id, req.query.farmId);
    if (check.error) return res.status(check.error.status).json(check.error);
    const data = await getFarmInventory({ userId: req.user.id, farmId: check.farmId });
    return res.json(data);
  } catch (err) {
    console.error('Error fetching farm feed inventory:', err);
    return res.status(err.statusCode || 500).json({ code: err.code, message: err.message || 'Server error' });
  }
});

router.get('/feed-inventory/transactions', auth, async (req, res) => {
  try {
    const check = await verifyOwnedFarm(req.user.id, req.query.farmId);
    if (check.error) return res.status(check.error.status).json(check.error);
    const data = await getStockTransactions({
      userId: req.user.id,
      farmId: check.farmId,
      ingredientId: req.query.ingredientId ? String(req.query.ingredientId) : null,
      page: req.query.page,
      limit: req.query.limit,
    });
    return res.json(data);
  } catch (err) {
    console.error('Error fetching feed stock transactions:', err);
    return res.status(err.statusCode || 500).json({ code: err.code, message: err.message || 'Server error' });
  }
});

// ==================== FI5 FEED CONSUMPTION & COST ANALYTICS ====================
router.get('/feed-inventory/analytics', auth, async (req, res) => {
  try {
    const check = await verifyOwnedFarm(req.user.id, req.query.farmId);
    if (check.error) return res.status(check.error.status).json(check.error);
    const data = await getFeedAnalytics({
      userId: req.user.id,
      farmId: check.farmId,
      from: req.query.from ? String(req.query.from) : null,
      to: req.query.to ? String(req.query.to) : null,
      cattleId: req.query.cattleId ? String(req.query.cattleId) : null,
    });
    return res.json(data);
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({ code: err.code, message: err.message });
    }
    console.error('Error computing feed analytics:', err);
    return res.status(500).json({ message: 'Server error computing feed analytics' });
  }
});

// ==================== FI3 FEED USAGE & AUTOMATIC DEDUCTION ====================
router.post('/feed-inventory/usage', auth, async (req, res) => {
  try {
    const check = await verifyOwnedFarm(req.user.id, req.body?.farmId);
    if (check.error) return res.status(check.error.status).json(check.error);
    const result = await recordFeedUsage({
      userId: req.user.id,
      farmId: check.farmId,
      payload: req.body || {},
    });

    let completedTaskId = null;
    const linkedTaskId = req.body?.linkedTaskId ? String(req.body.linkedTaskId).trim() : '';
    if (linkedTaskId && result?.usage) {
      const linkedTask = await Task.findOne({
        taskId: linkedTaskId,
        user: req.user.id,
        farmId: check.farmId,
      });
      if (linkedTask && linkedTask.status !== 'done') {
        const usageId = String(result.usage.usageId || result.usage._id || '');
        linkedTask.status = 'done';
        linkedTask.completedDate = new Date();
        linkedTask.completedBy = req.user.id;
        linkedTask.linkedRecordType = 'FeedUsageRecord';
        linkedTask.linkedRecordId = usageId;
        linkedTask.activityRecordType = 'FeedUsageRecord';
        linkedTask.activityRecordId = usageId;
        await linkedTask.save();
        completedTaskId = linkedTask.taskId;
      }
    }

    return res.status(result.idempotentHit ? 200 : 201).json({ ...result, completedTaskId });
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({ code: err.code, message: err.message, details: err.details });
    }
    console.error('Error recording feed usage:', err);
    return res.status(500).json({ message: 'Server error recording feed usage' });
  }
});

router.get('/feed-inventory/usage', auth, async (req, res) => {
  try {
    const check = await verifyOwnedFarm(req.user.id, req.query.farmId);
    if (check.error) return res.status(check.error.status).json(check.error);
    const data = await listFeedUsageHistory({
      userId: req.user.id,
      farmId: check.farmId,
      cattleId: req.query.cattleId ? String(req.query.cattleId) : null,
      ingredientId: req.query.ingredientId ? String(req.query.ingredientId) : null,
      startDate: req.query.startDate ? String(req.query.startDate) : null,
      endDate: req.query.endDate ? String(req.query.endDate) : null,
      page: req.query.page,
      limit: req.query.limit,
    });
    return res.json(data);
  } catch (err) {
    console.error('Error listing feed usage history:', err);
    return res.status(err.statusCode || 500).json({ code: err.code, message: err.message || 'Server error' });
  }
});

router.get('/feed-inventory/usage/:usageId', auth, async (req, res) => {
  try {
    const check = await verifyOwnedFarm(req.user.id, req.query.farmId);
    if (check.error) return res.status(check.error.status).json(check.error);
    const record = await getFeedUsageById({
      userId: req.user.id,
      farmId: check.farmId,
      usageId: String(req.params.usageId || '').trim(),
    });
    return res.json({ record });
  } catch (err) {
    return res.status(err.statusCode || 500).json({ code: err.code, message: err.message || 'Server error' });
  }
});

// ==================== FI4 WASTAGE & STOCK CORRECTION ====================
router.post('/feed-inventory/wastage', auth, async (req, res) => {
  try {
    const check = await verifyOwnedFarm(req.user.id, req.body?.farmId);
    if (check.error) return res.status(check.error.status).json(check.error);
    const result = await recordFeedWastage({
      userId: req.user.id,
      farmId: check.farmId,
      payload: req.body || {},
    });
    return res.status(result.idempotentHit ? 200 : 201).json(result);
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({ code: err.code, message: err.message, details: err.details });
    }
    console.error('Error recording feed wastage:', err);
    return res.status(500).json({ message: 'Server error recording feed wastage' });
  }
});

router.post('/feed-inventory/corrections', auth, async (req, res) => {
  try {
    const check = await verifyOwnedFarm(req.user.id, req.body?.farmId);
    if (check.error) return res.status(check.error.status).json(check.error);
    const result = await recordStockCorrection({
      userId: req.user.id,
      farmId: check.farmId,
      payload: req.body || {},
    });
    return res.status(result.idempotentHit ? 200 : 201).json(result);
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({ code: err.code, message: err.message, details: err.details });
    }
    console.error('Error recording stock correction:', err);
    return res.status(500).json({ message: 'Server error recording stock correction' });
  }
});

// ==================== FI6 ALERTS, COVERAGE, REMINDERS & PREFERENCES ====================
router.get('/feed-inventory/alerts/summary', auth, async (req, res) => {
  try {
    const check = await verifyOwnedFarm(req.user.id, req.query.farmId);
    if (check.error) return res.status(check.error.status).json(check.error);
    const summary = await getFeedAlertSummary({ userId: req.user.id, farmId: check.farmId });
    return res.json(summary);
  } catch (err) {
    console.error('Error fetching feed alert summary:', err);
    return res.status(err.statusCode || 500).json({ code: err.code, message: err.message || 'Server error' });
  }
});

router.get('/feed-inventory/alerts', auth, async (req, res) => {
  try {
    const check = await verifyOwnedFarm(req.user.id, req.query.farmId);
    if (check.error) return res.status(check.error.status).json(check.error);
    const data = await listFeedAlerts({
      userId: req.user.id,
      farmId: check.farmId,
      filter: req.query.filter ? String(req.query.filter) : 'all',
      readFilter: req.query.readFilter ? String(req.query.readFilter) : 'all',
      page: req.query.page,
      limit: req.query.limit,
    });
    return res.json(data);
  } catch (err) {
    console.error('Error listing feed alerts:', err);
    return res.status(err.statusCode || 500).json({ code: err.code, message: err.message || 'Server error' });
  }
});

router.patch('/feed-inventory/alerts/:alertId/read', auth, async (req, res) => {
  try {
    const check = await verifyOwnedFarm(req.user.id, req.body?.farmId || req.query.farmId);
    if (check.error) return res.status(check.error.status).json(check.error);
    const alert = await markFeedAlertRead({
      userId: req.user.id,
      farmId: check.farmId,
      alertId: String(req.params.alertId || '').trim(),
    });
    return res.json({ alert });
  } catch (err) {
    return res.status(err.statusCode || 500).json({ code: err.code, message: err.message || 'Server error' });
  }
});

router.post('/feed-inventory/alerts/mark-all-read', auth, async (req, res) => {
  try {
    const check = await verifyOwnedFarm(req.user.id, req.body?.farmId || req.query.farmId);
    if (check.error) return res.status(check.error.status).json(check.error);
    const result = await markAllFeedAlertsRead({ userId: req.user.id, farmId: check.farmId });
    return res.json(result);
  } catch (err) {
    return res.status(err.statusCode || 500).json({ code: err.code, message: err.message || 'Server error' });
  }
});

router.get('/feed-inventory/notification-settings', auth, async (req, res) => {
  try {
    const check = await verifyOwnedFarm(req.user.id, req.query.farmId);
    if (check.error) return res.status(check.error.status).json(check.error);
    const settings = await getNotificationSettings({ userId: req.user.id, farmId: check.farmId });
    return res.json({ settings });
  } catch (err) {
    return res.status(err.statusCode || 500).json({ code: err.code, message: err.message || 'Server error' });
  }
});

router.patch('/feed-inventory/notification-settings', auth, async (req, res) => {
  try {
    const check = await verifyOwnedFarm(req.user.id, req.body?.farmId);
    if (check.error) return res.status(check.error.status).json(check.error);
    const settings = await updateNotificationSettings({
      userId: req.user.id,
      farmId: check.farmId,
      payload: req.body || {},
    });
    return res.json({ settings });
  } catch (err) {
    return res.status(err.statusCode || 500).json({ code: err.code, message: err.message || 'Server error' });
  }
});

router.get('/feed-inventory/coverage', auth, async (req, res) => {
  try {
    const check = await verifyOwnedFarm(req.user.id, req.query.farmId);
    if (check.error) return res.status(check.error.status).json(check.error);
    const coverage = await getFarmStockCoverage({ userId: req.user.id, farmId: check.farmId });
    return res.json(coverage);
  } catch (err) {
    return res.status(err.statusCode || 500).json({ code: err.code, message: err.message || 'Server error' });
  }
});

router.get('/feed-inventory/reminders', auth, async (req, res) => {
  try {
    const check = await verifyOwnedFarm(req.user.id, req.query.farmId);
    if (check.error) return res.status(check.error.status).json(check.error);
    const data = await listReplenishmentReminders({ userId: req.user.id, farmId: check.farmId });
    return res.json(data);
  } catch (err) {
    return res.status(err.statusCode || 500).json({ code: err.code, message: err.message || 'Server error' });
  }
});

router.post('/feed-inventory/reminders', auth, async (req, res) => {
  try {
    const check = await verifyOwnedFarm(req.user.id, req.body?.farmId);
    if (check.error) return res.status(check.error.status).json(check.error);
    const result = await createReplenishmentReminder({
      userId: req.user.id,
      farmId: check.farmId,
      payload: req.body || {},
    });
    return res.status(result.idempotentHit ? 200 : 201).json(result);
  } catch (err) {
    return res.status(err.statusCode || 500).json({ code: err.code, message: err.message || 'Server error' });
  }
});

router.patch('/feed-inventory/reminders/:reminderId', auth, async (req, res) => {
  try {
    const check = await verifyOwnedFarm(req.user.id, req.body?.farmId || req.query.farmId);
    if (check.error) return res.status(check.error.status).json(check.error);
    const result = await updateReplenishmentReminder({
      userId: req.user.id,
      farmId: check.farmId,
      reminderId: String(req.params.reminderId || '').trim(),
      payload: req.body || {},
    });
    return res.json(result);
  } catch (err) {
    return res.status(err.statusCode || 500).json({ code: err.code, message: err.message || 'Server error' });
  }
});

router.delete('/feed-inventory/reminders/:reminderId', auth, async (req, res) => {
  try {
    const check = await verifyOwnedFarm(req.user.id, req.query.farmId || req.body?.farmId);
    if (check.error) return res.status(check.error.status).json(check.error);
    const result = await deleteReplenishmentReminder({
      userId: req.user.id,
      farmId: check.farmId,
      reminderId: String(req.params.reminderId || '').trim(),
    });
    return res.json(result);
  } catch (err) {
    return res.status(err.statusCode || 500).json({ code: err.code, message: err.message || 'Server error' });
  }
});

// ==================== FI7 FINANCE INTEGRATION & RECONCILIATION ====================
router.get('/feed-inventory/finance-reconciliation', auth, async (req, res) => {
  try {
    const check = await verifyOwnedFarm(req.user.id, req.query.farmId);
    if (check.error) return res.status(check.error.status).json(check.error);
    const data = await getFinanceReconciliationList({ userId: req.user.id, farmId: check.farmId });
    return res.json(data);
  } catch (err) {
    return res.status(err.statusCode || 500).json({ code: err.code, message: err.message || 'Server error' });
  }
});

router.get('/feed-inventory/transactions/:movementId/finance', auth, async (req, res) => {
  try {
    const check = await verifyOwnedFarm(req.user.id, req.query.farmId);
    if (check.error) return res.status(check.error.status).json(check.error);
    const data = await getLinkedFinanceEntry({
      userId: req.user.id,
      farmId: check.farmId,
      movementId: String(req.params.movementId || '').trim(),
    });
    return res.json(data);
  } catch (err) {
    return res.status(err.statusCode || 500).json({ code: err.code, message: err.message || 'Server error' });
  }
});

router.post('/feed-inventory/transactions/:movementId/create-expense', auth, async (req, res) => {
  try {
    const check = await verifyOwnedFarm(req.user.id, req.body?.farmId || req.query.farmId);
    if (check.error) return res.status(check.error.status).json(check.error);
    const result = await syncPurchaseToFarmFinance({
      userId: req.user.id,
      farmId: check.farmId,
      movementId: String(req.params.movementId || '').trim(),
    });
    return res.status(result.ok ? 200 : 502).json(result);
  } catch (err) {
    return res.status(err.statusCode || 500).json({ code: err.code, message: err.message || 'Server error' });
  }
});

router.post('/feed-inventory/transactions/:movementId/link-expense', auth, async (req, res) => {
  try {
    const check = await verifyOwnedFarm(req.user.id, req.body?.farmId);
    if (check.error) return res.status(check.error.status).json(check.error);
    const result = await linkExistingManualExpense({
      userId: req.user.id,
      farmId: check.farmId,
      movementId: String(req.params.movementId || '').trim(),
      entryId: String(req.body?.entryId || '').trim(),
    });
    return res.json(result);
  } catch (err) {
    return res.status(err.statusCode || 500).json({ code: err.code, message: err.message || 'Server error' });
  }
});

router.post('/feed-inventory/transactions/:movementId/skip-finance', auth, async (req, res) => {
  try {
    const check = await verifyOwnedFarm(req.user.id, req.body?.farmId);
    if (check.error) return res.status(check.error.status).json(check.error);
    const result = await skipFinanceForMovement({
      userId: req.user.id,
      farmId: check.farmId,
      movementId: String(req.params.movementId || '').trim(),
    });
    return res.json(result);
  } catch (err) {
    return res.status(err.statusCode || 500).json({ code: err.code, message: err.message || 'Server error' });
  }
});

router.get('/feed-inventory/:ingredientId', auth, async (req, res) => {
  try {
    const check = await verifyOwnedFarm(req.user.id, req.query.farmId);
    if (check.error) return res.status(check.error.status).json(check.error);
    const data = await getIngredientInventory({
      userId: req.user.id,
      farmId: check.farmId,
      ingredientId: String(req.params.ingredientId || '').trim(),
    });
    return res.json(data);
  } catch (err) {
    return res.status(err.statusCode || 500).json({ code: err.code, message: err.message || 'Server error' });
  }
});

router.post('/feed-inventory/stock-additions', auth, async (req, res) => {
  try {
    const check = await verifyOwnedFarm(req.user.id, req.body?.farmId);
    if (check.error) return res.status(check.error.status).json(check.error);
    const result = await addFeedStock({
      userId: req.user.id,
      farmId: check.farmId,
      payload: req.body || {},
    });
    return res.status(result.idempotentHit ? 200 : 201).json(result);
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({ code: err.code, message: err.message });
    }
    console.error('Error adding feed stock:', err);
    return res.status(500).json({ message: 'Server error adding feed stock' });
  }
});

router.patch('/feed-inventory/:ingredientId/threshold', auth, async (req, res) => {
  try {
    const check = await verifyOwnedFarm(req.user.id, req.body?.farmId);
    if (check.error) return res.status(check.error.status).json(check.error);
    const item = await updateLowStockThreshold({
      userId: req.user.id,
      farmId: check.farmId,
      ingredientId: String(req.params.ingredientId || '').trim(),
      lowStockThreshold: req.body?.lowStockThreshold,
      unit: req.body?.unit,
    });
    return res.json({ item });
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({ code: err.code, message: err.message });
    }
    console.error('Error updating low stock threshold:', err);
    return res.status(500).json({ message: 'Server error updating threshold' });
  }
});

// ==================== MILK PRODUCTION, ALLOCATIONS & SALES ====================
router.get('/milk-production/eligible-cattle', auth, async (req, res) => {
  try {
    const check = await verifyOwnedFarm(req.user.id, req.query.farmId);
    if (check.error) return res.status(check.error.status).json(check.error);
    const data = await getEligibleCattleForMilk({
      userId: req.user.id,
      farmId: check.farmId,
      date: req.query.date ? String(req.query.date) : null,
    });
    return res.json(data);
  } catch (err) {
    return res.status(err.statusCode || 500).json({ code: err.code, message: err.message || 'Server error' });
  }
});

router.get('/milk-production/summary', auth, async (req, res) => {
  try {
    const check = await verifyOwnedFarm(req.user.id, req.query.farmId);
    if (check.error) return res.status(check.error.status).json(check.error);
    const data = await getMilkDashboardSummary({
      userId: req.user.id,
      farmId: check.farmId,
      from: req.query.from ? String(req.query.from) : null,
      to: req.query.to ? String(req.query.to) : null,
    });
    return res.json(data);
  } catch (err) {
    return res.status(err.statusCode || 500).json({ code: err.code, message: err.message || 'Server error' });
  }
});

router.get('/milk-production/analytics', auth, async (req, res) => {
  try {
    const check = await verifyOwnedFarm(req.user.id, req.query.farmId);
    if (check.error) return res.status(check.error.status).json(check.error);
    const data = await getMilkAnalytics({
      userId: req.user.id,
      farmId: check.farmId,
      from: req.query.from ? String(req.query.from) : null,
      to: req.query.to ? String(req.query.to) : null,
      cattleId: req.query.cattleId ? String(req.query.cattleId) : null,
    });
    return res.json(data);
  } catch (err) {
    return res.status(err.statusCode || 500).json({ code: err.code, message: err.message || 'Server error' });
  }
});

router.get('/milk-production', auth, async (req, res) => {
  try {
    const check = await verifyOwnedFarm(req.user.id, req.query.farmId);
    if (check.error) return res.status(check.error.status).json(check.error);
    const data = await listMilkProductionHistory({
      userId: req.user.id,
      farmId: check.farmId,
      cattleId: req.query.cattleId ? String(req.query.cattleId) : null,
      from: req.query.from ? String(req.query.from) : null,
      to: req.query.to ? String(req.query.to) : null,
      session: req.query.session ? String(req.query.session) : null,
      page: req.query.page,
      limit: req.query.limit,
    });
    return res.json(data);
  } catch (err) {
    return res.status(err.statusCode || 500).json({ code: err.code, message: err.message || 'Server error' });
  }
});

router.post('/milk-production', auth, async (req, res) => {
  try {
    const check = await verifyOwnedFarm(req.user.id, req.body?.farmId);
    if (check.error) return res.status(check.error.status).json(check.error);
    const result = await recordMilkProduction({
      userId: req.user.id,
      farmId: check.farmId,
      payload: req.body || {},
    });
    return res.status(result.idempotentHit ? 200 : 201).json(result);
  } catch (err) {
    return res.status(err.statusCode || 500).json({ code: err.code, message: err.message || 'Server error' });
  }
});

router.get('/milk-production/:recordId', auth, async (req, res) => {
  try {
    const check = await verifyOwnedFarm(req.user.id, req.query.farmId);
    if (check.error) return res.status(check.error.status).json(check.error);
    const record = await getMilkRecordById({
      userId: req.user.id,
      farmId: check.farmId,
      recordId: String(req.params.recordId || '').trim(),
    });
    return res.json({ record });
  } catch (err) {
    return res.status(err.statusCode || 500).json({ code: err.code, message: err.message || 'Server error' });
  }
});

router.patch('/milk-production/:recordId', auth, async (req, res) => {
  try {
    const check = await verifyOwnedFarm(req.user.id, req.body?.farmId || req.query.farmId);
    if (check.error) return res.status(check.error.status).json(check.error);
    const record = await correctMilkProductionRecord({
      userId: req.user.id,
      farmId: check.farmId,
      recordId: String(req.params.recordId || '').trim(),
      payload: req.body || {},
    });
    return res.json({ record });
  } catch (err) {
    return res.status(err.statusCode || 500).json({ code: err.code, message: err.message || 'Server error' });
  }
});

router.post('/milk-allocations', auth, async (req, res) => {
  try {
    const check = await verifyOwnedFarm(req.user.id, req.body?.farmId);
    if (check.error) return res.status(check.error.status).json(check.error);
    const result = await recordMilkAllocation({
      userId: req.user.id,
      farmId: check.farmId,
      payload: req.body || {},
    });
    return res.status(result.idempotentHit ? 200 : 201).json(result);
  } catch (err) {
    return res.status(err.statusCode || 500).json({ code: err.code, message: err.message || 'Server error' });
  }
});

router.get('/milk-sales/summary', auth, async (req, res) => {
  try {
    const check = await verifyOwnedFarm(req.user.id, req.query.farmId);
    if (check.error) return res.status(check.error.status).json(check.error);
    const data = await getMilkSalesSummary({
      userId: req.user.id,
      farmId: check.farmId,
      date: req.query.date ? String(req.query.date) : null,
    });
    return res.json(data);
  } catch (err) {
    return res.status(err.statusCode || 500).json({ code: err.code, message: err.message || 'Server error' });
  }
});

router.get('/milk-sales', auth, async (req, res) => {
  try {
    const check = await verifyOwnedFarm(req.user.id, req.query.farmId);
    if (check.error) return res.status(check.error.status).json(check.error);
    const data = await getMilkSalesSummary({
      userId: req.user.id,
      farmId: check.farmId,
      date: req.query.date ? String(req.query.date) : null,
    });
    return res.json({ sales: data.sales, summary: data });
  } catch (err) {
    return res.status(err.statusCode || 500).json({ code: err.code, message: err.message || 'Server error' });
  }
});

router.post('/milk-sales', auth, async (req, res) => {
  try {
    const check = await verifyOwnedFarm(req.user.id, req.body?.farmId);
    if (check.error) return res.status(check.error.status).json(check.error);
    const result = await recordMilkSale({
      userId: req.user.id,
      farmId: check.farmId,
      payload: req.body || {},
    });
    return res.status(result.idempotentHit ? 200 : 201).json(result);
  } catch (err) {
    return res.status(err.statusCode || 500).json({ code: err.code, message: err.message || 'Server error' });
  }
});

router.post('/milk-sales/:saleId/payments', auth, async (req, res) => {
  try {
    const check = await verifyOwnedFarm(req.user.id, req.body?.farmId || req.query.farmId);
    if (check.error) return res.status(check.error.status).json(check.error);
    const result = await recordMilkSalePayment({
      userId: req.user.id,
      farmId: check.farmId,
      saleId: String(req.params.saleId || '').trim(),
      payload: req.body || {},
    });
    return res.status(result.idempotentHit ? 200 : 200).json(result);
  } catch (err) {
    return res.status(err.statusCode || 500).json({ code: err.code, message: err.message || 'Server error' });
  }
});

// ==================== DAIRY INCOME & EXPENSES (UNIFIED LEDGER) ====================
router.get('/dairy-finance/summary', auth, async (req, res) => {
  try {
    const check = await verifyOwnedFarm(req.user.id, req.query.farmId);
    if (check.error) return res.status(check.error.status).json(check.error);
    const data = await getDairyFinanceSummaryAndAnalytics({
      userId: req.user.id,
      farmId: check.farmId,
      from: req.query.from ? String(req.query.from) : null,
      to: req.query.to ? String(req.query.to) : null,
    });
    return res.json(data);
  } catch (err) {
    return res.status(err.statusCode || 500).json({ code: err.code, message: err.message || 'Server error' });
  }
});

router.get('/dairy-finance/analytics', auth, async (req, res) => {
  try {
    const check = await verifyOwnedFarm(req.user.id, req.query.farmId);
    if (check.error) return res.status(check.error.status).json(check.error);
    const data = await getDairyFinanceSummaryAndAnalytics({
      userId: req.user.id,
      farmId: check.farmId,
      from: req.query.from ? String(req.query.from) : null,
      to: req.query.to ? String(req.query.to) : null,
    });
    return res.json(data);
  } catch (err) {
    return res.status(err.statusCode || 500).json({ code: err.code, message: err.message || 'Server error' });
  }
});

router.get('/dairy-finance/reports/export', auth, async (req, res) => {
  try {
    const check = await verifyOwnedFarm(req.user.id, req.query.farmId);
    if (check.error) return res.status(check.error.status).json(check.error);
    const format = String(req.query.format || 'csv').toLowerCase() === 'pdf' ? 'pdf' : 'csv';
    const out = await generateFinanceReportExport({
      userId: req.user.id,
      farmId: check.farmId,
      reportType: req.query.reportType ? String(req.query.reportType) : 'complete',
      from: req.query.from ? String(req.query.from) : null,
      to: req.query.to ? String(req.query.to) : null,
      format,
      lang: req.query.lang === 'ta' ? 'ta' : 'en',
    });
    res.setHeader('Content-Type', out.mimeType);
    res.setHeader('Content-Disposition', `attachment; filename="${out.filename}"`);
    return res.send(out.buffer);
  } catch (err) {
    return res.status(err.statusCode || 500).json({ code: err.code, message: err.message || 'Server error' });
  }
});

router.get('/dairy-finance/reports', auth, async (req, res) => {
  try {
    const check = await verifyOwnedFarm(req.user.id, req.query.farmId);
    if (check.error) return res.status(check.error.status).json(check.error);
    const data = await getDairyFinanceSummaryAndAnalytics({
      userId: req.user.id,
      farmId: check.farmId,
      from: req.query.from ? String(req.query.from) : null,
      to: req.query.to ? String(req.query.to) : null,
    });
    return res.json(data);
  } catch (err) {
    return res.status(err.statusCode || 500).json({ code: err.code, message: err.message || 'Server error' });
  }
});

router.get('/dairy-finance/receivables', auth, async (req, res) => {
  try {
    const check = await verifyOwnedFarm(req.user.id, req.query.farmId);
    if (check.error) return res.status(check.error.status).json(check.error);
    const data = await listDairyTransactions({
      userId: req.user.id,
      farmId: check.farmId,
      type: 'income',
      limit: 200,
    });
    return res.json({ receivables: data.transactions.filter((t) => t.outstandingAmountInr > 0) });
  } catch (err) {
    return res.status(err.statusCode || 500).json({ code: err.code, message: err.message || 'Server error' });
  }
});

router.get('/dairy-finance/payables', auth, async (req, res) => {
  try {
    const check = await verifyOwnedFarm(req.user.id, req.query.farmId);
    if (check.error) return res.status(check.error.status).json(check.error);
    const data = await listDairyTransactions({
      userId: req.user.id,
      farmId: check.farmId,
      type: 'expense',
      limit: 200,
    });
    return res.json({ payables: data.transactions.filter((t) => t.outstandingAmountInr > 0) });
  } catch (err) {
    return res.status(err.statusCode || 500).json({ code: err.code, message: err.message || 'Server error' });
  }
});

router.get('/dairy-finance/milk-payments', auth, async (req, res) => {
  try {
    const check = await verifyOwnedFarm(req.user.id, req.query.farmId);
    if (check.error) return res.status(check.error.status).json(check.error);
    const data = await listDairyTransactions({
      userId: req.user.id,
      farmId: check.farmId,
      type: 'income',
      limit: 200,
    });
    const milkSales = data.transactions.filter(
      (t) => t.category === 'milk_sales' || t.category === 'milk_sale'
    );
    return res.json({ milkPayments: milkSales });
  } catch (err) {
    return res.status(err.statusCode || 500).json({ code: err.code, message: err.message || 'Server error' });
  }
});

router.post('/dairy-finance/income', auth, async (req, res) => {
  try {
    const check = await verifyOwnedFarm(req.user.id, req.body?.farmId);
    if (check.error) return res.status(check.error.status).json(check.error);
    const result = await createDairyTransaction({
      userId: req.user.id,
      farmId: check.farmId,
      type: 'income',
      payload: req.body || {},
    });
    return res.status(result.idempotentHit ? 200 : 201).json(result);
  } catch (err) {
    return res.status(err.statusCode || 500).json({ code: err.code, message: err.message || 'Server error' });
  }
});

router.post('/dairy-finance/expenses', auth, async (req, res) => {
  try {
    const check = await verifyOwnedFarm(req.user.id, req.body?.farmId);
    if (check.error) return res.status(check.error.status).json(check.error);
    const result = await createDairyTransaction({
      userId: req.user.id,
      farmId: check.farmId,
      type: 'expense',
      payload: req.body || {},
    });
    return res.status(result.idempotentHit ? 200 : 201).json(result);
  } catch (err) {
    return res.status(err.statusCode || 500).json({ code: err.code, message: err.message || 'Server error' });
  }
});

router.get('/dairy-finance/transactions', auth, async (req, res) => {
  try {
    const check = await verifyOwnedFarm(req.user.id, req.query.farmId);
    if (check.error) return res.status(check.error.status).json(check.error);
    const data = await listDairyTransactions({
      userId: req.user.id,
      farmId: check.farmId,
      from: req.query.from ? String(req.query.from) : null,
      to: req.query.to ? String(req.query.to) : null,
      type: req.query.type ? String(req.query.type) : null,
      category: req.query.category ? String(req.query.category) : null,
      paymentStatus: req.query.paymentStatus ? String(req.query.paymentStatus) : null,
      cattleId: req.query.cattleId ? String(req.query.cattleId) : null,
      search: req.query.search ? String(req.query.search) : null,
      sort: req.query.sort ? String(req.query.sort) : 'newest',
      page: req.query.page,
      limit: req.query.limit,
    });
    return res.json(data);
  } catch (err) {
    return res.status(err.statusCode || 500).json({ code: err.code, message: err.message || 'Server error' });
  }
});

router.get('/dairy-finance/transactions/:transactionId/payments', auth, async (req, res) => {
  try {
    const check = await verifyOwnedFarm(req.user.id, req.query.farmId);
    if (check.error) return res.status(check.error.status).json(check.error);
    const tx = await getDairyTransactionDetails({
      userId: req.user.id,
      farmId: check.farmId,
      transactionId: String(req.params.transactionId || '').trim(),
    });
    return res.json({ payments: tx.payments || [] });
  } catch (err) {
    return res.status(err.statusCode || 500).json({ code: err.code, message: err.message || 'Server error' });
  }
});

router.post('/dairy-finance/transactions/:transactionId/payments', auth, async (req, res) => {
  try {
    const check = await verifyOwnedFarm(req.user.id, req.body?.farmId || req.query.farmId);
    if (check.error) return res.status(check.error.status).json(check.error);
    const result = await recordTransactionPayment({
      userId: req.user.id,
      farmId: check.farmId,
      transactionId: String(req.params.transactionId || '').trim(),
      payload: req.body || {},
    });
    return res.status(result.idempotentHit ? 200 : 201).json(result);
  } catch (err) {
    return res.status(err.statusCode || 500).json({ code: err.code, message: err.message || 'Server error' });
  }
});

router.post('/dairy-finance/transactions/:transactionId/void', auth, async (req, res) => {
  try {
    const check = await verifyOwnedFarm(req.user.id, req.body?.farmId || req.query.farmId);
    if (check.error) return res.status(check.error.status).json(check.error);
    const transaction = await voidDairyTransaction({
      userId: req.user.id,
      farmId: check.farmId,
      transactionId: String(req.params.transactionId || '').trim(),
      reason: req.body?.reason,
    });
    return res.json({ transaction });
  } catch (err) {
    return res.status(err.statusCode || 500).json({ code: err.code, message: err.message || 'Server error' });
  }
});

router.get('/dairy-finance/transactions/:transactionId', auth, async (req, res) => {
  try {
    const check = await verifyOwnedFarm(req.user.id, req.query.farmId);
    if (check.error) return res.status(check.error.status).json(check.error);
    const transaction = await getDairyTransactionDetails({
      userId: req.user.id,
      farmId: check.farmId,
      transactionId: String(req.params.transactionId || '').trim(),
    });
    return res.json({ transaction });
  } catch (err) {
    return res.status(err.statusCode || 500).json({ code: err.code, message: err.message || 'Server error' });
  }
});

router.patch('/dairy-finance/transactions/:transactionId', auth, async (req, res) => {
  try {
    const check = await verifyOwnedFarm(req.user.id, req.body?.farmId || req.query.farmId);
    if (check.error) return res.status(check.error.status).json(check.error);
    const transaction = await correctDairyTransaction({
      userId: req.user.id,
      farmId: check.farmId,
      transactionId: String(req.params.transactionId || '').trim(),
      payload: req.body || {},
    });
    return res.json({ transaction });
  } catch (err) {
    return res.status(err.statusCode || 500).json({ code: err.code, message: err.message || 'Server error' });
  }
});

// ==================== FEED QUALITY INSPECTIONS ====================
router.get('/feed/inspections', auth, async (req, res) => {
  try {
    const check = await verifyOwnedFarm(req.user.id, req.query.farmId);
    if (check.error) return res.status(check.error.status).json(check.error);
    const query = { user: req.user.id, farmId: check.farmId };
    if (req.query.animalId && mongoose.Types.ObjectId.isValid(String(req.query.animalId))) {
      query.animalId = String(req.query.animalId);
    }
    const records = await FeedQualityInspection.find(query)
      .sort({ inspectionDate: -1, createdAt: -1 })
      .limit(50)
      .lean();
    return res.json({ records });
  } catch (err) {
    return res.status(err.statusCode || 500).json({ code: err.code, message: err.message || 'Server error' });
  }
});

router.post('/feed/inspections', auth, async (req, res) => {
  try {
    const check = await verifyOwnedFarm(req.user.id, req.body?.farmId);
    if (check.error) return res.status(check.error.status).json(check.error);
    const body = req.body || {};

    const idempotencyKey = body.idempotencyKey ? String(body.idempotencyKey).trim() : undefined;
    if (idempotencyKey) {
      const existing = await FeedQualityInspection.findOne({ user: req.user.id, idempotencyKey }).lean();
      if (existing) {
        return res.status(200).json({ record: existing, idempotentHit: true, completedTaskId: null });
      }
    }

    let animal = null;
    if (body.animalId) {
      if (!mongoose.Types.ObjectId.isValid(String(body.animalId))) {
        return res.status(400).json({ code: 'INVALID_ANIMAL_ID', message: 'Invalid animalId.' });
      }
      animal = await Livestock.findOne({
        _id: body.animalId,
        user: req.user.id,
        farmId: check.farmId,
      }).lean();
      if (!animal) {
        return res.status(404).json({ code: 'ANIMAL_NOT_FOUND', message: 'Animal not found in selected farm.' });
      }
    }

    const inspectionDate = String(body.inspectionDate || getTodayIsoKolkata()).trim();
    if (!isValidIsoDate(inspectionDate)) {
      return res.status(400).json({ code: 'INVALID_DATE', message: 'Invalid inspectionDate (YYYY-MM-DD).' });
    }
    if (inspectionDate > getTodayIsoKolkata()) {
      return res.status(400).json({ code: 'FUTURE_DATE_REJECTED', message: 'Future inspection dates are not allowed.' });
    }

    const freshness = String(body.freshness || '').trim();
    const moistureObservation = String(body.moistureObservation || '').trim();
    const storageCondition = String(body.storageCondition || '').trim();
    const inspectionResult = String(body.inspectionResult || '').trim();
    if (!['fresh', 'fair', 'stale'].includes(freshness)) {
      return res.status(400).json({ code: 'INVALID_FRESHNESS', message: 'Freshness must be fresh, fair, or stale.' });
    }
    if (typeof body.visibleMold !== 'boolean' || typeof body.unusualSmell !== 'boolean') {
      return res.status(400).json({ code: 'INVALID_MOLD_OR_SMELL', message: 'visibleMold and unusualSmell must be boolean.' });
    }
    if (!['dry', 'slightly_damp', 'wet'].includes(moistureObservation)) {
      return res.status(400).json({ code: 'INVALID_MOISTURE', message: 'Invalid moistureObservation.' });
    }
    if (!['clean_dry', 'needs_ventilation', 'exposed_damp'].includes(storageCondition)) {
      return res.status(400).json({ code: 'INVALID_STORAGE_CONDITION', message: 'Invalid storageCondition.' });
    }
    if (!['safe_to_feed', 'use_with_caution', 'do_not_feed'].includes(inspectionResult)) {
      return res.status(400).json({ code: 'INVALID_INSPECTION_RESULT', message: 'Invalid inspectionResult.' });
    }

    const linkedTaskId = body.linkedTaskId ? String(body.linkedTaskId).trim() : null;
    if (linkedTaskId) {
      const explicitTask = await Task.findOne({
        taskId: linkedTaskId,
        user: req.user.id,
        farmId: check.farmId,
      }).lean();
      if (!explicitTask) {
        return res.status(404).json({ code: 'TASK_NOT_FOUND', message: 'Linked task not found in selected farm.' });
      }
      if (explicitTask.animalId && animal && String(explicitTask.animalId) !== String(animal._id)) {
        return res.status(400).json({ code: 'ANIMAL_MISMATCH', message: 'Inspection animal does not match linked task animal.' });
      }
    }

    const record = await FeedQualityInspection.create({
      user: req.user.id,
      farmId: check.farmId,
      animalId: animal ? animal._id : null,
      animalName: animal ? animal.name || animal.tagId || '' : String(body.animalName || '').trim(),
      feedId: String(body.feedId || '').trim(),
      feedName: String(body.feedName || '').trim(),
      inspectionDate,
      inspectedAt: body.inspectedAt ? new Date(body.inspectedAt) : new Date(),
      freshness,
      visibleMold: body.visibleMold,
      unusualSmell: body.unusualSmell,
      moistureObservation,
      storageCondition,
      inspectionResult,
      notes: String(body.notes || '').trim().slice(0, 500),
      linkedTaskId,
      idempotencyKey,
    });

    let completedTaskId = null;
    if (linkedTaskId) {
      const explicitTask = await Task.findOne({
        taskId: linkedTaskId,
        user: req.user.id,
        farmId: check.farmId,
      });
      if (explicitTask && explicitTask.status !== 'done') {
        explicitTask.status = 'done';
        explicitTask.completedDate = new Date();
        explicitTask.completedBy = req.user.id;
        explicitTask.linkedRecordType = 'FeedQualityInspection';
        explicitTask.linkedRecordId = String(record.inspectionId || record._id);
        explicitTask.activityRecordType = 'FeedQualityInspection';
        explicitTask.activityRecordId = String(record.inspectionId || record._id);
        await explicitTask.save();
        completedTaskId = explicitTask.taskId;
      }
    }

    return res.status(201).json({ record, idempotentHit: false, completedTaskId });
  } catch (err) {
    if (err && err.code === 11000 && req.body?.idempotencyKey) {
      const existing = await FeedQualityInspection.findOne({
        user: req.user.id,
        idempotencyKey: String(req.body.idempotencyKey).trim(),
      }).lean();
      if (existing) {
        return res.status(200).json({ record: existing, idempotentHit: true, completedTaskId: null });
      }
    }
    return res.status(err.statusCode || 500).json({ code: err.code, message: err.message || 'Server error' });
  }
});

module.exports = router;
