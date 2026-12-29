const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const FarmPlot = require('../models/FarmPlot');
const SoilReport = require('../models/SoilReport');
const SoilTestRecord = require('../models/SoilTestRecord');
const Task = require('../models/Task');
const { buildSoilContextFromRecord } = require('../services/soilInterpretationService');
const {
  getRegistrySummary,
  generateTreatmentAdvisory,
} = require('../services/treatmentRecoveryAdvisoryService');

const MAX_TITLE_LEN = 160;
const MAX_ID_LEN = 80;
const CHEMICAL_TASK_BLOCK_RE =
  /spray|pesticide|insecticide|fungicide|herbicide|weedicide|acaricide|nematicide|chemical[\s_-]*(dose|spray|mix|apply)/i;
const inFlightTaskKeys = new Set();

router.get('/registry/summary', (req, res) => {
  return res.json({ success: true, ...getRegistrySummary() });
});

router.post('/advisory', auth, async (req, res) => {
  try {
    const body = req.body || {};
    const { advisoryType, farmId, cropId, diseaseId, pestId, confidence, targetYieldQHa } = body;

    if (
      !['DISEASE_RECOVERY', 'CHEMICAL_FERTILIZER', 'ORGANIC_FERTILIZER', 'CROP_PROTECTION'].includes(
        String(advisoryType || '').toUpperCase()
      )
    ) {
      return res.status(400).json({
        success: false,
        message:
          'advisoryType must be DISEASE_RECOVERY, CHEMICAL_FERTILIZER, ORGANIC_FERTILIZER, or CROP_PROTECTION',
      });
    }

    if (
      (cropId && String(cropId).length > MAX_ID_LEN) ||
      (diseaseId && String(diseaseId).length > MAX_ID_LEN) ||
      (pestId && String(pestId).length > MAX_ID_LEN)
    ) {
      return res.status(400).json({
        success: false,
        message: `cropId, diseaseId, and pestId must be at most ${MAX_ID_LEN} characters`,
      });
    }

    if (
      confidence !== undefined &&
      confidence !== null &&
      (typeof confidence !== 'number' || !Number.isFinite(confidence) || confidence < 0 || confidence > 1)
    ) {
      return res.status(400).json({
        success: false,
        message: 'confidence must be a finite number between 0 and 1',
      });
    }

    if (
      targetYieldQHa !== undefined &&
      targetYieldQHa !== null &&
      (typeof targetYieldQHa !== 'number' || !Number.isFinite(targetYieldQHa) || targetYieldQHa <= 0 || targetYieldQHa > 2000)
    ) {
      return res.status(400).json({
        success: false,
        message: 'targetYieldQHa must be a positive number <= 2000',
      });
    }

    let farm = null;
    let soilContext = null;
    if (farmId) {
      farm = await FarmPlot.findOne({ farmId: String(farmId), userId: req.user.id }).lean();
      if (!farm) {
        return res.status(404).json({ success: false, message: 'Farm not found' });
      }
      const latestSoilTest = await SoilTestRecord.findOne({
        farmId: farm.farmId,
        userId: req.user.id,
      })
        .sort({ sampleDate: -1, createdAt: -1 })
        .lean();
      const legacySoilReport = latestSoilTest
        ? null
        : await SoilReport.findOne({ farmId: farm.farmId, userId: req.user.id })
            .sort({ measurementDate: -1 })
            .lean();

      soilContext = buildSoilContextFromRecord({
        farmId: farm.farmId,
        userId: req.user.id,
        soilTestRecord: latestSoilTest,
        legacySoilReport,
      });
    }

    const advisory = generateTreatmentAdvisory({
      ...body,
      farm,
      cropId,
      soilContext,
    });

    return res.json({
      success: true,
      farmId: farm?.farmId || null,
      soilContext,
      advisory,
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      message: err.message || 'Failed to generate treatment & recovery advisory',
    });
  }
});

router.post('/follow-up-task', auth, async (req, res) => {
  let lockKey = null;
  try {
    const body = req.body || {};
    const { farmId, cropName, title, confirmed, category, actionType, advisoryType } = body;

    if (confirmed !== true) {
      return res.status(400).json({
        success: false,
        message: 'Farmer confirmation (confirmed: true) is required before creating a follow-up task',
      });
    }
    if (!farmId || !title || !String(title).trim()) {
      return res.status(400).json({
        success: false,
        message: 'farmId and title are required',
      });
    }

    const cleanTitle = String(title).trim();
    const cleanCropName = typeof cropName === 'string' ? cropName.trim() : '';
    if (cleanTitle.length > MAX_TITLE_LEN || cleanCropName.length > MAX_ID_LEN) {
      return res.status(400).json({
        success: false,
        message: `title must be <= ${MAX_TITLE_LEN} chars and cropName <= ${MAX_ID_LEN} chars`,
      });
    }

    if (
      advisoryType !== undefined &&
      !['DISEASE_RECOVERY', 'CHEMICAL_FERTILIZER', 'ORGANIC_FERTILIZER', 'CROP_PROTECTION'].includes(
        String(advisoryType).toUpperCase()
      )
    ) {
      return res.status(400).json({
        success: false,
        message: 'Invalid advisoryType for follow-up task',
      });
    }

    const payloadToCheck = `${cleanTitle} ${String(category || '')} ${String(actionType || '')}`;
    if (CHEMICAL_TASK_BLOCK_RE.test(payloadToCheck)) {
      return res.status(400).json({
        success: false,
        message: 'Automatic chemical spray scheduling is blocked for safety; create inspection or monitoring tasks instead',
      });
    }

    const farm = await FarmPlot.findOne({ farmId: String(farmId), userId: req.user.id }).lean();
    if (!farm) {
      return res.status(404).json({ success: false, message: 'Farm not found' });
    }

    lockKey = `${req.user.id}:${farm.farmId}:${cleanTitle.toLowerCase()}`;
    if (inFlightTaskKeys.has(lockKey)) {
      return res.status(409).json({
        success: false,
        message: 'Duplicate concurrent follow-up task request rejected',
      });
    }
    inFlightTaskKeys.add(lockKey);

    const existing = await Task.findOne({
      user: req.user.id,
      farmId: farm.farmId,
      title: cleanTitle,
      status: { $ne: 'completed' },
    }).lean();

    if (existing) {
      return res.status(200).json({
        success: true,
        deduplicated: true,
        task: existing,
      });
    }

    const created = await Task.create({
      user: req.user.id,
      farmId: farm.farmId,
      cropName: cleanCropName,
      title: cleanTitle,
      category: 'general',
      dueDate: new Date(Date.now() + 86_400_000),
    });

    return res.status(201).json({
      success: true,
      deduplicated: false,
      task: created,
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      message: err.message || 'Failed to create follow-up task',
    });
  } finally {
    if (lockKey) inFlightTaskKeys.delete(lockKey);
  }
});

module.exports = router;
