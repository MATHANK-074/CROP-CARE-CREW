const express = require('express');
const router = express.Router({ mergeParams: true });
const auth = require('../middleware/auth');
const FarmPlot = require('../models/FarmPlot');
const FarmAlert = require('../models/FarmAlert');
const { assessSoilDiseaseRisk } = require('../services/soilDiseaseRiskEngine');

router.post('/:farmId/daily-actions/generate', auth, async (req, res) => {
  try {
    const farm = await FarmPlot.findOne({ farmId: req.params.farmId, userId: req.user.id });
    if (!farm) return res.status(404).json({ success: false, message: 'Farm not found' });

    const risk = assessSoilDiseaseRisk({
      farm,
      cropId: req.body?.cropId,
      highHumidity: req.body?.highHumidity,
      excessNitrogen: req.body?.excessNitrogen,
    });

    const today = new Date().toISOString().slice(0, 10);
    const created = [];
    for (let i = 0; i < risk.matchedRules.length; i++) {
      const rule = risk.matchedRules[i];
      const act = risk.recommendedActions[i] || { en: 'Inspect field.', ta: 'வயலைச் சரிபார்க்கவும்.' };
      const dedupKey = `${farm.farmId}:${rule.ruleId}:${today}`;
      const existing = await FarmAlert.findOne({ dedupKey });
      if (!existing) {
        const alert = await FarmAlert.create({
          farmId: farm.farmId,
          userId: req.user.id,
          dedupKey,
          ruleId: rule.ruleId,
          severity: 'WARNING',
          titleEn: `Preventive Alert: ${rule.diseaseId}`,
          titleTa: `முன்னெச்சரிக்கை: ${rule.diseaseId}`,
          actionEn: act.en,
          actionTa: act.ta,
        });
        created.push(alert);
      }
    }
    res.json({ success: true, generatedCount: created.length, alerts: created });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to generate daily actions' });
  }
});

router.get('/:farmId/alerts', auth, async (req, res) => {
  const farm = await FarmPlot.findOne({ farmId: req.params.farmId, userId: req.user.id });
  if (!farm) return res.status(404).json({ success: false, message: 'Farm not found' });
  const alerts = await FarmAlert.find({ farmId: farm.farmId, status: { $ne: 'RESOLVED' } }).sort({ createdAt: -1 });
  res.json({ success: true, alerts });
});

router.patch('/:farmId/alerts/:alertId', auth, async (req, res) => {
  const nextStatus = req.body?.status;
  if (!['ACKNOWLEDGED', 'RESOLVED'].includes(nextStatus)) {
    return res.status(400).json({ success: false, message: 'Invalid status' });
  }
  const alert = await FarmAlert.findOneAndUpdate(
    { alertId: req.params.alertId, farmId: req.params.farmId, userId: req.user.id },
    { $set: { status: nextStatus, resolvedAt: nextStatus === 'RESOLVED' ? new Date() : null } },
    { new: true }
  );
  if (!alert) return res.status(404).json({ success: false, message: 'Alert not found' });
  res.json({ success: true, alert });
});

module.exports = router;
