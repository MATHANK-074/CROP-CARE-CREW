const express = require('express');
const router = express.Router();
const CropPrice = require('../models/CropPrice');
const govPriceService = require('../services/govPriceService');

// @route   GET /api/prices/crops/:cropName
// @desc    Get cached price data for a specific crop
// @access  Public
router.get('/crops/:cropName', async (req, res) => {
  try {
    const { cropName } = req.params;
    const { city, days = 7 } = req.query;

    const filter = { crop_name: cropName.toLowerCase() };
    if (city) {
      filter.city = new RegExp(city, 'i');
    }

    const since = new Date();
    since.setDate(since.getDate() - parseInt(days, 10));
    filter.date = { $gte: since };

    const prices = await CropPrice.find(filter).sort({ date: -1 }).limit(20);

    res.json({
      success: true,
      data: prices,
      count: prices.length,
      priceUnit: 'unverified',
      unitVerified: false,
      isCached: true,
    });
  } catch (error) {
    console.error('Error fetching crop prices:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching crop prices',
      error: error.message,
    });
  }
});

// @route   POST /api/prices/fetch
// @desc    Fetch and store prices from government API (server-side GOV_API_KEY only)
// @access  Public (scheduled/internal hardening in Phase 9.5/9.6)
router.post('/fetch', async (req, res) => {
  try {
    const { crops, state = 'Tamil Nadu', district = '' } = req.body || {};
    const cropsToFetch = Array.isArray(crops) && crops.length > 0 ? crops : ['Turmeric', 'Tomato', 'Potato', 'Carrot', 'Garlic', 'Onion'];

    const result = await govPriceService.fetchAndStorePrices(cropsToFetch, { state, district });

    if (result.success) {
      return res.json({
        success: true,
        message: `Price fetch completed: ${result.saved} new records saved, ${result.skipped} duplicates skipped`,
        data: result,
      });
    }

    const status = result.code === 'GOV_API_KEY_MISSING' ? 503 : 502;
    return res.status(status).json({
      success: false,
      code: result.code || 'API_ERROR',
      message: result.message,
      data: result,
    });
  } catch (error) {
    console.error('Error in price fetch operation:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching prices from government API',
      error: error.message,
    });
  }
});

// @route   GET /api/prices/latest
// @desc    Get latest cached prices for all crops
// @access  Public
router.get('/latest', async (req, res) => {
  try {
    const { limit = 10 } = req.query;
    const prices = await CropPrice.find({}).sort({ date: -1 }).limit(parseInt(limit, 10));

    res.json({
      success: true,
      data: prices,
      count: prices.length,
      priceUnit: 'unverified',
      unitVerified: false,
      isCached: true,
    });
  } catch (error) {
    console.error('Error fetching latest prices:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching latest prices',
      error: error.message,
    });
  }
});

// @route   GET /api/prices/cities
// @desc    Get available cities for price data
// @access  Public
router.get('/cities', async (req, res) => {
  try {
    const cities = await CropPrice.distinct('city');
    res.json({
      success: true,
      data: cities.sort(),
      count: cities.length,
    });
  } catch (error) {
    console.error('Error fetching cities:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching cities',
      error: error.message,
    });
  }
});

module.exports = router;
