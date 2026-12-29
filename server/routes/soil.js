// server/routes/soil.js
const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const mongoose = require('mongoose');
const SoilAssessment = require('../models/SoilAssessment');
const { evaluateSoilAssessment } = require('../services/soilDecisionEngine');
const { evaluateFarmDecision } = require('../services/farmDecisionEngine');

// Ensure uploads/soil-reports directory exists
const uploadDir = path.join(__dirname, '../uploads/soil-reports');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Multer storage for soil test reports
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadDir);
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const ext = path.extname(file.originalname);
    cb(null, 'soil-report-' + uniqueSuffix + ext);
  }
});

const fileFilter = (req, file, cb) => {
  const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'application/pdf', 'text/plain'];
  if (allowedTypes.includes(file.mimetype) || file.originalname.match(/\.(jpg|jpeg|png|pdf|txt)$/i)) {
    cb(null, true);
  } else {
    cb(new Error('Invalid file type. Only PDF, JPG, JPEG, PNG, and TXT files are allowed.'), false);
  }
};

const upload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: { fileSize: 10 * 1024 * 1024 } // 10MB limit
});

// Helper for optional user extraction from auth token
const getUserIdFromHeader = (req) => {
  try {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const jwt = require('jsonwebtoken');
      const token = authHeader.split(' ')[1];
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      return decoded.id || null;
    }
  } catch (e) {
    // Ignore invalid token for optional auth
  }
  return null;
};

// 1. POST /api/soil/analyze - General endpoint to evaluate normalized soil data
router.post('/analyze', async (req, res) => {
  try {
    const { crop, growthStage, source, soil, fertilizerHistory, symptoms, diseaseContext } = req.body;

    if (!crop || !growthStage) {
      return res.status(400).json({
        success: false,
        message: 'Crop name and growth stage are required.'
      });
    }

    const userId = getUserIdFromHeader(req) || req.body.userId || null;

    const evaluation = evaluateSoilAssessment({
      crop,
      growthStage,
      source: source || 'questionnaire',
      soil: soil || {},
      fertilizerHistory: fertilizerHistory || {},
      symptoms: symptoms || [],
      diseaseContext: diseaseContext || null
    });

    const assessmentRecord = new SoilAssessment({
      userId,
      crop: evaluation.normalizedInput.crop,
      growthStage: evaluation.normalizedInput.growthStage,
      source: evaluation.normalizedInput.source,
      soil: evaluation.normalizedInput.soil,
      fertilizerHistory: evaluation.normalizedInput.fertilizerHistory,
      symptoms: evaluation.normalizedInput.symptoms,
      diseaseContext: evaluation.normalizedInput.diseaseContext,
      recommendations: evaluation.recommendations,
      confidence: evaluation.confidence
    });

    if (mongoose.connection.readyState === 1) {
      try { await assessmentRecord.save(); } catch (e) { console.warn('Record save notice:', e.message); }
    }

    res.json({
      success: true,
      assessment: {
        id: assessmentRecord._id,
        crop: assessmentRecord.crop,
        growthStage: assessmentRecord.growthStage,
        source: assessmentRecord.source,
        sourceLabel: evaluation.sourceLabel,
        confidence: assessmentRecord.confidence,
        soil: assessmentRecord.soil,
        fertilizerHistory: assessmentRecord.fertilizerHistory,
        symptoms: assessmentRecord.symptoms,
        diseaseContext: assessmentRecord.diseaseContext,
        recommendations: assessmentRecord.recommendations,
        createdAt: assessmentRecord.createdAt
      }
    });

  } catch (error) {
    console.error('Soil analyze error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to process soil analysis',
      error: error.message
    });
  }
});

