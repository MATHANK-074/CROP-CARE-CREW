const express = require('express');
const crypto = require('crypto');
const multer = require('multer');
const auth = require('../middleware/auth');
const FarmPlot = require('../models/FarmPlot');
const CultivationCycle = require('../models/CultivationCycle');
const CropDiagnosis = require('../models/CropDiagnosis');
const {
  MAX_IMAGE_BYTES,
  analyzeDiseaseWithGemini,
  checkFastApiHealth,
  fetchFastApiSupportedCrops,
  forwardImageToFastApi,
  isCropInDiseaseV3Scope,
  isCropSupportedByModels,
  loadMesaboSupportedCrops,
  loadV3DiseaseRegistry,
  normalizeCanonicalCrop,
  resolveDiagnosisImagePath,
  retrieveVerifiedAdvisory,
  saveDiagnosisImage,
  validateImageBuffer,
} = require('../services/toolsDiseaseService');
const {
  evaluateSymptomVerification,
  getQuestionsForCrop,
  isDiagnosisEligibleForSymptomVerification,
} = require('../services/diseaseSymptomVerificationService');
const {
  getProviderStatus,
  preprocessImageForAi,
} = require('../services/ai/geminiService');

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_IMAGE_BYTES },
});

function devLog(requestId, stage, details = '') {
  if (process.env.NODE_ENV === 'development') {
    const suffix = details ? ` | ${details}` : '';
    console.log(`[TOOLS_DISEASE][${requestId}] ${stage}${suffix}`);
  }
}

function handleUpload(req, res, next) {
  upload.single('image')(req, res, (err) => {
    if (err) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(413).json({
          success: false,
          errorCode: 'IMAGE_TOO_LARGE',
          predictionStatus: 'invalid_image',
          message: 'Image exceeds maximum allowed size.',
        });
      }
      return res.status(400).json({
        success: false,
        errorCode: 'INVALID_IMAGE',
        predictionStatus: 'invalid_image',
        message: err.message || 'Invalid image upload.',
      });
    }
    next();
  });
}

function serializeDiagnosis(doc) {
  const advisory = doc.advisoryReference || null;
  return {
    diagnosisId: doc.diagnosisId,
    requestId: doc.requestId,
    farmId: doc.farmId,
    farmName: doc.farmName,
    cultivationId: doc.cultivationId,
    cropId: doc.cropId,
    cropName: doc.cropName,
    cropStage: doc.cropStage,
    hasImage: Boolean(doc.imageReference),
    imageUrl: doc.imageReference
      ? `/api/tools/disease/history/${encodeURIComponent(doc.diagnosisId)}/image`
      : null,
    affectedPlantPart: doc.affectedPlantPart || null,
    symptomDescription: doc.symptomDescription || null,
    predictedDisease: doc.predictedDisease,
    canonicalDiseaseId: doc.canonicalDiseaseId,
    detectionType: doc.detectionType,
    modelId: doc.modelId,
    provider: doc.provider || 'local_fastapi',
    modelName: doc.modelName || doc.modelId || null,
    imageSha256: doc.imageSha256 || null,
    assessmentCertainty: doc.assessmentCertainty || null,
    cachedResponse: Boolean(doc.cachedResponse),
    fallbackUsed: Boolean(doc.fallbackUsed),
    promptVersion: doc.promptVersion || null,
    schemaVersion: doc.schemaVersion || null,
    bilingualAnalysis: doc.bilingualAnalysis || null,
    primaryModelId: doc.primaryModelId || doc.modelId,
    fallbackModelIds: doc.fallbackModelIds || [],
    modelVersion: doc.modelVersion,
    rawModelScore: doc.rawModelScore,
    originalModelScore:
      typeof doc.originalModelScore === 'number'
        ? doc.originalModelScore
        : doc.rawModelScore,
    topPredictions: doc.topPredictions || [],
    cropSpecificCandidates: doc.cropSpecificCandidates || [],
    cropMismatch: Boolean(doc.cropMismatch),
    selectedCrop: doc.selectedCrop || doc.cropId || null,
    rawPredictedCrop: doc.rawPredictedCrop || null,
    rawPredictedDisease: doc.rawPredictedDisease || null,
    candidateDisease: doc.candidateDisease || doc.predictedDisease || null,
    recognitionMethod: doc.recognitionMethod || null,
    crossCropMappingApplied: Boolean(doc.crossCropMappingApplied),
    compatibilityRuleId: doc.compatibilityRuleId || null,
    compatibleDiseaseEvidence:
      typeof doc.compatibleDiseaseEvidence === 'number'
        ? doc.compatibleDiseaseEvidence
        : null,
    predictionMargin:
      typeof doc.predictionMargin === 'number' ? doc.predictionMargin : null,
    screeningStatus: doc.screeningStatus || doc.predictionStatus || null,
    decisionReason: doc.decisionReason || doc.uncertaintyReason || null,
    compatibilityRegistryVersion: doc.compatibilityRegistryVersion || null,
    uncertaintyReason: doc.uncertaintyReason || null,
    modelAgreement: doc.modelAgreement || null,
    predictionStatus: doc.predictionStatus,
    uncertaintyStatus: doc.uncertaintyStatus,
    validationStatus: doc.validationStatus || 'ACCURACY_UNVALIDATED',
    expertReferralRequired: doc.expertReferralRequired !== false,
    warnings: doc.warnings || [],
    advisory,
    symptomVerificationEligible: isDiagnosisEligibleForSymptomVerification(doc),
    symptomAssessment: doc.symptomAssessment || null,
    inferenceTimeMs: doc.inferenceTimeMs || 0,
    createdAt: doc.createdAt,
  };
}

