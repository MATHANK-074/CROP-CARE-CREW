const express = require('express');
const router = express.Router({ mergeParams: true });
const auth = require('../middleware/auth');
const FarmPlot = require('../models/FarmPlot');
const RiskAssessment = require('../models/RiskAssessment');
const { assessSoilDiseaseRisk } = require('../services/soilDiseaseRiskEngine');

router.post('/:farmId/risk-assessment', auth, async (req, res) => {
  try {
    const farm = await FarmPlot.findOne({ farmId: req.params.farmId, userId: req.user.id });
    if (!farm) return res.status(404).json({ success: false, message: 'Farm not found' });

    const result = assessSoilDiseaseRisk({
      farm,
      cropId: req.body?.cropId,
      mode: req.body?.mode || 'PREVENTIVE',
      highHumidity: req.body?.highHumidity,
      excessNitrogen: req.body?.excessNitrogen,
      diseasePrediction: req.body?.diseasePrediction,
    });

    const record = new RiskAssessment({
      farmId: farm.farmId,
      userId: req.user.id,
      cropId: result.cropId,
      mode: result.mode,
      status: result.status,
      matchedRules: result.matchedRules,
      recommendedActions: result.recommendedActions,
      missingInformation: result.missingInformation,
      warnings: result.warnings,
    });
    await record.save();
    res.status(201).json({ success: true, assessment: record, result });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

router.get('/:farmId/risk-assessments', auth, async (req, res) => {
  const farm = await FarmPlot.findOne({ farmId: req.params.farmId, userId: req.user.id });
  if (!farm) return res.status(404).json({ success: false, message: 'Farm not found' });
  const assessments = await RiskAssessment.find({ farmId: farm.farmId }).sort({ createdAt: -1 });
  res.json({ success: true, assessments });
});

router.get('/:farmId/health-summary', auth, async (req, res) => {
  const farm = await FarmPlot.findOne({ farmId: req.params.farmId, userId: req.user.id });
  if (!farm) return res.status(404).json({ success: false, message: 'Farm not found' });
  const latest = await RiskAssessment.findOne({ farmId: farm.farmId }).sort({ createdAt: -1 });
  res.json({ success: true, farmId: farm.farmId, latestAssessment: latest });
});

module.exports = router;
