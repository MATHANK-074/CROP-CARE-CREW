const SecurityActivity = require('../models/SecurityActivity');

const SENSITIVE_META_KEYS = new Set([
  'password',
  'currentPassword',
  'newPassword',
  'otp',
  'token',
  'resetToken',
  'authorization',
  'smtpPass',
]);

function sanitizeMetadata(meta) {
  if (!meta || typeof meta !== 'object' || Array.isArray(meta)) return {};
  const clean = {};
  for (const [k, v] of Object.entries(meta)) {
    if (SENSITIVE_META_KEYS.has(k)) continue;
    if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') {
      clean[k] = typeof v === 'string' ? v.slice(0, 120) : v;
    }
  }
  return clean;
}

async function recordSecurityEvent({
  userId,
  eventType,
  sessionId = null,
  deviceName = null,
  platform = null,
  status = 'info',
  safeMetadata = {},
}) {
  if (!userId || !eventType) return null;
  try {
    return await SecurityActivity.create({
      userId,
      eventType,
      sessionId,
      deviceName,
      platform,
      status,
      safeMetadata: sanitizeMetadata(safeMetadata),
    });
  } catch {
    return null;
  }
}

async function getSecurityActivity({
  userId,
  page = 1,
  limit = 20,
  eventType = null,
  fromDate = null,
  toDate = null,
}) {
  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(50, Math.max(1, Number(limit) || 20));
  const query = { userId };

  if (eventType && eventType !== 'all') {
    query.eventType = String(eventType).trim();
  }

  if (fromDate || toDate) {
    query.createdAt = {};
    if (fromDate) query.createdAt.$gte = new Date(fromDate);
    if (toDate) query.createdAt.$lte = new Date(toDate);
  }

  const [items, total] = await Promise.all([
    SecurityActivity.find(query)
      .sort({ createdAt: -1 })
      .skip((safePage - 1) * safeLimit)
      .limit(safeLimit)
      .lean(),
    SecurityActivity.countDocuments(query),
  ]);

  return {
    items: items.map((item) => ({
      id: String(item._id),
      eventType: item.eventType,
      deviceName: item.deviceName || null,
      platform: item.platform || null,
      status: item.status || 'info',
      safeMetadata: item.safeMetadata || {},
      createdAt: item.createdAt ? new Date(item.createdAt).toISOString() : null,
    })),
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      hasMore: safePage * safeLimit < total,
    },
  };
}

async function getRecentSecurityActivity({ userId, limit = 5 }) {
  const res = await getSecurityActivity({ userId, page: 1, limit });
  return res.items;
}

module.exports = {
  recordSecurityEvent,
  getSecurityActivity,
  getRecentSecurityActivity,
};