router.get('/health', async (_req, res) => {
  const aiHealth = await checkFastApiHealth();
  const geminiStatus = getProviderStatus();
  const primaryProvider = String(process.env.DISEASE_AI_PROVIDER || 'mesabo').toLowerCase();
  const ok =
    primaryProvider === 'mesabo' || primaryProvider === 'local'
      ? Boolean(aiHealth.reachable)
      : Boolean(geminiStatus.enabled && geminiStatus.configured) || aiHealth.reachable;
  res.status(ok ? 200 : 503).json({
    success: ok,
    gateway: 'ok',
    primaryProvider,
    gemini: geminiStatus,
    aiService: aiHealth,
  });
});

router.get('/supported-crops', auth, async (_req, res) => {
  const upstream = await fetchFastApiSupportedCrops();
  if (!upstream.ok) {
    const localReg = loadMesaboSupportedCrops();
    const crops = (localReg.crops || []).map((c) => ({
      crop_id: c.cropId,
      display_name: c.englishName,
      tamil_name: c.tamilName,
      has_healthy_class: Boolean(c.hasHealthyClass),
      supported_disease_count: Array.isArray(c.diseaseClasses) ? c.diseaseClasses.length : 0,
      supported_diseases: c.originalLabels || [],
      preferred_model: localReg.modelId || 'M05',
      local_inference_available: false,
      current_screening_provider: 'mesabo',
      validation_status: 'EXPERIMENTAL_LOCAL_SCREENING',
    }));
    return res.status(200).json({
      success: true,
      localServiceReachable: false,
      provider: 'mesabo',
      model_id: localReg.modelId || 'M05',
      total_crops: crops.length,
      total_classes: localReg.totalClassificationClasses || 38,
      crops,
      supported_crops: crops.map((c) => c.display_name),
      message: upstream.message,
    });
  }
  return res.status(200).json({
    success: true,
    localServiceReachable: true,
    ...upstream.data,
  });
});

router.get('/advisory', auth, (req, res) => {
  const crop = String(req.query.crop || '').trim();
  const disease = String(req.query.disease || '').trim();
  const language = req.query.language === 'ta' ? 'ta' : 'en';
  if (!crop || !disease) {
    return res.status(400).json({
      success: false,
      message: 'crop and disease query parameters are required.',
    });
  }
  const canonicalCrop = normalizeCanonicalCrop(crop);
  const advisory = retrieveVerifiedAdvisory(
    canonicalCrop,
    disease,
    'success',
    language
  );
  return res.status(200).json({
    success: true,
    crop: canonicalCrop,
    disease,
    advisory,
  });
});

