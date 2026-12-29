const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const FarmPlot = require('../models/FarmPlot');
const SoilReport = require('../models/SoilReport');
const SoilTestRecord = require('../models/SoilTestRecord');
const { buildSoilContext } = require('../services/soilInterpretationService');
const { recommendFertilizer } = require('../services/tnFertilizerEngine');

router.get('/fertilizers/supported-methods', (req, res) => {
  res.json({ success: true, modes: ['ORGANIC', 'CHEMICAL', 'INTEGRATED'] });
});

router.post('/farms/:farmId/fertilizer-recommendation', auth, async (req, res) => {
  try {
    const farm = await FarmPlot.findOne({ farmId: req.params.farmId, userId: req.user.id });
    if (!farm) return res.status(404).json({ success: false, message: 'Farm not found' });

    const latestSoil = await SoilReport.findOne({ farmId: farm.farmId }).sort({ measurementDate: -1 });
    let soilContext = buildSoilContext(farm.farmId, latestSoil);

    if (!latestSoil) {
      const latestRecord = await SoilTestRecord.findOne({
        farmId: farm.farmId,
        userId: req.user.id,
      }).sort({ sampleDate: -1 });

      if (latestRecord) {
        const isLab =
          latestRecord.source === 'lab_report' ||
          latestRecord.source === 'govt_soil_health_card' ||
          latestRecord.measurementMethod === 'lab_standard' ||
          latestRecord.measurementMethod === 'soil_health_card';
        soilContext = {
          farmId: farm.farmId,
          measurementSource: isLab ? 'LABORATORY_TEST' : 'FIELD_OR_SENSOR',
          availableMeasurements: {
            n: latestRecord.nitrogenKgHa != null ? { value: latestRecord.nitrogenKgHa, unit: latestRecord.npkUnit || 'kg/ha' } : null,
            p: latestRecord.phosphorusKgHa != null ? { value: latestRecord.phosphorusKgHa, unit: latestRecord.npkUnit || 'kg/ha' } : null,
            k: latestRecord.potassiumKgHa != null ? { value: latestRecord.potassiumKgHa, unit: latestRecord.npkUnit || 'kg/ha' } : null,
            ph: latestRecord.ph != null ? { value: latestRecord.ph } : null,
          },
        };
      }
    }

    const result = recommendFertilizer({
      farm,
      soilContext,
      cropId: req.body?.cropId,
      mode: req.body?.mode || 'INTEGRATED',
      targetYieldQHa: req.body?.targetYieldQHa,
    });
    res.json({ success: true, farmId: farm.farmId, ...result });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to generate fertilizer recommendation' });
  }
});

module.exports = router;