// 1b. POST /api/soil/manual - Authorized Manual Soil Entry
router.post('/manual', async (req, res) => {
  try {
    const {
      crop = 'General Crop',
      growthStage = 'Vegetative',
      location = null,
      village = null,
      field = null,
      soil = {},
      enteredBy = null
    } = req.body;

    const parseField = (val) => {
      if (val === null || val === undefined || val === '' || (typeof val === 'string' && val.trim() === '')) return null;
      const num = Number(val);
      return isNaN(num) ? null : num;
    };

    const nitrogen = parseField(soil.nitrogen);
    const phosphorus = parseField(soil.phosphorus);
    const potassium = parseField(soil.potassium);
    const ph = parseField(soil.ph);
    const moisture = parseField(soil.moisture);
    const organicMatter = parseField(soil.organicMatter);
    const organicCarbon = parseField(soil.organicCarbon);
    const magnesium = parseField(soil.magnesium);

    // Strict Validation
    if (nitrogen !== null && nitrogen < 0) {
      return res.status(400).json({ success: false, message: 'Nitrogen must be non-negative.' });
    }
    if (phosphorus !== null && phosphorus < 0) {
      return res.status(400).json({ success: false, message: 'Phosphorus must be non-negative.' });
    }
    if (potassium !== null && potassium < 0) {
      return res.status(400).json({ success: false, message: 'Potassium must be non-negative.' });
    }
    if (ph !== null && (ph < 3.0 || ph > 11.0)) {
      return res.status(400).json({ success: false, message: 'Soil pH must be within a realistic range (3.0 - 11.0).' });
    }
    if (moisture !== null && (moisture < 0 || moisture > 100)) {
      return res.status(400).json({ success: false, message: 'Soil moisture must be between 0% and 100%.' });
    }
    if (organicMatter !== null && organicMatter < 0) {
      return res.status(400).json({ success: false, message: 'Organic matter must be non-negative.' });
    }

    const cleanedSoil = {
      nitrogen,
      phosphorus,
      potassium,
      ph,
      moisture,
      organicMatter,
      organicCarbon,
      magnesium
    };

    const userId = getUserIdFromHeader(req) || req.body.userId || null;

    const evaluation = evaluateSoilAssessment({
      crop,
      growthStage,
      source: 'manual',
      soil: cleanedSoil
    });

    const assessmentRecord = new SoilAssessment({
      userId,
      crop,
      growthStage,
      source: 'manual',
      enteredBy: enteredBy || userId || 'authorized_user',
      location,
      village,
      field,
      soil: cleanedSoil,
      recommendations: evaluation.recommendations,
      confidence: 'High'
    });

    if (mongoose.connection.readyState === 1) {
      try { await assessmentRecord.save(); } catch (e) { console.warn('Record save notice:', e.message); }
    }

    res.json({
      success: true,
      source: 'manual',
      assessment: {
        id: assessmentRecord._id,
        crop: assessmentRecord.crop,
        growthStage: assessmentRecord.growthStage,
        source: 'manual',
        sourceLabel: '✏️ Manual Entry',
        enteredBy: assessmentRecord.enteredBy,
        location: assessmentRecord.location,
        village: assessmentRecord.village,
        field: assessmentRecord.field,
        confidence: 'High',
        soil: assessmentRecord.soil,
        recommendations: assessmentRecord.recommendations,
        createdAt: assessmentRecord.createdAt
      }
    });
  } catch (error) {
    console.error('Soil manual entry error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to save manual soil entry',
      error: error.message
    });
  }
});

// 1c. POST /api/soil/assess - Assess soil payload
router.post('/assess', async (req, res) => {
  try {
    const { crop = 'General Crop', growthStage = 'Vegetative', source = 'sensor', soil = {}, deviceId = null } = req.body;
    const userId = getUserIdFromHeader(req) || req.body.userId || null;

    const evaluation = evaluateSoilAssessment({
      crop,
      growthStage,
      source,
      soil
    });

    const assessmentRecord = new SoilAssessment({
      userId,
      crop,
      growthStage,
      source,
      deviceId,
      soil: evaluation.normalizedInput.soil,
      recommendations: evaluation.recommendations,
      confidence: evaluation.confidence
    });

    if (mongoose.connection.readyState === 1) {
      try { await assessmentRecord.save(); } catch (e) { console.warn('Record save notice:', e.message); }
    }

    res.json({
      success: true,
      source,
      isLive: source === 'sensor',
      deviceId,
      assessment: {
        id: assessmentRecord._id,
        crop: assessmentRecord.crop,
        growthStage: assessmentRecord.growthStage,
        source: assessmentRecord.source,
        sourceLabel: evaluation.sourceLabel,
        confidence: assessmentRecord.confidence,
        soil: assessmentRecord.soil,
        recommendations: assessmentRecord.recommendations,
        createdAt: assessmentRecord.createdAt
      }
    });
  } catch (error) {
    console.error('Soil assess error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to assess soil data',
      error: error.message
    });
  }
});

