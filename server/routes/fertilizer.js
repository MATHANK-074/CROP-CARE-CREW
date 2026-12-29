// server/routes/fertilizer.js
const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const FertilizerRecommendation = require('../models/FertilizerRecommendation');
const { evaluateFertilizerRecommendation } = require('../services/fertilizerDecisionEngine');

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

// 1. POST /api/fertilizer/recommend - Generate Pathway Recommendation (Organic / Chemical / Integrated)
router.post('/recommend', async (req, res) => {
  try {
    const userId = getUserIdFromHeader(req) || req.body.userId || null;
    const recommendationResult = evaluateFertilizerRecommendation(req.body);
    if (!recommendationResult.success) return res.json(recommendationResult);

    // Save historical record for farmer traceability
    const record = new FertilizerRecommendation({
      userId,
      farmerId: req.body.farmerId || null,
      crop: recommendationResult.crop,
      growthStage: recommendationResult.growthStage,
      soilSource: recommendationResult.soilSource,
      soilSnapshot: recommendationResult.soilSnapshot,
      preference: recommendationResult.recommendationType,
      approach: recommendationResult.approach,
      diseaseSnapshot: recommendationResult.diseaseSnapshot,
      recommendations: recommendationResult.recommendations,
      sources: recommendationResult.sources,
      language: req.body.language || 'en'
    });

    if (mongoose.connection.readyState === 1) {
      try { await record.save(); } catch (e) { console.warn('Fertilizer record save notice:', e.message); }
    }

    res.json({
      success: true,
      id: record._id,
      ...recommendationResult
    });
  } catch (error) {
    console.error('Fertilizer recommend error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to generate fertilizer recommendation',
      error: error.message
    });
  }
});

// 2. GET /api/fertilizer/history - Fetch Historical Recommendations
router.get('/history', async (req, res) => {
  try {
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
    console.error('Fetch fertilizer history error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch recommendation history',
      error: error.message
    });
  }
});

module.exports = router;