router.post('/predict', auth, handleUpload, async (req, res) => {
  const requestId = crypto.randomUUID();
  devLog(requestId, '1. Request received');
  try {
    const userId = req.user.id;
    devLog(requestId, '2. Authentication successful', `userId=${userId}`);
    const farmId = String(req.body.farmId || '').trim();
    const cultivationId = String(
      req.body.cultivationId || req.body.cultivationRecordId || ''
    ).trim();
    const language = req.body.language === 'ta' ? 'ta' : 'en';
    const affectedPlantPart = String(req.body.affectedPlantPart || '').trim();
    const symptomDescription = String(req.body.symptomDescription || '').trim();
    const idempotencyKey = String(req.body.idempotencyKey || '').trim() || undefined;

    if (!farmId || !cultivationId) {
      return res.status(400).json({
        success: false,
        requestId,
        errorCode: 'INVALID_CULTIVATION',
        message: 'farmId and cultivationId are required.',
      });
    }

    if (idempotencyKey) {
      const existing = await CropDiagnosis.findOne({
        userId,
        idempotencyKey,
      }).lean();
      if (existing) {
        devLog(requestId, '12. Response returned (deduplicated)', `diagnosisId=${existing.diagnosisId}`);
        return res.status(200).json({
          success: true,
          requestId,
          deduplicated: true,
          result: serializeDiagnosis(existing),
        });
      }
    }

    const farm = await FarmPlot.findOne({ farmId, userId }).lean();
    if (!farm) {
      devLog(requestId, '3. Farm validation failed', `farmId=${farmId}`);
      return res.status(403).json({
        success: false,
        requestId,
        errorCode: 'FARM_ACCESS_DENIED',
        message: 'Authorized farm not found for this user.',
      });
    }
    devLog(requestId, '3. Farm validated', `farmId=${farm.farmId}`);

    const cycle = await CultivationCycle.findOne({
      cycleId: cultivationId,
      farmId,
      userId,
    }).lean();
    if (!cycle) {
      devLog(requestId, '4. Cultivation validation failed', `cultivationId=${cultivationId}`);
      return res.status(404).json({
        success: false,
        requestId,
        errorCode: 'INVALID_CULTIVATION',
        message: 'Cultivation record not found for the selected farm.',
      });
    }

    if (cycle.status !== 'active' && cycle.status !== 'harvesting') {
      devLog(requestId, '4. Cultivation inactive', `status=${cycle.status}`);
      return res.status(400).json({
        success: false,
        requestId,
        errorCode: 'INVALID_CULTIVATION',
        message: 'Disease prediction is only available for active cultivation cycles.',
      });
    }
    devLog(requestId, '4. Cultivation validated', `cycleId=${cycle.cycleId}`);

    const canonicalCrop = normalizeCanonicalCrop(cycle.cropName);
    if (!isCropInDiseaseV3Scope(canonicalCrop)) {
      return res.status(400).json({
        success: false,
        requestId,
        errorCode: 'UNSUPPORTED_DISEASE_CROP',
        predictionStatus: 'unsupported_crop',
        message: `${cycle.cropName} is not in the active V3 disease detection scope (Tomato, Potato, Chilli, Brinjal, Okra, Cassava).`,
      });
    }
    if (!req.file || !req.file.buffer) {
      return res.status(400).json({
        success: false,
        requestId,
        errorCode: 'INVALID_IMAGE',
        predictionStatus: 'invalid_image',
        message: 'Crop photograph is required.',
      });
    }
    devLog(requestId, '5. Image received', `bytes=${req.file.buffer.length}`);

    const imgCheck = await preprocessImageForAi(req.file.buffer);
    if (!imgCheck.valid) {
      devLog(requestId, '6. Image validation failed', imgCheck.errorCode);
      return res.status(imgCheck.status).json({
        success: false,
        requestId,
        errorCode: imgCheck.errorCode || 'INVALID_IMAGE',
        predictionStatus: 'invalid_image',
        message: imgCheck.message,
      });
    }
    devLog(requestId, '6. Image validation successful', `${imgCheck.originalFormat} ${imgCheck.originalWidth}x${imgCheck.originalHeight}`);
    devLog(requestId, '7. Canonical crop identified', `crop=${canonicalCrop}`);

    const diagnosisId = crypto.randomUUID();
    const imageReference = saveDiagnosisImage(
      userId,
      diagnosisId,
      req.file.buffer,
      imgCheck.originalFormat
    );

    const primaryProvider = String(process.env.DISEASE_AI_PROVIDER || 'mesabo').toLowerCase();
    const fallbackEnabled =
      String(process.env.DISEASE_LOCAL_FALLBACK_ENABLED ?? 'false').toLowerCase() !== 'false';

    if (primaryProvider === 'gemini') {
      devLog(requestId, '8. Gemini request started', `crop=${cycle.cropName}`);
      const gemRes = await analyzeDiseaseWithGemini({
        userId,
        farmId: farm.farmId,
        cropName: cycle.cropName,
        cropStage: cycle.stage || '',
        affectedPlantPart,
        symptomDescription,
        imageSha256: imgCheck.imageSha256,
        processedBuffer: imgCheck.processedBuffer,
        mimeType: imgCheck.mimeType,
      });
      devLog(requestId, '9. Gemini response received', `ok=${gemRes.ok} cached=${Boolean(gemRes.cached)}`);

      if (gemRes.ok && gemRes.data) {
        const g = gemRes.data;
        const advisoryStatus =
          g.status === 'possible_disease' || g.status === 'no_obvious_disease'
            ? 'success'
            : g.status;
        const advisory = retrieveVerifiedAdvisory(
          canonicalCrop,
          g.diseaseName?.en || '',
          advisoryStatus,
          language
        );
        devLog(requestId, '10. Knowledge retrieval completed', advisory.knowledgeStatus);

        const doc = await CropDiagnosis.create({
          diagnosisId,
          requestId,
          idempotencyKey,
          userId,
          farmId: farm.farmId,
          farmName: farm.name || '',
          cultivationId: cycle.cycleId,
          cropId: canonicalCrop,
          cropName: cycle.cropName,
          cropStage: cycle.stage || '',
          imageReference,
          imageSha256: imgCheck.imageSha256,
          affectedPlantPart,
          symptomDescription,
          predictedDisease: g.diseaseName?.en || null,
          canonicalDiseaseId: advisory?.diseaseInformation?.diseaseId || null,
          detectionType: 'GEMINI_VISUAL_SCREENING',
          provider: 'gemini',
          modelId: gemRes.model,
          modelName: gemRes.model,
          primaryModelId: gemRes.model,
          fallbackModelIds: [],
          assessmentCertainty: g.assessmentCertainty || 'low',
          cachedResponse: Boolean(gemRes.cached),
          fallbackUsed: false,
          promptVersion: gemRes.promptVersion,
          schemaVersion: gemRes.schemaVersion,
          bilingualAnalysis: g,
          predictionStatus: g.status,
          uncertaintyStatus:
            g.status === 'possible_disease' || g.status === 'no_obvious_disease'
              ? 'PROVISIONAL_OK'
              : g.status.toUpperCase(),
          validationStatus: 'PRELIMINARY_AI_SCREENING',
          cropMismatch: Boolean(g.cropMismatch),
          expertReferralRequired: g.requiresExpertConfirmation !== false,
          warnings: [
            'Preliminary AI visual screening only; confirm with an agricultural expert before chemical treatment.',
          ],
          advisoryReference: advisory,
        });
        devLog(requestId, '11-12. Gemini diagnosis saved & returned', `diagnosisId=${doc.diagnosisId}`);
        return res.status(200).json({
          success: true,
          requestId,
          result: serializeDiagnosis(doc),
        });
      }

      // Gemini failed: only fall back to local FastAPI when enabled, crop supported, and outage/quota/timeout
      if (!fallbackEnabled || !isCropSupportedByModels(canonicalCrop)) {
        return res.status(gemRes.statusCode || 503).json({
          success: false,
          requestId,
          errorCode: gemRes.errorCode || 'AI_SERVICE_UNAVAILABLE',
          message: gemRes.message || 'AI disease analysis is temporarily unavailable.',
        });
      }
      devLog(requestId, '8b. Falling back to local FastAPI V2', `reason=${gemRes.errorCode}`);
    }

    if (!isCropSupportedByModels(canonicalCrop)) {
      const advisory = retrieveVerifiedAdvisory(
        canonicalCrop,
        null,
        'unsupported_crop',
        language
      );
      const doc = await CropDiagnosis.create({
        diagnosisId,
        requestId,
        idempotencyKey,
        userId,
        farmId: farm.farmId,
        farmName: farm.name || '',
        cultivationId: cycle.cycleId,
        cropId: canonicalCrop,
        cropName: cycle.cropName,
        cropStage: cycle.stage || '',
        imageReference,
        affectedPlantPart,
        symptomDescription,
        predictionStatus: 'unsupported_crop',
        uncertaintyStatus: 'EXPERT_REFERRAL_REQUIRED',
        validationStatus: 'ACCURACY_UNVALIDATED',
        expertReferralRequired: true,
        warnings: [
          `Disease scanning is not currently available for ${cycle.cropName}.`,
        ],
        advisoryReference: advisory,
      });
      devLog(requestId, '11-12. Unsupported crop saved & returned', `diagnosisId=${diagnosisId}`);
      return res.status(200).json({
        success: true,
        requestId,
        result: serializeDiagnosis(doc),
      });
    }

    devLog(requestId, '8. FastAPI request started', `crop=${canonicalCrop}`);
    const aiRes = await forwardImageToFastApi({
      buffer: req.file.buffer,
      originalname: req.file.originalname,
      mimetype: req.file.mimetype,
      canonicalCrop,
      language,
    });
    devLog(requestId, '9. FastAPI response received', `ok=${aiRes.ok} status=${aiRes.predictionStatus}`);

    if (!aiRes.ok) {
      await CropDiagnosis.create({
        diagnosisId,
        requestId,
        idempotencyKey,
        userId,
        farmId: farm.farmId,
        farmName: farm.name || '',
        cultivationId: cycle.cycleId,
        cropId: canonicalCrop,
        cropName: cycle.cropName,
        cropStage: cycle.stage || '',
        imageReference,
        affectedPlantPart,
        symptomDescription,
        predictionStatus: aiRes.predictionStatus || 'service_unavailable',
        uncertaintyStatus: 'EXPERT_REFERRAL_REQUIRED',
        validationStatus: 'ACCURACY_UNVALIDATED',
        expertReferralRequired: true,
        warnings: [aiRes.message],
        advisoryReference: null,
      }).catch(() => {});

      return res.status(aiRes.statusCode || 503).json({
        success: false,
        requestId,
        errorCode: aiRes.errorCode || 'AI_SERVICE_UNAVAILABLE',
        message: aiRes.message,
      });
    }

    const raw = aiRes.rawBody || {};
    const predictionStatus = aiRes.predictionStatus;
    const advisory = retrieveVerifiedAdvisory(
      canonicalCrop,
      raw.disease,
      predictionStatus,
      language
    );
    devLog(requestId, '10. Knowledge retrieval completed', advisory.knowledgeStatus);

    let doc;
    try {
      doc = await CropDiagnosis.create({
        diagnosisId,
        requestId: raw.request_id || requestId,
        idempotencyKey,
        userId,
        farmId: farm.farmId,
        farmName: farm.name || '',
        cultivationId: cycle.cycleId,
        cropId: canonicalCrop,
        cropName: cycle.cropName,
        cropStage: cycle.stage || '',
        imageReference,
        affectedPlantPart,
        symptomDescription,
        predictedDisease: raw.disease || null,
        canonicalDiseaseId:
          advisory?.diseaseInformation?.diseaseId || null,
        detectionType: raw.detection_type || null,
        provider: primaryProvider === 'mesabo' ? 'mesabo_local_resnet50' : 'local_fastapi',
        modelId: raw.model_id || 'M05',
        modelName: raw.model_id === 'M05' ? 'mesabo/agri-plant-disease-resnet50' : (raw.model_id || null),
        imageSha256: imgCheck.imageSha256,
        primaryModelId: raw.primary_model_id || raw.model_id || 'M05',
        fallbackModelIds: Array.isArray(raw.fallback_model_ids)
          ? raw.fallback_model_ids
          : [],
        modelVersion: raw.model_version || null,
        rawModelScore:
          typeof raw.raw_model_score === 'number' ? raw.raw_model_score : null,
        originalModelScore:
          typeof raw.original_model_score === 'number'
            ? raw.original_model_score
            : typeof raw.raw_model_score === 'number'
              ? raw.raw_model_score
              : null,
        topPredictions: Array.isArray(raw.top_predictions)
          ? raw.top_predictions.map((p) => ({
              classIndex: p.class_index,
              disease: p.disease,
              rawScore: p.raw_score,
            }))
          : [],
        cropSpecificCandidates: Array.isArray(raw.crop_specific_candidates)
          ? raw.crop_specific_candidates.map((p) => ({
              classIndex: p.class_index,
              disease: p.disease,
              rawScore: p.raw_score,
            }))
          : [],
        cropMismatch: Boolean(raw.crop_mismatch),
        selectedCrop: raw.selected_crop || canonicalCrop,
        rawPredictedCrop: raw.raw_predicted_crop || null,
        rawPredictedDisease: raw.raw_predicted_disease || null,
        candidateDisease: raw.candidate_disease || raw.disease || null,
        recognitionMethod: raw.recognition_method || null,
        crossCropMappingApplied: Boolean(raw.cross_crop_mapping_applied),
        compatibilityRuleId: raw.compatibility_rule_id || null,
        compatibleDiseaseEvidence:
          typeof raw.compatible_disease_evidence === 'number'
            ? raw.compatible_disease_evidence
            : null,
        predictionMargin:
          typeof raw.prediction_margin === 'number' ? raw.prediction_margin : null,
        screeningStatus: raw.screening_status || predictionStatus,
        decisionReason: raw.decision_reason || raw.uncertainty_reason || null,
        compatibilityRegistryVersion: raw.compatibility_registry_version || null,
        uncertaintyReason: raw.uncertainty_reason || null,
        modelAgreement: raw.model_agreement || null,
        predictionStatus,
        uncertaintyStatus: raw.uncertainty_status || null,
        validationStatus: raw.validation_status || 'ACCURACY_UNVALIDATED',
        expertReferralRequired:
          raw.expert_referral_required !== undefined
            ? Boolean(raw.expert_referral_required)
            : true,
        warnings: Array.isArray(raw.warnings) ? raw.warnings : [],
        advisoryReference: advisory,
        inferenceTimeMs: Number(raw.inference_time_ms) || 0,
      });
    } catch (dbErr) {
      console.error(`[TOOLS_DISEASE][${requestId}] MongoDB persistence failed:`, dbErr?.message || dbErr);
      return res.status(500).json({
        success: false,
        requestId,
        errorCode: 'PREDICTION_SAVE_FAILED',
        message: 'Prediction completed but could not be saved. Please try again.',
      });
    }

    devLog(requestId, '11. MongoDB persistence completed', `diagnosisId=${doc.diagnosisId}`);
    devLog(requestId, '12. Response returned');

    return res.status(200).json({
      success: true,
      requestId,
      result: serializeDiagnosis(doc),
    });
  } catch (error) {
    console.error(`[TOOLS_DISEASE][${requestId}] Unhandled error:`, error?.message || error);
    return res.status(500).json({
      success: false,
      requestId,
      errorCode: 'MODEL_INFERENCE_FAILED',
      message: 'Failed to process crop disease prediction.',
    });
  }
});