// 1d. POST /api/soil/fertilizer-recommendation - Pathway Nutrient Advisory
router.post('/fertilizer-recommendation', async (req, res) => {
  try {
    const { evaluateFertilizerRecommendation } = require('../services/fertilizerDecisionEngine');
    const FertilizerRecommendation = require('../models/FertilizerRecommendation');

    const userId = getUserIdFromHeader(req) || req.body.userId || null;
    const result = evaluateFertilizerRecommendation(req.body);
    if (!result.success) return res.json(result);

    const record = new FertilizerRecommendation({
      userId,
      farmerId: req.body.farmerId || null,
      crop: result.crop,
      growthStage: result.growthStage,
      soilSource: result.soilSource,
      soilSnapshot: result.soilSnapshot,
      preference: result.recommendationType,
      approach: result.approach,
      diseaseSnapshot: result.diseaseSnapshot,
      recommendations: result.recommendations,
      sources: result.sources,
      language: req.body.language || 'en'
    });

    if (mongoose.connection.readyState === 1) {
      try { await record.save(); } catch (e) { console.warn('Fertilizer record save notice:', e.message); }
    }

    res.json({
      success: true,
      id: record._id,
      ...result
    });
  } catch (error) {
    console.error('Soil fertilizer recommendation error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to generate fertilizer recommendation',
      error: error.message
    });
  }
});

// 1e. GET /api/soil/fertilizer-history - Recommendation Traceability History
router.get('/fertilizer-history', async (req, res) => {
  try {
    const FertilizerRecommendation = require('../models/FertilizerRecommendation');
    const userId = getUserIdFromHeader(req) || req.query.userId || null;
    let query = {};
    if (userId) {
      query.userId = userId;
    }

    const history = await FertilizerRecommendation.find(query)
      .sort({ createdAt: -1 })
      .limit(20);

    res.json({
      success: true,
      count: history.length,
      history
    });
  } catch (error) {
    console.error('Fetch soil fertilizer history error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch recommendation history',
      error: error.message
    });
  }
});

// 2. POST /api/soil/questionnaire - Handle questionnaire submission directly
router.post('/questionnaire', async (req, res) => {
  try {
    const {
      crop,
      growthStage,
      recentFertilizer,
      lastAppliedTime,
      symptoms,
      soilCondition,
      recentIrrigation,
      diseaseContext
    } = req.body;

    if (!crop || !growthStage) {
      return res.status(400).json({
        success: false,
        message: 'Crop name and growth stage are required.'
      });
    }

    const userId = getUserIdFromHeader(req) || req.body.userId || null;

    const evaluation = evaluateSoilAssessment({
      crop,
      growthStage,
      source: 'questionnaire',
      soil: {}, // Unmeasured
      fertilizerHistory: {
        type: recentFertilizer || 'None',
        lastApplied: lastAppliedTime || 'Don\'t know'
      },
      symptoms: symptoms || [],
      soilCondition,
      recentIrrigation,
      diseaseContext: diseaseContext || null
    });

    const assessmentRecord = new SoilAssessment({
      userId,
      crop: evaluation.normalizedInput.crop,
      growthStage: evaluation.normalizedInput.growthStage,
      source: 'questionnaire',
      soil: evaluation.normalizedInput.soil,
      fertilizerHistory: evaluation.normalizedInput.fertilizerHistory,
      symptoms: evaluation.normalizedInput.symptoms,
      diseaseContext: evaluation.normalizedInput.diseaseContext,
      recommendations: evaluation.recommendations,
      confidence: evaluation.confidence
    });

    if (mongoose.connection.readyState === 1) {
      try { await assessmentRecord.save(); } catch (e) { console.warn('Record save notice:', e.message); }
    }

    res.json({
      success: true,
      assessment: {
        id: assessmentRecord._id,
        crop: assessmentRecord.crop,
        growthStage: assessmentRecord.growthStage,
        source: assessmentRecord.source,
        sourceLabel: evaluation.sourceLabel,
        confidence: assessmentRecord.confidence,
        soil: assessmentRecord.soil,
        fertilizerHistory: assessmentRecord.fertilizerHistory,
        symptoms: assessmentRecord.symptoms,
        diseaseContext: assessmentRecord.diseaseContext,
        recommendations: assessmentRecord.recommendations,
        createdAt: assessmentRecord.createdAt
      }
    });

  } catch (error) {
    console.error('Soil questionnaire submit error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to process questionnaire submission',
      error: error.message
    });
  }
});

