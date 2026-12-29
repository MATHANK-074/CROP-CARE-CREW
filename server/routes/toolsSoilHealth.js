const express = require('express');
const crypto = require('crypto');
const router = express.Router();
const auth = require('../middleware/auth');
const FarmPlot = require('../models/FarmPlot');
const SoilTestRecord = require('../models/SoilTestRecord');
const SoilAdvisory = require('../models/SoilAdvisory');
const SoilImprovementPlan = require('../models/SoilImprovementPlan');
const { getKnowledgeBase } = require('../services/agriculturalKnowledgeService');
const { evaluateSoilTest, compareSoilTests, extractSoilParameters } = require('../services/soilExpertEngine');
const { buildSoilRecommendations } = require('../services/soilRecommendationService');

async function requireOwnedFarm(req, res, farmIdOverride) {
  const farmId = String(farmIdOverride || req.query.farmId || (req.body && req.body.farmId) || '').trim();
  if (!farmId) {
    res.status(400).json({ success: false, message: 'farmId is required' });
    return null;
  }
  const farm = await FarmPlot.findOne({ farmId, userId: req.user.id }).lean();
  if (!farm) {
    res.status(404).json({ success: false, message: 'Farm not found or access denied' });
    return null;
  }
  return farm;
}

router.get('/knowledge-meta', auth, (req, res) => {
  const kb = getKnowledgeBase();
  return res.json({
    success: true,
    ruleBundleVersion: kb.ratingRules.version,
    stcrStatus: kb.stcrRegistry,
    sources: kb.sources.sources || [],
  });
});