router.get('/symptom-questions', auth, (req, res) => {
  const crop = normalizeCanonicalCrop(String(req.query.crop || '').trim());
  if (!crop) {
    return res.status(400).json({ success: false, message: 'crop query parameter is required.' });
  }
  const data = getQuestionsForCrop(crop);
  return res.status(200).json({ success: true, ...data });
});

router.post('/history/:diagnosisId/symptom-assessment', auth, async (req, res) => {
  try {
    const diagnosisId = String(req.params.diagnosisId || '').trim();
    const doc = await CropDiagnosis.findOne({
      diagnosisId,
      userId: req.user.id,
    });
    if (!doc) {
      return res.status(404).json({
        success: false,
        errorCode: 'DIAGNOSIS_NOT_FOUND',
        message: 'Diagnosis record not found for this user.',
      });
    }

    const submissionKey = String(req.body?.submissionKey || '').trim() || null;
    if (
      doc.symptomAssessment &&
      submissionKey &&
      doc.symptomAssessment.submissionKey === submissionKey
    ) {
      return res.status(200).json({
        success: true,
        deduplicated: true,
        result: serializeDiagnosis(doc.toObject()),
      });
    }

    const language = req.body?.language === 'ta' ? 'ta' : 'en';
    const result = evaluateSymptomVerification({
      cropId: doc.cropId,
      predictionStatus: doc.predictionStatus,
      uncertaintyReason: doc.uncertaintyReason,
      decisionReason: doc.decisionReason,
      answers: req.body?.answers,
    });

    let safeAdvisory = null;
    if (
      result.assessmentStatus === 'symptom_assisted_possible_condition' &&
      result.supportedCandidates.length === 1
    ) {
      const adv = retrieveVerifiedAdvisory(
        doc.cropId,
        result.supportedCandidates[0].diseaseId,
        'success',
        language
      );
      if (adv) {
        safeAdvisory = {
          ...adv,
          chemicalManagement: null,
          warnings: [
            'Symptom-assisted screening only; chemical treatment is withheld pending field verification.',
          ],
        };
      }
    }

    doc.symptomAssessment = {
      ...result,
      submissionKey,
      safeAdvisory,
      assessedAt: new Date().toISOString(),
    };
    await doc.save();

    return res.status(200).json({
      success: true,
      result: serializeDiagnosis(doc.toObject()),
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      message: err?.message || 'Failed to save symptom assessment.',
    });
  }
});

