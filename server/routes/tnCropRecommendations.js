const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const FarmPlot = require('../models/FarmPlot');
const SoilReport = require('../models/SoilReport');
const SoilTestRecord = require('../models/SoilTestRecord');
const { buildSoilContextFromRecord } = require('../services/soilInterpretationService');
const { recommendCrops, crops } = require('../services/tnCropRecommendationEngine');
const {
  getCropByAlias,
  getCropEvidence,
  getCropRequirements,
  getCropSeason,
  getCropVarieties,
  getKnowledgeCoverage,
} = require('../services/cropKnowledgeService');

router.get('/crops/supported', (req, res) => {
  res.json({ success: true, count: crops.length, crops });
});

router.get('/crops/knowledge/coverage', (req, res) => {
  res.json({ success: true, coverage: getKnowledgeCoverage() });
});

router.get('/crops/:cropId/knowledge', (req, res) => {
  const crop = getCropByAlias(req.params.cropId);
  if (!crop) return res.status(404).json({ success: false, message: 'Crop knowledge record not found' });
  return res.json({
    success: true,
    cropId: crop.crop_id,
    requirements: getCropRequirements(crop.crop_id),
    varieties: getCropVarieties(crop.crop_id),
    season: getCropSeason(crop.crop_id, {
      district: typeof req.query.district === 'string' ? req.query.district : null,
      waterRegime: typeof req.query.waterRegime === 'string' ? req.query.waterRegime : null,
    }),
    evidence: getCropEvidence(crop.crop_id),
  });
});

router.get('/crops/:cropId/details', (req, res) => {
  const crop = crops.find((c) => c.cropId === req.params.cropId);
  if (!crop) return res.status(404).json({ success: false, message: 'Crop not found' });
  res.json({ success: true, crop });
});

router.post('/farms/:farmId/crop-recommendation', auth, async (req, res) => {
  try {
    const farm = await FarmPlot.findOne({ farmId: req.params.farmId, userId: req.user.id });
    if (!farm) return res.status(404).json({ success: false, message: 'Farm not found' });

    const body = req.body || {};
    const plotId = typeof body.plotId === 'string' && body.plotId.trim() ? body.plotId.trim() : null;

    if (body.soilPh !== undefined && body.soilPh !== null && body.soilPh !== '') {
      const phNum = Number(body.soilPh);
      if (!Number.isFinite(phNum) || phNum < 0 || phNum > 14) {
        return res.status(400).json({
          success: false,
          message: 'soilPh must be a valid number between 0 and 14',
        });
      }
    }

    if (body.sowingMonth !== undefined && body.sowingMonth !== null && body.sowingMonth !== '') {
      const m = Number(body.sowingMonth);
      if (!Number.isInteger(m) || m < 1 || m > 12) {
        return res.status(400).json({
          success: false,
          message: 'sowingMonth must be an integer between 1 and 12',
        });
      }
    }

    if (body.proposedArea !== undefined && body.proposedArea !== null && body.proposedArea !== '') {
      const a = Number(body.proposedArea);
      if (!Number.isFinite(a) || a <= 0) {
        return res.status(400).json({
          success: false,
          message: 'proposedArea must be greater than 0',
        });
      }
    }

    if (
      body.waterAvailability !== undefined &&
      body.waterAvailability !== null &&
      !['LOW', 'MEDIUM', 'HIGH'].includes(String(body.waterAvailability).toUpperCase())
    ) {
      return res.status(400).json({
        success: false,
        message: 'waterAvailability must be LOW, MEDIUM, or HIGH',
      });
    }

    if (
      body.drainageCondition !== undefined &&
      body.drainageCondition !== null &&
      body.drainageCondition !== '' &&
      !['good', 'moderate', 'poor'].includes(String(body.drainageCondition).trim().toLowerCase())
    ) {
      return res.status(400).json({
        success: false,
        message: 'drainageCondition must be good, moderate, or poor',
      });
    }

    let latestSoilTest = null;
    if (plotId) {
      latestSoilTest = await SoilTestRecord.findOne({
        farmId: farm.farmId,
        userId: req.user.id,
        plotId,
      })
        .sort({ sampleDate: -1, createdAt: -1 })
        .lean();
    }
    if (!latestSoilTest) {
      latestSoilTest = await SoilTestRecord.findOne({
        farmId: farm.farmId,
        userId: req.user.id,
      })
        .sort({ sampleDate: -1, createdAt: -1 })
        .lean();
    }

    const legacySoilReport = latestSoilTest
      ? null
      : await SoilReport.findOne({
          farmId: farm.farmId,
          userId: req.user.id,
        })
          .sort({ measurementDate: -1 })
          .lean();

    const soilContext = buildSoilContextFromRecord({
      farmId: farm.farmId,
      userId: req.user.id,
      plotId,
      soilTestRecord: latestSoilTest,
      legacySoilReport,
    });

    const parsedOverridePh =
      body.soilPh !== undefined && body.soilPh !== null && body.soilPh !== ''
        ? Number(body.soilPh)
        : undefined;
    const parsedSowingMonth =
      body.sowingMonth !== undefined && body.sowingMonth !== null && body.sowingMonth !== ''
        ? Number(body.sowingMonth)
        : undefined;
    const parsedProposedArea =
      body.proposedArea !== undefined && body.proposedArea !== null && body.proposedArea !== ''
        ? Number(body.proposedArea)
        : undefined;

    const overrides = {
      district: typeof body.district === 'string' ? body.district.trim() : undefined,
      soilType: typeof body.soilType === 'string' ? body.soilType.trim() : undefined,
      soilPh: parsedOverridePh,
      drainageCondition:
        typeof body.drainageCondition === 'string' ? body.drainageCondition.trim() : undefined,
      sowingMonth: parsedSowingMonth,
      sowingDate: typeof body.sowingDate === 'string' ? body.sowingDate.trim() : undefined,
      season: typeof body.season === 'string' ? body.season.trim() : undefined,
      proposedArea: parsedProposedArea,
      areaUnit: typeof body.areaUnit === 'string' ? body.areaUnit.trim() : undefined,
      waterAvailability: body.waterAvailability
        ? String(body.waterAvailability).toUpperCase()
        : undefined,
    };

    const weatherContext =
      body.weather && typeof body.weather === 'object'
        ? {
            tempC:
              typeof body.weather.tempC === 'number' ? body.weather.tempC : null,
            fetchedAt: body.weather.fetchedAt || null,
          }
        : null;

    const result = recommendCrops({
      farm,
      soilContext,
      weatherContext,
      sowingMonth: parsedSowingMonth,
      waterAvailability: overrides.waterAvailability || 'MEDIUM',
      overrides,
      selectedCropId:
        typeof body.selectedCropId === 'string' && body.selectedCropId.trim()
          ? body.selectedCropId.trim()
          : null,
    });

    res.json({ success: true, farmId: farm.farmId, soilContext, ...result });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to generate crop recommendation' });
  }
});

module.exports = router;