router.get('/tests', auth, async (req, res) => {
  try {
    const farm = await requireOwnedFarm(req, res);
    if (!farm) return;
    const tests = await SoilTestRecord.find({ farmId: farm.farmId, userId: req.user.id })
      .sort({ sampleDate: -1, createdAt: -1 })
      .limit(50)
      .lean();
    return res.json({ success: true, tests });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

router.post('/analyze', auth, async (req, res) => {
  try {
    const body = req.body || {};
    const farm = await requireOwnedFarm(req, res, body.farmId);
    if (!farm) return;

    const idemKey =
      typeof body.idempotencyKey === 'string' && body.idempotencyKey.trim()
        ? body.idempotencyKey.trim()
        : null;

    if (idemKey) {
      const existingAdvisory = await SoilAdvisory.findOne({
        userId: req.user.id,
        farmId: farm.farmId,
        idempotencyKey: idemKey,
      }).lean();
      if (existingAdvisory) {
        const linkedTest = existingAdvisory.testId
          ? await SoilTestRecord.findOne({ testId: existingAdvisory.testId, userId: req.user.id }).lean()
          : null;
        return res.status(200).json({
          success: true,
          deduplicated: true,
          test: linkedTest,
          advisory: existingAdvisory,
        });
      }
    }

    let sourceTest = null;
    if (body.existingTestId) {
      sourceTest = await SoilTestRecord.findOne({
        testId: String(body.existingTestId),
        farmId: farm.farmId,
        userId: req.user.id,
      }).lean();
      if (!sourceTest) {
        return res.status(404).json({ success: false, message: 'Existing soil test not found for this farm' });
      }
    }

    const inputPayload = sourceTest
      ? {
          ...sourceTest,
          cropName: body.cropName || sourceTest.cropName,
          labInterpretation: body.labInterpretation || sourceTest.labInterpretation,
          labFertilizerPrescription:
            body.labFertilizerPrescription || sourceTest.labFertilizerPrescription,
          mode: 'soil_test',
        }
      : body;

    const mode = body.mode === 'no_soil_test' ? 'no_soil_test' : 'soil_test';
    const evaluation = evaluateSoilTest(inputPayload, { mode });
    if (!evaluation.valid) {
      return res.status(400).json({
        success: false,
        message: evaluation.errors[0]?.messageEn || 'Invalid soil test values',
        errors: evaluation.errors,
      });
    }

    const recommendations = await buildSoilRecommendations(evaluation, {
      cropName: inputPayload.cropName || '',
      soilTexture: inputPayload.soilTexture || '',
      language: body.language === 'ta' ? 'ta' : 'en',
    });

    let savedTest = sourceTest;
    if (!sourceTest && mode !== 'no_soil_test' && body.saveTest !== false && evaluation.providedParameterCount > 0) {
      const extracted = extractSoilParameters(inputPayload);
      const testDoc = await SoilTestRecord.create({
        farmId: farm.farmId,
        plotId: body.plotId || null,
        cycleId: body.cycleId || null,
        cropName: typeof body.cropName === 'string' ? body.cropName.trim() : '',
        userId: req.user.id,
        sampleDate: body.sampleDate ? new Date(body.sampleDate) : new Date(),
        sampleLocation: typeof body.sampleLocation === 'string' ? body.sampleLocation.trim() : '',
        sampleDepthCm: body.sampleDepthCm !== undefined && body.sampleDepthCm !== '' ? Number(body.sampleDepthCm) : null,
        ph: extracted.ph.value,
        ec: extracted.ec.value,
        ecUnit: extracted.ec.unit === 'mS/cm' ? 'mS/cm' : 'dS/m',
        organicCarbon: extracted.oc.value,
        nitrogenKgHa: extracted.n.value,
        phosphorusKgHa: extracted.p.value,
        potassiumKgHa: extracted.k.value,
        npkUnit: ['kg/ha', 'ppm', 'mg/kg'].includes(body.npkUnit) ? body.npkUnit : 'kg/ha',
        micronutrients: {
          sulphurPpm: extracted.s.value,
          zincPpm: extracted.zn.value,
          boronPpm: extracted.b.value,
          ironPpm: extracted.fe.value,
          manganesePpm: extracted.mn.value,
          copperPpm: extracted.cu.value,
        },
        soilTexture: typeof body.soilTexture === 'string' ? body.soilTexture.trim() : '',
        labName: typeof body.labName === 'string' ? body.labName.trim() : '',
        soilHealthCardNumber:
          typeof body.soilHealthCardNumber === 'string' ? body.soilHealthCardNumber.trim() : '',
        labInterpretation: body.labInterpretation || {},
        labFertilizerPrescription:
          typeof body.labFertilizerPrescription === 'string'
            ? body.labFertilizerPrescription.trim()
            : '',
        measurementMethod: body.measurementMethod || 'lab_standard',
        source: body.source || 'lab_report',
        notes: typeof body.notes === 'string' ? body.notes.trim() : '',
        idempotencyKey: idemKey ? `${idemKey}:test` : null,
      });
      savedTest = testDoc.toObject();
    }

    const advisoryDoc = await SoilAdvisory.create({
      farmId: farm.farmId,
      userId: req.user.id,
      testId: savedTest ? savedTest.testId : null,
      cropName: typeof inputPayload.cropName === 'string' ? inputPayload.cropName.trim() : '',
      mode,
      ruleBundleVersion: evaluation.ruleBundleVersion,
      evaluation,
      recommendations,
      idempotencyKey: idemKey,
    });

    return res.status(201).json({
      success: true,
      test: savedTest,
      advisory: advisoryDoc.toObject(),
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

router.get('/advisories', auth, async (req, res) => {
  try {
    const farm = await requireOwnedFarm(req, res);
    if (!farm) return;
    const advisories = await SoilAdvisory.find({ farmId: farm.farmId, userId: req.user.id })
      .sort({ createdAt: -1 })
      .limit(40)
      .lean();
    return res.json({ success: true, advisories });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

router.get('/compare', auth, async (req, res) => {
  try {
    const farm = await requireOwnedFarm(req, res);
    if (!farm) return;
    const { previousTestId, currentTestId } = req.query;
    if (!previousTestId || !currentTestId) {
      return res.status(400).json({ success: false, message: 'previousTestId and currentTestId are required' });
    }
    const [prevTest, currTest] = await Promise.all([
      SoilTestRecord.findOne({ testId: String(previousTestId), farmId: farm.farmId, userId: req.user.id }).lean(),
      SoilTestRecord.findOne({ testId: String(currentTestId), farmId: farm.farmId, userId: req.user.id }).lean(),
    ]);
    if (!prevTest || !currTest) {
      return res.status(404).json({ success: false, message: 'One or both soil tests were not found' });
    }
    const comparison = compareSoilTests(prevTest, currTest);
    return res.json({ success: true, comparison });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

router.get('/plans', auth, async (req, res) => {
  try {
    const farm = await requireOwnedFarm(req, res);
    if (!farm) return;
    const plans = await SoilImprovementPlan.find({ farmId: farm.farmId, userId: req.user.id })
      .sort({ updatedAt: -1 })
      .limit(30)
      .lean();
    return res.json({ success: true, plans });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

router.post('/plans', auth, async (req, res) => {
  try {
    const body = req.body || {};
    const farm = await requireOwnedFarm(req, res, body.farmId);
    if (!farm) return;

    const idemKey =
      typeof body.idempotencyKey === 'string' && body.idempotencyKey.trim()
        ? body.idempotencyKey.trim()
        : null;
    if (idemKey) {
      const existing = await SoilImprovementPlan.findOne({
        userId: req.user.id,
        farmId: farm.farmId,
        idempotencyKey: idemKey,
      }).lean();
      if (existing) return res.status(200).json({ success: true, plan: existing, deduplicated: true });
    }

    const stepsInput = Array.isArray(body.steps) ? body.steps : [];
    const steps = stepsInput.map((s) => ({
      stepId: s.stepId || crypto.randomUUID(),
      titleEn: String(s.titleEn || '').trim().slice(0, 200),
      titleTa: String(s.titleTa || s.titleEn || '').trim().slice(0, 240),
      category: String(s.category || 'soil_improvement'),
      status: ['pending', 'in_progress', 'completed', 'skipped'].includes(s.status) ? s.status : 'pending',
      completedAt: s.status === 'completed' ? new Date() : null,
      notes: String(s.notes || '').trim().slice(0, 500),
    })).filter((s) => s.titleEn);

    if (steps.length === 0) {
      return res.status(400).json({ success: false, message: 'At least one improvement step is required' });
    }

    const plan = await SoilImprovementPlan.create({
      farmId: farm.farmId,
      userId: req.user.id,
      advisoryId: body.advisoryId || null,
      testId: body.testId || null,
      cropName: typeof body.cropName === 'string' ? body.cropName.trim() : '',
      titleEn: String(body.titleEn || 'Soil Improvement Plan').trim().slice(0, 160),
      titleTa: String(body.titleTa || 'மண் வள மேம்பாட்டுத் திட்டம்').trim().slice(0, 200),
      status: 'active',
      steps,
      progressLogs: [],
      idempotencyKey: idemKey,
    });

    return res.status(201).json({ success: true, plan: plan.toObject() });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

router.patch('/plans/:planId', auth, async (req, res) => {
  try {
    const plan = await SoilImprovementPlan.findOne({
      planId: req.params.planId,
      userId: req.user.id,
    });
    if (!plan) {
      return res.status(404).json({ success: false, message: 'Improvement plan not found' });
    }

    const body = req.body || {};
    if (body.stepId && body.stepStatus) {
      const target = plan.steps.find((s) => s.stepId === body.stepId);
      if (!target) {
        return res.status(404).json({ success: false, message: 'Step not found in plan' });
      }
      if (['pending', 'in_progress', 'completed', 'skipped'].includes(body.stepStatus)) {
        target.status = body.stepStatus;
        target.completedAt = body.stepStatus === 'completed' ? new Date() : null;
      }
      if (typeof body.stepNotes === 'string') {
        target.notes = body.stepNotes.trim().slice(0, 500);
      }
    }

    if (typeof body.progressNote === 'string' && body.progressNote.trim()) {
      const completedCount = plan.steps.filter((s) => s.status === 'completed').length;
      plan.progressLogs.unshift({
        logId: crypto.randomUUID(),
        date: new Date(),
        note: body.progressNote.trim().slice(0, 500),
        completedCount,
      });
    }

    const allDone =
      plan.steps.length > 0 && plan.steps.every((s) => s.status === 'completed' || s.status === 'skipped');
    if (body.status && ['active', 'completed', 'paused'].includes(body.status)) {
      plan.status = body.status;
    } else if (allDone) {
      plan.status = 'completed';
    } else if (plan.status === 'completed' && !allDone) {
      plan.status = 'active';
    }

    await plan.save();
    return res.json({ success: true, plan: plan.toObject() });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;

