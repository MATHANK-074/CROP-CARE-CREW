const express = require('express');
const crypto = require('crypto');
const fs = require('fs');
const multer = require('multer');
const auth = require('../middleware/auth');
const FarmPlot = require('../models/FarmPlot');
const CultivationCycle = require('../models/CultivationCycle');
const PestIdentification = require('../models/PestIdentification');
const { getConfig, preprocessImageForAi } = require('../services/ai/geminiService');
const {
  analyzePestWithGemini,
  getIpmGuidance,
  resolvePestImagePath,
  savePestImage,
} = require('../services/toolsPestService');
const {
  assessPestBySymptoms,
  getPestById,
  getSupportedCrops,
  getSymptomQuestions,
  matchPestIdentification,
  normalizeCropId,
  searchPestLibrary,
} = require('../services/pestKnowledgeService');

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: getConfig().maxImageBytes },
});

function handleUpload(req, res, next) {
  upload.single('image')(req, res, (err) => {
    if (err) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(413).json({
          success: false,
          errorCode: 'IMAGE_TOO_LARGE',
          message: 'Image exceeds maximum allowed size.',
        });
      }
      return res.status(400).json({
        success: false,
        errorCode: 'INVALID_IMAGE',
        message: err.message || 'Invalid image upload.',
      });
    }
    next();
  });
}

function serializePestRecord(doc) {
  let updatedV2Reference = null;
  if ((!doc.overview || !doc.overview.en) && doc.canonicalPestId) {
    const v2Lookup = getPestById(doc.canonicalPestId);
    if (v2Lookup && v2Lookup.kind === 'pest') {
      updatedV2Reference = {
        version: '2.0.0-pilot',
        overview: v2Lookup.record.overview,
        possibleImpact: v2Lookup.record.possibleImpact,
        regionalStatus: v2Lookup.record.regionalStatus,
        regionalNotice: v2Lookup.record.regionalNotice,
      };
    }
  }
  return {
    pestRecordId: doc.pestRecordId,
    requestId: doc.requestId,
    farmId: doc.farmId || null,
    farmName: doc.farmName || '',
    cultivationId: doc.cultivationId || null,
    cropId: doc.cropId || null,
    cropName: doc.cropName || null,
    cropStage: doc.cropStage || '',
    assessmentMethod: doc.assessmentMethod || 'gemini',
    canonicalPestId: doc.canonicalPestId || null,
    knowledgeBaseVersion: doc.knowledgeBaseVersion || null,
    cropCompatibility: doc.cropCompatibility || 'unknown',
    regionalStatus: doc.regionalStatus || null,
    regionalNotice: doc.regionalNotice || null,
    localManagementEligible: Boolean(doc.localManagementEligible),
    overview: doc.overview || null,
    possibleImpact: doc.possibleImpact || null,
    kbSymptoms: doc.kbSymptoms || { en: [], ta: [] },
    updatedV2Reference,
    referenceOnly: Boolean(doc.referenceOnly),
    verifiedGuidanceAvailable: Boolean(doc.verifiedGuidanceAvailable),
    hasImage: Boolean(doc.imageReference),
    imageUrl: doc.imageReference
      ? `/api/tools/pest/history/${encodeURIComponent(doc.pestRecordId)}/image`
      : null,
    affectedPlantPart: doc.affectedPlantPart || null,
    damageType: doc.damageType || null,
    symptomNotes: doc.symptomNotes || null,
    status: doc.status,
    pestName: doc.pestName || { en: '', ta: '' },
    scientificName: doc.scientificName || null,
    organismCategory: doc.organismCategory || 'unknown',
    assessmentCertainty: doc.assessmentCertainty || 'low',
    visibleCharacteristics: doc.visibleCharacteristics || { en: [], ta: [] },
    observedCropDamage: doc.observedCropDamage || { en: [], ta: [] },
    alternativeIdentifications: doc.alternativeIdentifications || [],
    recommendedNextSteps: doc.recommendedNextSteps || { en: [], ta: [] },
    ipmGuidance: doc.ipmGuidance || null,
    managementGuidance: doc.managementGuidance || null,
    sourceReferences: doc.sourceReferences || [],
    cachedResponse: Boolean(doc.cachedResponse),
    requiresExpertConfirmation: doc.requiresExpertConfirmation !== false,
    createdAt: doc.createdAt,
  };
}

