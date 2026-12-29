const express = require('express');
const router = express.Router({ mergeParams: true });
const auth = require('../middleware/auth');
const FarmPlot = require('../models/FarmPlot');
const SoilReport = require('../models/SoilReport');
const { interpretSoilReport, buildSoilContext } = require('../services/soilInterpretationService');

async function verifyFarmOwner(req, res, next) {
  const farm = await FarmPlot.findOne({ farmId: req.params.farmId, userId: req.user.id });
  if (!farm) return res.status(404).json({ success: false, message: 'Farm not found' });
  req.farm = farm;
  next();
}

router.post('/:farmId/soil-reports', auth, verifyFarmOwner, async (req, res) => {
  try {
    const report = new SoilReport({
      farmId: req.farm.farmId,
      userId: req.user.id,
      measurementDate: req.body.measurementDate || new Date(),
      samplingDepthCm: req.body.samplingDepthCm,
      sourceType: req.body.sourceType,
      sourceDetails: req.body.sourceDetails,
      verificationStatus: req.body.sourceType === 'REGIONAL_REFERENCE' ? 'REFERENCE_ONLY' : (req.body.verificationStatus || 'UNVERIFIED'),
      measurementQuality: req.body.measurementQuality,
      parameters: req.body.parameters || {},
    });
    await report.save();
    res.status(201).json({ success: true, report });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

router.get('/:farmId/soil-reports', auth, verifyFarmOwner, async (req, res) => {
  const reports = await SoilReport.find({ farmId: req.farm.farmId }).sort({ measurementDate: -1 });
  res.json({ success: true, reports });
});

router.get('/:farmId/soil-reports/latest', auth, verifyFarmOwner, async (req, res) => {
  const report = await SoilReport.findOne({ farmId: req.farm.farmId }).sort({ measurementDate: -1 });
  res.json({ success: true, report });
});

router.get('/:farmId/soil-health', auth, verifyFarmOwner, async (req, res) => {
  const latest = await SoilReport.findOne({ farmId: req.farm.farmId }).sort({ measurementDate: -1 });
  res.json({ success: true, health: interpretSoilReport(latest), context: buildSoilContext(req.farm.farmId, latest) });
});

router.get('/:farmId/soil-history', auth, verifyFarmOwner, async (req, res) => {
  const history = await SoilReport.find({ farmId: req.farm.farmId }).sort({ measurementDate: -1 }).limit(50);
  res.json({ success: true, history });
});

module.exports = router;
