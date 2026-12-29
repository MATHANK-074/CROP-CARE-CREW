const crypto = require('crypto');
const AuthSession = require('../models/AuthSession');

const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const REFRESH_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const ACTIVITY_THROTTLE_MS = 60 * 1000;

function getRefreshSecret() {
  return (
    process.env.OTP_HMAC_SECRET ||
    process.env.JWT_SECRET ||
    'krishiguard_fallback_refresh_hmac_secret'
  );
}

function hashRefreshToken(rawToken) {
  return crypto
    .createHmac('sha256', getRefreshSecret())
    .update(`AUTH_REFRESH:${String(rawToken)}`)
    .digest('hex');
}

function extractDeviceMeta(req) {
  const ua = String(req?.headers?.['user-agent'] || '').slice(0, 120);
  const clientDevice = String(req?.headers?.['x-device-name'] || '').trim().slice(0, 60);
  const clientPlatform = String(req?.headers?.['x-device-platform'] || '').trim().slice(0, 30);

  let platform = clientPlatform || 'unknown';
  if (!clientPlatform) {
    if (/android/i.test(ua)) platform = 'android';
    else if (/iphone|ipad|ios/i.test(ua)) platform = 'ios';
    else if (/mozilla|chrome|safari|firefox|edge/i.test(ua)) platform = 'web';
  }

  let browserName = 'KrishiGuard App';
  if (/edg/i.test(ua)) browserName = 'Edge';
  else if (/chrome/i.test(ua)) browserName = 'Chrome';
  else if (/safari/i.test(ua)) browserName = 'Safari';
  else if (/firefox/i.test(ua)) browserName = 'Firefox';

  const deviceName =
    clientDevice ||
    (platform === 'web' ? `${browserName} Web` : `KrishiGuard (${platform})`);

  return { deviceName, platform, browserName };
}

async function createSession({ userId, req }) {
  const sessionId = crypto.randomUUID ? crypto.randomUUID() : crypto.randomBytes(16).toString('hex');
  const rawRefreshToken = crypto.randomBytes(32).toString('hex');
  const meta = extractDeviceMeta(req);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_TTL_MS);
  const refreshExpiresAt = new Date(now.getTime() + REFRESH_TTL_MS);

  const session = await AuthSession.create({
    userId,
    sessionId,
    deviceName: meta.deviceName,
    platform: meta.platform,
    browserName: meta.browserName,
    lastActiveAt: now,
    expiresAt,
    refreshTokenDigest: hashRefreshToken(rawRefreshToken),
    refreshExpiresAt,
  });

  session._rawRefreshToken = rawRefreshToken;
  return session;
}

async function rotateRefreshSession({ rawRefreshToken, req }) {
  if (!rawRefreshToken || typeof rawRefreshToken !== 'string') {
    return { valid: false, reason: 'missing_refresh_token' };
  }
  const now = new Date();
  const currentDigest = hashRefreshToken(rawRefreshToken.trim());
  const nextRawRefreshToken = crypto.randomBytes(32).toString('hex');
  const nextDigest = hashRefreshToken(nextRawRefreshToken);
  const nextExpiresAt = new Date(now.getTime() + SESSION_TTL_MS);
  const nextRefreshExpiresAt = new Date(now.getTime() + REFRESH_TTL_MS);
  const meta = extractDeviceMeta(req);

  const updated = await AuthSession.findOneAndUpdate(
    {
      refreshTokenDigest: currentDigest,
      revokedAt: null,
      refreshExpiresAt: { $gt: now },
    },
    {
      $set: {
        previousRefreshTokenDigest: currentDigest,
        refreshTokenDigest: nextDigest,
        refreshExpiresAt: nextRefreshExpiresAt,
        expiresAt: nextExpiresAt,
        lastActiveAt: now,
        deviceName: meta.deviceName,
        platform: meta.platform,
        browserName: meta.browserName,
      },
    },
    { new: true }
  );

  if (!updated) {
    // Detect refresh-token reuse/replay and revoke the compromised session chain
    const reused = await AuthSession.findOneAndUpdate(
      { previousRefreshTokenDigest: currentDigest, revokedAt: null },
      { $set: { revokedAt: now, revocationReason: 'refresh_token_reuse_detected' } },
      { new: true }
    );
    if (reused) {
      return { valid: false, reason: 'refresh_token_reuse_detected' };
    }
    return { valid: false, reason: 'invalid_or_revoked' };
  }

  return {
    valid: true,
    session: updated,
    rawRefreshToken: nextRawRefreshToken,
  };
}

async function validateSession({ userId, sessionId }) {
  if (!sessionId) return { valid: false, reason: 'missing_session_id' };
  const now = new Date();
  const session = await AuthSession.findOne({
    userId,
    sessionId,
  });

  if (!session) return { valid: false, reason: 'not_found' };
  if (session.revokedAt) return { valid: false, reason: 'revoked' };
  if (session.expiresAt <= now) return { valid: false, reason: 'expired' };
  return { valid: true, session };
}

async function updateSessionActivity(session) {
  if (!session) return;
  const now = Date.now();
  const last = session.lastActiveAt ? new Date(session.lastActiveAt).getTime() : 0;
  if (now - last < ACTIVITY_THROTTLE_MS) return;
  await AuthSession.updateOne(
    { _id: session._id, revokedAt: null },
    { $set: { lastActiveAt: new Date(now) } }
  ).catch(() => {});
}

async function getActiveSessions({ userId, currentSessionId }) {
  const now = new Date();
  const sessions = await AuthSession.find({
    userId,
    revokedAt: null,
    expiresAt: { $gt: now },
  })
    .sort({ lastActiveAt: -1 })
    .lean();

  return sessions.map((s) => ({
    id: s.sessionId,
    deviceName: s.deviceName,
    platform: s.platform,
    clientName: s.browserName,
    createdAt: s.createdAt ? new Date(s.createdAt).toISOString() : null,
    lastActiveAt: s.lastActiveAt ? new Date(s.lastActiveAt).toISOString() : null,
    isCurrent: Boolean(currentSessionId && s.sessionId === currentSessionId),
    status: 'active',
    location: null,
  }));
}

async function revokeSession({ userId, sessionId, reason = 'user_revoked' }) {
  const now = new Date();
  const updated = await AuthSession.findOneAndUpdate(
    { userId, sessionId, revokedAt: null },
    { $set: { revokedAt: now, revocationReason: reason } },
    { new: true }
  );
  return updated;
}

async function revokeOtherSessions({ userId, currentSessionId, reason = 'revoke_others' }) {
  const now = new Date();
  const query = {
    userId,
    revokedAt: null,
    ...(currentSessionId ? { sessionId: { $ne: currentSessionId } } : {}),
  };
  const result = await AuthSession.updateMany(query, {
    $set: { revokedAt: now, revocationReason: reason },
  });
  return result.modifiedCount || 0;
}

async function revokeAllSessions({ userId, reason = 'password_reset' }) {
  const now = new Date();
  const result = await AuthSession.updateMany(
    { userId, revokedAt: null },
    { $set: { revokedAt: now, revocationReason: reason } }
  );
  return result.modifiedCount || 0;
}

module.exports = {
  extractDeviceMeta,
  createSession,
  rotateRefreshSession,
  validateSession,
  updateSessionActivity,
  getActiveSessions,
  revokeSession,
  revokeOtherSessions,
  revokeAllSessions,
};