router.post('/identify', auth, handleUpload, async (req, res) => {
  const requestId = crypto.randomUUID();
  try {
    const userId = req.user.id;
    const farmId = String(req.body.farmId || '').trim();
    const cultivationId = String(
      req.body.cultivationId || req.body.cultivationRecordId || ''
    ).trim();
    const standaloneCrop = String(req.body.cropId || req.body.cropName || '').trim();
    const affectedPlantPart = String(req.body.affectedPlantPart || '').trim();
    const damageType = String(req.body.damageType || '').trim();
    const symptomNotes = String(req.body.symptomNotes || '').trim();
    const idempotencyKey = String(req.body.idempotencyKey || '').trim() || undefined;

    if (!farmId && !standaloneCrop) {
      return res.status(400).json({
        success: false,
        requestId,
        errorCode: 'CROP_REQUIRED',
        message: 'Select an active farm crop or standalone crop.',
      });
    }

    if (idempotencyKey) {
      const existing = await PestIdentification.findOne({
        userId,
        idempotencyKey,
      }).lean();
      if (existing) {
        return res.status(200).json({
          success: true,
          requestId,
          deduplicated: true,
          result: serializePestRecord(existing),
        });
      }
    }

    let farm = null;
    if (farmId) {
      farm = await FarmPlot.findOne({ farmId, userId }).lean();
      if (!farm) {
        return res.status(403).json({
          success: false,
          requestId,
          errorCode: 'FARM_ACCESS_DENIED',
          message: 'Authorized farm not found for this user.',
        });
      }
    }

    let cycle = null;
    if (cultivationId) {
      if (!farm) {
        return res.status(400).json({
          success: false,
          requestId,
          errorCode: 'FARM_ACCESS_DENIED',
          message: 'farmId is required when cultivationId is provided.',
        });
      }
      cycle = await CultivationCycle.findOne({
        cycleId: cultivationId,
        farmId,
        userId,
      }).lean();
      if (!cycle) {
        return res.status(404).json({
          success: false,
          requestId,
          errorCode: 'INVALID_CULTIVATION',
          message: 'Cultivation record not found for the selected farm.',
        });
      }
    }

    const effectiveCropName = cycle?.cropName || standaloneCrop || '';
    const effectiveCropId = normalizeCropId(effectiveCropName) || (effectiveCropName ? effectiveCropName.toLowerCase() : null);

    if (!req.file || !req.file.buffer) {
      return res.status(400).json({
        success: false,
        requestId,
        errorCode: 'INVALID_IMAGE',
        message: 'Insect or crop damage photograph is required.',
      });
    }

    const imgCheck = await preprocessImageForAi(req.file.buffer);
    if (!imgCheck.valid) {
      return res.status(imgCheck.status).json({
        success: false,
        requestId,
        errorCode: imgCheck.errorCode || 'INVALID_IMAGE',
        message: imgCheck.message,
      });
    }

    const gemRes = await analyzePestWithGemini({
      userId,
      farmId: farm?.farmId || 'standalone',
      cropName: effectiveCropName,
      cropStage: cycle?.stage || '',
      affectedPlantPart,
      damageType,
      symptomNotes,
      imageSha256: imgCheck.imageSha256,
      processedBuffer: imgCheck.processedBuffer,
      mimeType: imgCheck.mimeType,
    });

    if (!gemRes.ok || !gemRes.data) {
      return res.status(gemRes.statusCode || 503).json({
        success: false,
        requestId,
        errorCode: gemRes.errorCode || 'AI_SERVICE_UNAVAILABLE',
        message: gemRes.message || 'Pest identification AI service is currently unavailable.',
      });
    }

    const g = gemRes.data;
    const matched = matchPestIdentification({
      selectedCrop: effectiveCropName,
      aiResult: g,
      affectedPlantPart,
    });

    const pestRecordId = crypto.randomUUID();
    const imageReference = savePestImage(
      userId,
      pestRecordId,
      req.file.buffer,
      imgCheck.originalFormat
    );
    const ipmGuidance = getIpmGuidance(matched.status, matched.organismCategory);

    const doc = await PestIdentification.create({
      pestRecordId,
      requestId,
      idempotencyKey,
      userId,
      farmId: farm?.farmId || null,
      farmName: farm?.name || '',
      cultivationId: cycle?.cycleId || null,
      cropId: effectiveCropId,
      cropName: effectiveCropName || g.selectedCrop || null,
      cropStage: cycle?.stage || '',
      assessmentMethod: 'gemini',
      canonicalPestId: matched.canonicalPestId,
      knowledgeBaseVersion: matched.knowledgeBaseVersion,
      cropCompatibility: matched.cropCompatibility,
      regionalStatus: matched.regionalStatus,
      regionalNotice: matched.regionalNotice || { en: '', ta: '' },
      localManagementEligible: Boolean(matched.localManagementEligible),
      overview: matched.overview || { en: '', ta: '' },
      possibleImpact: matched.possibleImpact || { en: '', ta: '' },
      kbSymptoms: matched.kbSymptoms || { en: [], ta: [] },
      referenceOnly: matched.referenceOnly,
      verifiedGuidanceAvailable: matched.verifiedGuidanceAvailable,
      imageReference,
      imageSha256: imgCheck.imageSha256,
      affectedPlantPart,
      damageType,
      symptomNotes,
      status: matched.status,
      pestName: matched.pestName,
      scientificName: matched.scientificName,
      organismCategory: matched.organismCategory,
      assessmentCertainty: matched.assessmentCertainty,
      visibleCharacteristics: matched.visibleCharacteristics,
      observedCropDamage: matched.observedCropDamage,
      alternativeIdentifications: matched.alternativeIdentifications,
      recommendedNextSteps: matched.recommendedNextSteps,
      ipmGuidance,
      managementGuidance: matched.managementGuidance,
      sourceReferences: matched.sourceReferences,
      originalAiPrediction: g,
      provider: 'gemini',
      modelName: gemRes.model,
      cachedResponse: Boolean(gemRes.cached),
      promptVersion: gemRes.promptVersion,
      schemaVersion: gemRes.schemaVersion,
      requiresExpertConfirmation: matched.requiresExpertConfirmation !== false,
    });

    return res.status(200).json({
      success: true,
      requestId,
      result: serializePestRecord(doc),
    });
  } catch (error) {
    console.error(`[TOOLS_PEST][${requestId}] Unhandled error:`, error?.message || error);
    return res.status(500).json({
      success: false,
      requestId,
      errorCode: 'AI_SERVICE_UNAVAILABLE',
      message: 'Failed to process pest identification.',
    });
  }
});

