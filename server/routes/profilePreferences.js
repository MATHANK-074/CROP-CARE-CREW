const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const {
  getFarmPreferences,
  updateFarmPreferences,
  resetFarmPreferences,
  recordLastActiveFarm,
  resolveInitialActiveFarm,
} = require('../services/farmPreferencesService');
const {
  getNotificationPreferences,
  updateNotificationPreferences,
  resetNotificationPreferences,
} = require('../services/notifications/notificationService');
const {
  getUnitsFormatPreferences,
  updateUnitsFormatPreferences,
  resetUnitsFormatPreferences,
} = require('../services/unitsFormatService');
const {
  getSyncSettings,
  updateSyncSettings,
  resetSyncSettings,
} = require('../services/syncSettingsService');
const {
  getDataUsagePreferences,
  updateDataUsagePreferences,
  resetDataUsagePreferences,
} = require('../services/dataUsageService');

function sendError(res, err) {
  const status = err.statusCode || 500;
  return res.status(status).json({
    code: err.code || 'SERVER_ERROR',
    message: err.message || 'Server error',
    ...(err.latest ? { latest: err.latest } : {}),
  });
}

// GET /api/profile/farm-preferences/initial-farm
router.get('/farm-preferences/initial-farm', auth, async (req, res) => {
  try {
    const result = await resolveInitialActiveFarm({ userId: req.user.id });
    return res.json(result);
  } catch (err) {
    return sendError(res, err);
  }
});

// PATCH /api/profile/farm-preferences/last-active-farm
router.patch('/farm-preferences/last-active-farm', auth, async (req, res) => {
  try {
    const result = await recordLastActiveFarm({
      userId: req.user.id,
      farmId: req.body?.farmId,
    });
    return res.json(result);
  } catch (err) {
    return sendError(res, err);
  }
});

// POST /api/profile/farm-preferences/reset
router.post('/farm-preferences/reset', auth, async (req, res) => {
  try {
    const result = await resetFarmPreferences({
      userId: req.user.id,
      farmId: req.body?.farmId || null,
      scope: req.body?.scope || 'all',
      includeMeasurement: Boolean(req.body?.includeMeasurement),
    });
    return res.json(result);
  } catch (err) {
    return sendError(res, err);
  }
});

// GET /api/profile/farm-preferences?farmId=...
router.get('/farm-preferences', auth, async (req, res) => {
  try {
    const result = await getFarmPreferences({
      userId: req.user.id,
      farmId: req.query.farmId ? String(req.query.farmId) : null,
    });
    return res.json(result);
  } catch (err) {
    return sendError(res, err);
  }
});

// PATCH /api/profile/farm-preferences
router.patch('/farm-preferences', auth, async (req, res) => {
  try {
    const result = await updateFarmPreferences({
      userId: req.user.id,
      payload: req.body || {},
    });
    return res.json(result);
  } catch (err) {
    return sendError(res, err);
  }
});

// GET /api/profile/notification-preferences
router.get('/notification-preferences', auth, async (req, res) => {
  try {
    const result = await getNotificationPreferences({ userId: req.user.id });
    return res.json(result);
  } catch (err) {
    return sendError(res, err);
  }
});

// PATCH /api/profile/notification-preferences
router.patch('/notification-preferences', auth, async (req, res) => {
  try {
    const result = await updateNotificationPreferences({
      userId: req.user.id,
      payload: req.body || {},
    });
    return res.json(result);
  } catch (err) {
    return sendError(res, err);
  }
});

// POST /api/profile/notification-preferences/reset
router.post('/notification-preferences/reset', auth, async (req, res) => {
  try {
    const result = await resetNotificationPreferences({ userId: req.user.id });
    return res.json(result);
  } catch (err) {
    return sendError(res, err);
  }
});

// GET /api/profile/units-format
router.get('/units-format', auth, async (req, res) => {
  try {
    const result = await getUnitsFormatPreferences({ userId: req.user.id });
    return res.json(result);
  } catch (err) {
    return sendError(res, err);
  }
});

// PATCH /api/profile/units-format
router.patch('/units-format', auth, async (req, res) => {
  try {
    const result = await updateUnitsFormatPreferences({
      userId: req.user.id,
      payload: req.body || {},
    });
    return res.json(result);
  } catch (err) {
    return sendError(res, err);
  }
});

// POST /api/profile/units-format/reset
router.post('/units-format/reset', auth, async (req, res) => {
  try {
    const result = await resetUnitsFormatPreferences({ userId: req.user.id });
    return res.json(result);
  } catch (err) {
    return sendError(res, err);
  }
});

// GET /api/profile/sync-settings
router.get('/sync-settings', auth, async (req, res) => {
  try {
    const result = await getSyncSettings({ userId: req.user.id });
    return res.json(result);
  } catch (err) {
    return sendError(res, err);
  }
});

// PATCH /api/profile/sync-settings
router.patch('/sync-settings', auth, async (req, res) => {
  try {
    const result = await updateSyncSettings({
      userId: req.user.id,
      payload: req.body || {},
    });
    return res.json(result);
  } catch (err) {
    return sendError(res, err);
  }
});

// POST /api/profile/sync-settings/reset
router.post('/sync-settings/reset', auth, async (req, res) => {
  try {
    const result = await resetSyncSettings({ userId: req.user.id });
    return res.json(result);
  } catch (err) {
    return sendError(res, err);
  }
});

// GET /api/profile/data-usage-preferences
router.get('/data-usage-preferences', auth, async (req, res) => {
  try {
    const result = await getDataUsagePreferences({ userId: req.user.id });
    return res.json(result);
  } catch (err) {
    return sendError(res, err);
  }
});

// PATCH /api/profile/data-usage-preferences
router.patch('/data-usage-preferences', auth, async (req, res) => {
  try {
    const result = await updateDataUsagePreferences({
      userId: req.user.id,
      payload: req.body || {},
    });
    return res.json(result);
  } catch (err) {
    return sendError(res, err);
  }
});

// POST /api/profile/data-usage-preferences/reset
router.post('/data-usage-preferences/reset', auth, async (req, res) => {
  try {
    const result = await resetDataUsagePreferences({ userId: req.user.id });
    return res.json(result);
  } catch (err) {
    return sendError(res, err);
  }
});

module.exports = router;