// Handler for report extraction
const handleSoilReportUpload = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'No file uploaded. Please upload a PDF, JPG, JPEG, or PNG report.'
      });
    }

    const { extractSoilReport } = require('../services/soilReportExtractor');
    const filePath = req.file.path;
    const fileName = req.file.originalname;

    const result = await extractSoilReport(filePath, fileName, req.file.mimetype);

    if (!result.success) {
      return res.status(422).json({
        success: false,
        error: result.error || 'Failed to extract soil report data',
        source: result.source,
        samples: [],
        warnings: result.warnings || [],
        diagnostic: result.diagnostic
      });
    }

    res.json({
      success: true,
      file: {
        filename: req.file.filename,
        originalName: fileName,
        path: `/uploads/soil-reports/${req.file.filename}`
      },
      source: result.source,
      extractionMode: result.source.method,
      extractionMethod: result.source.method,
      ocrUsed: result.diagnostic ? result.diagnostic.ocrUsed : false,
      ocrConfidence: result.diagnostic ? result.diagnostic.ocrConfidence : null,
      samples: result.samples,
      extractedSoil: result.extractedSoil,
      labRecommendations: result.labRecommendations,
      warnings: result.warnings,
      diagnostic: result.diagnostic,
      rawTextSnippet: result.diagnostic ? result.diagnostic.rawTextPreview : '',
      message: 'Report processed successfully. Please review and confirm detected values below.'
    });

  } catch (error) {
    console.error('Soil report upload error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to process report upload',
      error: error.message
    });
  }
};

// 3. POST /api/soil/report & POST /api/soil/report/extract
router.post('/report', upload.single('reportFile'), handleSoilReportUpload);
router.post('/report/extract', upload.single('reportFile'), handleSoilReportUpload);

// 4. GET /api/soil/latest - Fetch latest assessment for the current user
router.get('/latest', async (req, res) => {
  try {
    const userId = getUserIdFromHeader(req) || req.query.userId || null;
    let query = {};
    if (userId) {
      query.userId = userId;
    }

    const latest = await SoilAssessment.findOne(query).sort({ createdAt: -1 });

    if (!latest) {
      return res.status(404).json({
        success: false,
        message: 'No soil assessment record found'
      });
    }

    res.json({
      success: true,
      assessment: latest
    });
  } catch (error) {
    console.error('Get latest soil assessment error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching latest soil assessment',
      error: error.message
    });
  }
});

// 5. POST /api/soil/farm-assessment - Integrated Farm Decision Engine
router.post('/farm-assessment', async (req, res) => {
  try {
    const { diseaseResult, soilInput, soilAssessment, cropSelected, growthStage, skipSoil, confirmedCrop } = req.body;
    const userId = getUserIdFromHeader(req) || req.body.userId || null;

    const farmResult = evaluateFarmDecision({
      diseaseResult,
      soilInput,
      soilAssessment,
      cropSelected,
      growthStage,
      skipSoil: Boolean(skipSoil),
      confirmedCrop: confirmedCrop || null
    });

    // Save assessment record if soil evaluation is present
    if (farmResult.nutrientAdvisory && farmResult.nutrientAdvisory.status === 'evaluated') {
      const record = new SoilAssessment({
        userId,
        crop: farmResult.crop,
        growthStage: farmResult.growthStage,
        source: farmResult.nutrientAdvisory.source || 'questionnaire',
        soil: farmResult.nutrientAdvisory.soilParameters || {},
        diseaseContext: diseaseResult ? {
          crop: diseaseResult.crop,
          disease: diseaseResult.disease,
          confidence: diseaseResult.confidence
        } : null,
        recommendations: {
          soilCondition: farmResult.nutrientAdvisory.soilCondition || '',
          possibleDeficiencies: farmResult.nutrientAdvisory.possibleDeficiencies || [],
          deficiencyReasons: farmResult.nutrientAdvisory.deficiencyReasons || [],
          fertilizerGuidance: farmResult.nutrientAdvisory.whatShouldIDoNow || '',
          organicAlternatives: farmResult.nutrientAdvisory.organicAlternatives || [],
          irrigationGuidance: farmResult.irrigationAdvisory.guidance || '',
          warnings: farmResult.warnings || [],
          soilTestingRecommended: farmResult.nutrientAdvisory.soilTestingRecommended || false
        },
        confidence: farmResult.nutrientAdvisory.soilDataConfidence || 'Limited'
      });
      if (mongoose.connection.readyState === 1) {
        try { await record.save(); } catch (e) { console.warn('Record save notice:', e.message); }
      }
    }

    res.json({
      success: true,
      farmAssessment: farmResult
    });
  } catch (error) {
    console.error('Farm assessment error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to process farm assessment',
      error: error.message
    });
  }
});

module.exports = router;