router.get('/history', auth, async (req, res) => {
  try {
    const query = { userId: req.user.id };
    if (req.query.farmId) query.farmId = String(req.query.farmId).trim();
    if (req.query.crop) {
      query.cropId = normalizeCanonicalCrop(String(req.query.crop));
    }
    if (req.query.status) {
      query.predictionStatus = String(req.query.status).trim();
    }
    if (req.query.from || req.query.to) {
      query.createdAt = {};
      if (req.query.from) query.createdAt.$gte = new Date(String(req.query.from));
      if (req.query.to) query.createdAt.$lte = new Date(String(req.query.to));
    }

    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 30));
    const records = await CropDiagnosis.find(query)
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();

    return res.status(200).json({
      success: true,
      count: records.length,
      items: records.map(serializeDiagnosis),
    });
  } catch (error) {
    console.error('Error in GET /api/tools/disease/history:', error?.message || error);
    return res.status(500).json({
      success: false,
      message: 'Failed to load prediction history.',
    });
  }
});

router.get('/history/:id', auth, async (req, res) => {
  try {
    const doc = await CropDiagnosis.findOne({
      diagnosisId: String(req.params.id).trim(),
      userId: req.user.id,
    }).lean();
    if (!doc) {
      return res.status(404).json({
        success: false,
        message: 'Prediction record not found.',
      });
    }
    return res.status(200).json({
      success: true,
      result: serializeDiagnosis(doc),
    });
  } catch (error) {
    console.error('Error in GET /api/tools/disease/history/:id:', error?.message || error);
    return res.status(500).json({
      success: false,
      message: 'Failed to load prediction record.',
    });
  }
});

router.get('/history/:id/image', auth, async (req, res) => {
  try {
    const doc = await CropDiagnosis.findOne({
      diagnosisId: String(req.params.id).trim(),
      userId: req.user.id,
    }).lean();
    if (!doc || !doc.imageReference) {
      return res.status(404).json({ success: false, message: 'Image not found.' });
    }
    const absPath = resolveDiagnosisImagePath(doc.imageReference);
    if (!absPath) {
      return res.status(404).json({ success: false, message: 'Image file missing.' });
    }
    return res.sendFile(absPath);
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to load image.' });
  }
});

module.exports = router;
