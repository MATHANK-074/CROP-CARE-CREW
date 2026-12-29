const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const auth = require('../middleware/auth');
const FarmPlot = require('../models/FarmPlot');
const { answerAgriQuestion } = require('../services/agriRagService');
const {
  handleAssistantQuery,
  getAssistantHealth,
} = require('../services/assistant/localAssistantOrchestrator');

// Simple per-user sliding-window rate limiter (30 requests / minute)
const _rateMap = new Map();
function checkRateLimit(userId) {
  const now = Date.now();
  const windowMs = 60_000;
  const maxReqs = 30;
  const key = String(userId || 'anon');
  const prev = (_rateMap.get(key) || []).filter((ts) => now - ts < windowMs);
  if (prev.length >= maxReqs) return false;
  prev.push(now);
  _rateMap.set(key, prev);
  return true;
}

router.get('/health', async (_req, res) => {
  try {
    const health = await getAssistantHealth();
    return res.json(health);
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

router.post('/ask', auth, async (req, res) => {
  try {
    if (!checkRateLimit(req.user.id)) {
      return res.status(429).json({
        success: false,
        message: 'Too many assistant requests; please wait a moment.',
      });
    }

    const body = req.body || {};
    if (body.farmId && mongoose.connection.readyState === 1) {
      const owned = await FarmPlot.exists({ farmId: String(body.farmId), userId: req.user.id });
      if (!owned) {
        return res.status(404).json({
          success: false,
          dataStatus: 'UNAUTHORIZED_FARM_ACCESS_DENIED',
          message: 'Farm not found or access denied.',
        });
      }
    }
    // Preserve legacy soil-specific RAG path when soilTestId or plotId is explicitly passed
    if (body.soilTestId || body.plotId) {
      const result = await answerAgriQuestion({
        userId: req.user.id,
        farmId: body.farmId,
        plotId: body.plotId,
        soilTestId: body.soilTestId,
        language: body.language,
        question: body.question,
        cropOverride: body.cropName,
      });
      return res.status(result.status).json(result.payload);
    }

    const result = await handleAssistantQuery({
      userId: req.user.id,
      sessionId: body.sessionId || 'default',
      farmId: body.farmId || null,
      cropName: body.cropName || null,
      animalId: body.animalId || null,
      language: body.language || null,
      question: body.question,
      explicitTool: body.explicitTool || null,
    });
    return res.status(result.status).json(result.payload);
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