router.get('/history', auth, async (req, res) => {
  try {
    const query = { userId: req.user.id };
    if (req.query.farmId) query.farmId = String(req.query.farmId).trim();
    if (req.query.status) query.status = String(req.query.status).trim();

    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
    const page = Math.max(1, Number(req.query.page) || 1);
    const skip = (page - 1) * limit;

    const [items, total] = await Promise.all([
      PestIdentification.find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      PestIdentification.countDocuments(query),
    ]);

    return res.status(200).json({
      success: true,
      count: items.length,
      total,
      page,
      items: items.map(serializePestRecord),
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to load pest identification history.',
    });
  }
});

router.get('/history/:id', auth, async (req, res) => {
  try {
    const doc = await PestIdentification.findOne({
      pestRecordId: String(req.params.id).trim(),
      userId: req.user.id,
    }).lean();
    if (!doc) {
      return res.status(404).json({ success: false, message: 'Pest record not found.' });
    }
    return res.status(200).json({
      success: true,
      result: serializePestRecord(doc),
    });
  } catch {
    return res.status(500).json({ success: false, message: 'Failed to load pest record.' });
  }
});

router.get('/history/:id/image', auth, async (req, res) => {
  try {
    const doc = await PestIdentification.findOne({
      pestRecordId: String(req.params.id).trim(),
      userId: req.user.id,
    }).lean();
    if (!doc || !doc.imageReference) {
      return res.status(404).json({ success: false, message: 'Image not found.' });
    }
    const absPath = resolvePestImagePath(doc.imageReference);
    if (!absPath) {
      return res.status(404).json({ success: false, message: 'Image file missing.' });
    }
    return res.sendFile(absPath);
  } catch {
    return res.status(500).json({ success: false, message: 'Failed to load image.' });
  }
});

