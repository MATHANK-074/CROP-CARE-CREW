const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const {
  registerNotificationDevice,
  unregisterNotificationDevice,
  listUserNotifications,
  getUnreadCount,
  markNotificationRead,
  markAllNotificationsRead,
  dismissNotification,
} = require('../services/notifications/notificationService');

function sendError(res, err) {
  return res.status(err.statusCode || 500).json({
    code: err.code || 'SERVER_ERROR',
    message: err.message || 'Server error',
  });
}

// POST /api/notifications/devices/register
router.post('/devices/register', auth, async (req, res) => {
  try {
    const result = await registerNotificationDevice({
      userId: req.user.id,
      payload: req.body || {},
    });
    return res.status(200).json(result);
  } catch (err) {
    return sendError(res, err);
  }
});

// DELETE /api/notifications/devices/:installationId
router.delete('/devices/:installationId', auth, async (req, res) => {
  try {
    const result = await unregisterNotificationDevice({
      userId: req.user.id,
      installationId: req.params.installationId,
    });
    return res.json(result);
  } catch (err) {
    return sendError(res, err);
  }
});

// GET /api/notifications/unread-count
router.get('/unread-count', auth, async (req, res) => {
  try {
    const result = await getUnreadCount({ userId: req.user.id });
    return res.json(result);
  } catch (err) {
    return sendError(res, err);
  }
});

// PATCH /api/notifications/read-all
router.patch('/read-all', auth, async (req, res) => {
  try {
    const result = await markAllNotificationsRead({
      userId: req.user.id,
      farmId: req.body?.farmId ? String(req.body.farmId).trim() : null,
      category: req.body?.category ? String(req.body.category).trim() : null,
    });
    return res.json(result);
  } catch (err) {
    return sendError(res, err);
  }
});

// GET /api/notifications
router.get('/', auth, async (req, res) => {
  try {
    const result = await listUserNotifications({
      userId: req.user.id,
      category: req.query.category ? String(req.query.category).trim() : null,
      farmId: req.query.farmId ? String(req.query.farmId).trim() : null,
      unreadOnly: req.query.unreadOnly === 'true',
      limit: req.query.limit,
      cursor: req.query.cursor ? String(req.query.cursor) : null,
    });
    return res.json(result);
  } catch (err) {
    return sendError(res, err);
  }
});

// PATCH /api/notifications/:notificationId/read
router.patch('/:notificationId/read', auth, async (req, res) => {
  try {
    const result = await markNotificationRead({
      userId: req.user.id,
      notificationId: String(req.params.notificationId || '').trim(),
    });
    return res.json(result);
  } catch (err) {
    return sendError(res, err);
  }
});

// DELETE /api/notifications/:notificationId
router.delete('/:notificationId', auth, async (req, res) => {
  try {
    const result = await dismissNotification({
      userId: req.user.id,
      notificationId: String(req.params.notificationId || '').trim(),
    });
    return res.json(result);
  } catch (err) {
    return sendError(res, err);
  }
});

module.exports = router;
