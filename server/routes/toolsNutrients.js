const express = require('express');
const crypto = require('crypto');
const auth = require('../middleware/auth');
const FarmPlot = require('../models/FarmPlot');
const CultivationCycle = require('../models/CultivationCycle');
const SoilTestRecord = require('../models/SoilTestRecord');
const NutrientAssessment = require('../models/NutrientAssessment');
const {
  assessNutrientDeficiency,
  getQuestionsForCrop,
  getSupportedCrops,
  normalizeCropId,
} = require('../services/nutrientDeficiencyService');

const router = express.Router();

router.get('/supported-crops', auth, (_req, res) => {
  return res.status(200).json({ success: true, ...getSupportedCrops() });
});

router.get('/questions', auth, (req, res) => {
  const crop = String(req.query.crop || '').trim();
  if (!crop) {
    return res.status(400).json({ success: false, message: 'crop query parameter is required.' });
  }
  return res.status(200).json({ success: true, ...getQuestionsForCrop(crop) });
});

router.post('/assess', auth, async (req, res) => {
  try {
    const userId = req.user.id;
    const {
      farmId = null,
      cultivationCycleId = null,
      cropId,
      cropName,
      growthStage = '',
      onsetAge = 'unknown',
      patterns = [],
      support = [],
      confounders = [],
      notes = '',
      photoReference = null,
      soilTestRecordId = null,
      idempotencyKey,
    } = req.body || {};

    if (!cropId && !cropName) {
      return res.status(400).json({ success: false, message: 'cropId or cropName is required.' });
    }

    if (idempotencyKey) {
      const existing = await NutrientAssessment.findOne({ userId, idempotencyKey }).lean();
      if (existing) {
        return res.status(200).json({ success: true, deduplicated: true, assessment: existing });
      }
    }

    let farmName = '';
    if (farmId) {
      const farm = await FarmPlot.findOne({ farmId: String(farmId).trim(), userId }).lean();
      if (!farm) {
        return res.status(403).json({ success: false, message: 'Authorized farm not found for this user.' });
      }
      farmName = farm.name || '';
    }

    let resolvedCropName = cropName || cropId;
    let resolvedStage = growthStage;
    if (cultivationCycleId) {
      const cycle = await CultivationCycle.findOne({
        cycleId: String(cultivationCycleId).trim(),
        userId,
        ...(farmId ? { farmId: String(farmId).trim() } : {}),
      }).lean();
      if (!cycle) {
        return res.status(404).json({ success: false, message: 'Cultivation cycle not found.' });
      }
      resolvedCropName = cycle.cropName || resolvedCropName;
      resolvedStage = resolvedStage || cycle.stage || '';
    }

    let soilRecord = null;
    if (soilTestRecordId) {
      soilRecord = await SoilTestRecord.findOne({
        $or: [{ recordId: String(soilTestRecordId) }, { _id: soilTestRecordId }],
        userId,
      }).lean().catch(() => null);
    } else if (farmId) {
      soilRecord = await SoilTestRecord.findOne({ userId, farmId: String(farmId).trim() })
        .sort({ testDate: -1, createdAt: -1 })
        .lean()
        .catch(() => null);
    }

    const normCrop = normalizeCropId(cropId || resolvedCropName);
    const evalRes = assessNutrientDeficiency({
      cropId: normCrop,
      onsetAge,
      patterns,
      support,
      confounders,
      soilRecord,
      expectedFarmId: farmId,
    });

    const assessment = await NutrientAssessment.create({
      assessmentId: crypto.randomUUID(),
      userId,
      farmId: farmId ? String(farmId).trim() : null,
      farmName,
      cultivationCycleId: cultivationCycleId ? String(cultivationCycleId).trim() : null,
      cropId: evalRes.cropId,
      cropNameSnapshot: String(resolvedCropName),
      growthStage: resolvedStage,
      onsetAge,
      patterns: Array.isArray(patterns) ? patterns : [],
      support: Array.isArray(support) ? support : [],
      confounders: Array.isArray(confounders) ? confounders : [],
      notes: String(notes || '').trim(),
      photoReference,
      soilTestRecordId: evalRes.soilEvidence?.soilTestRecordId || null,
      soilEvidence: evalRes.soilEvidence,
      assessmentStatus: evalRes.assessmentStatus,
      rawDecisionStatus: evalRes.rawDecisionStatus,
      possibleConditions: evalRes.possibleConditions,
      supportingEvidence: evalRes.supportingEvidence,
      conflictingEvidence: evalRes.conflictingEvidence,
      missingInformation: evalRes.missingInformation,
      differentials: evalRes.differentials,
      suggestDiseaseCheck: evalRes.suggestDiseaseCheck,
      guidanceSnapshot: evalRes.guidanceSnapshot,
      knowledgeVersion: evalRes.knowledgeVersion,
      sourceReferences: evalRes.sourceReferences,
      idempotencyKey: idempotencyKey || undefined,
    });

    return res.status(201).json({ success: true, assessment: assessment.toObject() });
  } catch (err) {
    return res.status(500).json({ success: false, message: err?.message || 'Failed to assess nutrient condition.' });
  }
});

router.get('/history', auth, async (req, res) => {
  try {
    const query = { userId: req.user.id };
    if (req.query.farmId) query.farmId = String(req.query.farmId).trim();
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 25));
    const items = await NutrientAssessment.find(query).sort({ createdAt: -1 }).limit(limit).lean();
    return res.status(200).json({ success: true, items });
  } catch (err) {
    return res.status(500).json({ success: false, message: err?.message || 'Failed to load nutrient history.' });
  }
});

router.get('/history/:assessmentId', auth, async (req, res) => {
  try {
    const item = await NutrientAssessment.findOne({
      assessmentId: String(req.params.assessmentId || '').trim(),
      userId: req.user.id,
    }).lean();
    if (!item) return res.status(404).json({ success: false, message: 'Assessment not found.' });
    return res.status(200).json({ success: true, assessment: item });
  } catch (err) {
    return res.status(500).json({ success: false, message: err?.message || 'Failed to load assessment.' });
  }
});

module.exports = router;