router.delete('/history/:id', auth, async (req, res) => {
  try {
    const doc = await PestIdentification.findOneAndDelete({
      pestRecordId: String(req.params.id).trim(),
      userId: req.user.id,
    }).lean();
    if (!doc) {
      return res.status(404).json({ success: false, message: 'Pest record not found.' });
    }
    if (doc.imageReference) {
      const absPath = resolvePestImagePath(doc.imageReference);
      if (absPath && fs.existsSync(absPath)) {
        fs.unlinkSync(absPath);
      }
    }
    return res.status(200).json({ success: true, deleted: true });
  } catch {
    return res.status(500).json({ success: false, message: 'Failed to delete pest record.' });
  }
});

router.get('/crops', auth, async (_req, res) => {
  try {
    return res.status(200).json({
      success: true,
      crops: getSupportedCrops(),
    });
  } catch {
    return res.status(500).json({ success: false, message: 'Failed to load supported crops.' });
  }
});

router.get('/library', auth, async (req, res) => {
  try {
    const data = searchPestLibrary({
      cropId: req.query.cropId ? String(req.query.cropId) : undefined,
      query: req.query.q ? String(req.query.q) : undefined,
      status: req.query.status ? String(req.query.status) : undefined,
      regionalStatus: req.query.regionalStatus ? String(req.query.regionalStatus) : undefined,
      includeBeneficial: String(req.query.includeBeneficial || '') === 'true',
      onlyBeneficial: String(req.query.onlyBeneficial || '') === 'true',
      page: req.query.page,
      limit: req.query.limit,
    });
    return res.status(200).json({
      success: true,
      ...data,
    });
  } catch {
    return res.status(500).json({ success: false, message: 'Failed to load pest library.' });
  }
});

router.get('/symptoms/questions', auth, async (req, res) => {
  try {
    const cropId = String(req.query.cropId || '').trim();
    const out = getSymptomQuestions(cropId);
    if (!out.valid) {
      return res.status(400).json({ success: false, message: out.error });
    }
    return res.status(200).json({ success: true, ...out });
  } catch {
    return res.status(500).json({ success: false, message: 'Failed to load symptom questions.' });
  }
});

router.post('/symptoms/assess', auth, async (req, res) => {
  const requestId = crypto.randomUUID();
  try {
    const userId = req.user.id;
    const farmId = String(req.body.farmId || '').trim();
    const cultivationId = String(req.body.cultivationId || '').trim();
    const cropIdInput = String(req.body.cropId || req.body.cropName || '').trim();
    const idempotencyKey = String(req.body.idempotencyKey || '').trim() || undefined;

    if (idempotencyKey) {
      const existing = await PestIdentification.findOne({ userId, idempotencyKey }).lean();
      if (existing) {
        return res.status(200).json({
          success: true,
          requestId,
          deduplicated: true,
          result: serializePestRecord(existing),
        });
      }
    }

    let farm = null;
    if (farmId) {
      farm = await FarmPlot.findOne({ farmId, userId }).lean();
      if (!farm) {
        return res.status(403).json({
          success: false,
          requestId,
          errorCode: 'FARM_ACCESS_DENIED',
          message: 'Authorized farm not found for this user.',
        });
      }
    }

    let cycle = null;
    if (cultivationId && farm) {
      cycle = await CultivationCycle.findOne({ cycleId: cultivationId, farmId, userId }).lean();
      if (!cycle) {
        return res.status(404).json({
          success: false,
          requestId,
          errorCode: 'INVALID_CULTIVATION',
          message: 'Cultivation record not found for the selected farm.',
        });
      }
    }

    const effectiveCrop = cycle?.cropName || cropIdInput;
    const assessed = assessPestBySymptoms({
      cropId: effectiveCrop,
      affectedPlantPart: req.body.affectedPlantPart,
      damageType: req.body.damageType,
      insectVisibility: req.body.insectVisibility,
      distinguishingSymptoms: req.body.distinguishingSymptoms,
      notes: req.body.symptomNotes,
    });

    if (!assessed.valid) {
      return res.status(400).json({
        success: false,
        requestId,
        errorCode: 'UNSUPPORTED_CROP',
        message: assessed.error,
      });
    }

    const r = assessed.result;
    const pestRecordId = crypto.randomUUID();
    const ipmGuidance = getIpmGuidance(r.status, r.organismCategory);

    const doc = await PestIdentification.create({
      pestRecordId,
      requestId,
      idempotencyKey,
      userId,
      farmId: farm?.farmId || null,
      farmName: farm?.name || '',
      cultivationId: cycle?.cycleId || null,
      cropId: r.cropId,
      cropName: cycle?.cropName || r.cropName?.en || effectiveCrop,
      cropStage: cycle?.stage || '',
      assessmentMethod: 'symptom_based',
      canonicalPestId: r.canonicalPestId,
      knowledgeBaseVersion: r.knowledgeBaseVersion,
      cropCompatibility: r.cropCompatibility,
      regionalStatus: r.regionalStatus,
      regionalNotice: r.regionalNotice || { en: '', ta: '' },
      localManagementEligible: Boolean(r.localManagementEligible),
      overview: r.overview || { en: '', ta: '' },
      possibleImpact: r.possibleImpact || { en: '', ta: '' },
      kbSymptoms: r.kbSymptoms || { en: [], ta: [] },
      referenceOnly: r.referenceOnly,
      verifiedGuidanceAvailable: r.verifiedGuidanceAvailable,
      affectedPlantPart: String(req.body.affectedPlantPart || ''),
      damageType: String(req.body.damageType || ''),
      symptomNotes: String(req.body.symptomNotes || '').slice(0, 500),
      symptomObservations: {
        affectedPlantPart: req.body.affectedPlantPart || 'not_sure',
        damageType: req.body.damageType || 'not_sure',
        insectVisibility: req.body.insectVisibility || 'not_sure',
        distinguishingSymptoms: Array.isArray(req.body.distinguishingSymptoms)
          ? req.body.distinguishingSymptoms
          : [],
      },
      status: r.status,
      pestName: r.pestName,
      scientificName: r.scientificName,
      organismCategory: r.organismCategory,
      assessmentCertainty: r.assessmentCertainty,
      visibleCharacteristics: r.visibleCharacteristics,
      observedCropDamage: r.observedCropDamage,
      alternativeIdentifications: r.alternativeIdentifications,
      recommendedNextSteps: r.recommendedNextSteps,
      ipmGuidance,
      managementGuidance: r.managementGuidance,
      sourceReferences: r.sourceReferences,
      provider: 'knowledge_rules',
      requiresExpertConfirmation: true,
    });

    return res.status(200).json({
      success: true,
      requestId,
      result: serializePestRecord(doc),
    });
  } catch (error) {
    console.error(`[TOOLS_PEST_SYMPTOMS][${requestId}] Error:`, error?.message || error);
    return res.status(500).json({
      success: false,
      requestId,
      message: 'Failed to run symptom-based pest assessment.',
    });
  }
});

module.exports = router;
