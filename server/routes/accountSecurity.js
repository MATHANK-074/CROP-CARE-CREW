const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const auth = require('../middleware/auth');
const {
  createOTPChallenge,
  verifyOTPChallenge,
} = require('../services/securityOTPService');
const {
  sendEmailVerificationOTP,
  sendPasswordChangedNotification,
} = require('../services/emailService');
const {
  createSession,
  extractDeviceMeta,
  getActiveSessions,
  revokeOtherSessions,
  revokeSession,
} = require('../services/authSessionService');
const {
  getRecentSecurityActivity,
  getSecurityActivity,
  recordSecurityEvent,
} = require('../services/securityActivityService');

const router = express.Router();

const MIN_NEW_PASSWORD_LENGTH = 15;
const MAX_PASSWORD_LENGTH = 128;

// GET /api/profile/account-security
router.get('/', auth, async (req, res) => {
  try {
    const user = req.user;
    const [sessions, recentActivity] = await Promise.all([
      getActiveSessions({ userId: user._id, currentSessionId: req.sessionId }),
      getRecentSecurityActivity({ userId: user._id, limit: 5 }),
    ]);

    return res.json({
      email: user.email || null,
      emailVerificationStatus: user.emailVerified ? 'verified' : 'not_verified',
      emailVerifiedAt: user.emailVerifiedAt
        ? new Date(user.emailVerifiedAt).toISOString()
        : null,
      mobileNumber: user.phone || null,
      mobileVerificationStatus: 'unavailable',
      connectedSignInMethods: [
        {
          id: 'email_password',
          status: user.email ? 'connected' : 'unavailable',
          identifier: user.email || null,
          canConnect: false,
          canDisconnect: false,
        },
      ],
      twoStepVerificationStatus: 'unavailable',
      activeSessionCount: sessions.length,
      passwordChangedAt: user.passwordChangedAt
        ? new Date(user.passwordChangedAt).toISOString()
        : null,
      recentSecurityActivity: recentActivity,
      recoveryAvailability: {
        email: Boolean(user.email),
        emailVerified: Boolean(user.emailVerified),
        mobile: false,
        recoveryCodes: false,
      },
    });
  } catch {
    return res.status(500).json({ message: 'Server error' });
  }
});

// POST /api/profile/account-security/email/request-otp
router.post('/email/request-otp', auth, async (req, res) => {
  try {
    const user = req.user;
    if (!user.email) {
      return res.status(400).json({ code: 'EMAIL_MISSING', message: 'No registered email found' });
    }
    if (user.emailVerified) {
      return res.status(400).json({
        code: 'EMAIL_ALREADY_VERIFIED',
        message: 'Email address is already verified',
      });
    }

    const challenge = await createOTPChallenge({
      userId: user._id,
      email: user.email,
      purpose: 'EMAIL_VERIFICATION',
    });

    await sendEmailVerificationOTP({
      to: user.email,
      otp: challenge.otp,
      language: user.preferred_language || 'en',
      expiryMinutes: challenge.expiryMinutes,
    });

    const meta = extractDeviceMeta(req);
    await recordSecurityEvent({
      userId: user._id,
      eventType: 'EMAIL_VERIFICATION_REQUESTED',
      sessionId: req.sessionId || null,
      deviceName: meta.deviceName,
      platform: meta.platform,
      status: 'info',
    });

    return res.json({
      ok: true,
      expiryMinutes: challenge.expiryMinutes,
      resendCooldownSeconds: Math.max(
        1,
        Math.ceil((challenge.resendAvailableAt.getTime() - Date.now()) / 1000)
      ),
    });
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      code: err.code || 'SERVER_ERROR',
      message: err.message || 'Server error',
      ...(err.retryAfterSeconds ? { retryAfterSeconds: err.retryAfterSeconds } : {}),
    });
  }
});

// POST /api/profile/account-security/email/verify-otp
router.post('/email/verify-otp', auth, async (req, res) => {
  try {
    const user = req.user;
    const otp = String(req.body?.otp || '').trim();
    if (!user.email) {
      return res.status(400).json({ code: 'EMAIL_MISSING', message: 'No registered email found' });
    }

    await verifyOTPChallenge({
      userId: user._id,
      email: user.email,
      purpose: 'EMAIL_VERIFICATION',
      otp,
    });

    const now = new Date();
    const updatedUser = await User.findByIdAndUpdate(
      user._id,
      { $set: { emailVerified: true, emailVerifiedAt: now } },
      { new: true }
    ).select('-password');

    const meta = extractDeviceMeta(req);
    await recordSecurityEvent({
      userId: user._id,
      eventType: 'EMAIL_VERIFIED',
      sessionId: req.sessionId || null,
      deviceName: meta.deviceName,
      platform: meta.platform,
      status: 'success',
    });

    return res.json({
      ok: true,
      emailVerified: Boolean(updatedUser?.emailVerified),
      emailVerifiedAt: updatedUser?.emailVerifiedAt
        ? new Date(updatedUser.emailVerifiedAt).toISOString()
        : now.toISOString(),
    });
  } catch (err) {
    return res.status(err.statusCode || 400).json({
      code: err.code || 'OTP_INVALID',
      message: err.message || 'Invalid verification code',
    });
  }
});

// POST /api/profile/account-security/change-password
router.post('/change-password', auth, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body || {};
    if (typeof currentPassword !== 'string' || typeof newPassword !== 'string') {
      return res.status(400).json({
        code: 'MISSING_FIELDS',
        message: 'currentPassword and newPassword are required',
      });
    }
    if (newPassword.length < MIN_NEW_PASSWORD_LENGTH) {
      return res.status(400).json({
        code: 'PASSWORD_TOO_SHORT',
        message: `Password must be at least ${MIN_NEW_PASSWORD_LENGTH} characters`,
      });
    }
    if (newPassword.length > MAX_PASSWORD_LENGTH) {
      return res.status(400).json({
        code: 'PASSWORD_TOO_LONG',
        message: `Password must not exceed ${MAX_PASSWORD_LENGTH} characters`,
      });
    }
    if (currentPassword === newPassword) {
      return res.status(400).json({
        code: 'PASSWORD_UNCHANGED',
        message: 'New password must differ from current password',
      });
    }

    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ code: 'USER_NOT_FOUND', message: 'User not found' });
    }

    const matches = await bcrypt.compare(currentPassword, user.password);
    if (!matches) {
      return res.status(400).json({
        code: 'INCORRECT_CURRENT_PASSWORD',
        message: 'Current password is incorrect',
      });
    }

    const now = new Date();
    user.password = await bcrypt.hash(newPassword, 10);
    user.passwordChangedAt = now;
    user.authVersion = (user.authVersion || 1) + 1;
    await user.save();

    await revokeOtherSessions({
      userId: user._id,
      currentSessionId: req.sessionId,
      reason: 'password_changed',
    });

    if (req.sessionId) {
      await revokeSession({
        userId: user._id,
        sessionId: req.sessionId,
        reason: 'session_rotated_on_password_change',
      });
    }

    const newSession = await createSession({ userId: user._id, req });
    const newToken = jwt.sign(
      {
        id: user._id,
        sid: newSession.sessionId,
        av: user.authVersion,
      },
      process.env.JWT_SECRET || 'supersecretkey',
      { expiresIn: '7d' }
    );

    const meta = extractDeviceMeta(req);
    await recordSecurityEvent({
      userId: user._id,
      eventType: 'PASSWORD_CHANGED',
      sessionId: newSession.sessionId,
      deviceName: meta.deviceName,
      platform: meta.platform,
      status: 'success',
    });

    void sendPasswordChangedNotification({
      to: user.email,
      language: user.preferred_language || 'en',
    }).catch(() => {});

    return res.json({
      ok: true,
      token: newToken,
      passwordChangedAt: now.toISOString(),
    });
  } catch {
    return res.status(500).json({ message: 'Server error' });
  }
});

// GET /api/profile/account-security/sign-in-methods
router.get('/sign-in-methods', auth, async (req, res) => {
  return res.json({
    methods: [
      {
        id: 'email_password',
        status: req.user.email ? 'connected' : 'unavailable',
        identifier: req.user.email || null,
        canConnect: false,
        canDisconnect: false,
      },
    ],
  });
});

// GET /api/profile/account-security/sessions
router.get('/sessions', auth, async (req, res) => {
  try {
    const sessions = await getActiveSessions({
      userId: req.user._id,
      currentSessionId: req.sessionId,
    });
    return res.json({ sessions });
  } catch {
    return res.status(500).json({ message: 'Server error' });
  }
});

// DELETE /api/profile/account-security/sessions/:sessionId
router.delete('/sessions/:sessionId', auth, async (req, res) => {
  try {
    const targetId = String(req.params.sessionId || '').trim();
    if (!targetId) {
      return res.status(400).json({ code: 'INVALID_SESSION_ID', message: 'Invalid sessionId' });
    }
    if (req.sessionId && targetId === req.sessionId) {
      return res.status(400).json({
        code: 'CANNOT_REVOKE_CURRENT_SESSION',
        message: 'Use logout to end the current device session',
      });
    }

    const revoked = await revokeSession({
      userId: req.user._id,
      sessionId: targetId,
      reason: 'user_revoked_device',
    });

    if (!revoked) {
      return res.status(404).json({ code: 'SESSION_NOT_FOUND', message: 'Session not found' });
    }

    const meta = extractDeviceMeta(req);
    await recordSecurityEvent({
      userId: req.user._id,
      eventType: 'SESSION_REVOKED',
      sessionId: req.sessionId || null,
      deviceName: meta.deviceName,
      platform: meta.platform,
      status: 'info',
      safeMetadata: { revokedDevice: revoked.deviceName },
    });

    return res.json({ ok: true, revokedSessionId: targetId });
  } catch {
    return res.status(500).json({ message: 'Server error' });
  }
});

// POST /api/profile/account-security/sessions/revoke-others
router.post('/sessions/revoke-others', auth, async (req, res) => {
  try {
    const revokedCount = await revokeOtherSessions({
      userId: req.user._id,
      currentSessionId: req.sessionId,
      reason: 'user_revoked_other_devices',
    });

    const meta = extractDeviceMeta(req);
    await recordSecurityEvent({
      userId: req.user._id,
      eventType: 'ALL_OTHER_SESSIONS_REVOKED',
      sessionId: req.sessionId || null,
      deviceName: meta.deviceName,
      platform: meta.platform,
      status: 'info',
      safeMetadata: { revokedCount },
    });

    return res.json({ ok: true, revokedCount });
  } catch {
    return res.status(500).json({ message: 'Server error' });
  }
});

// GET /api/profile/account-security/activity
router.get('/activity', auth, async (req, res) => {
  try {
    const result = await getSecurityActivity({
      userId: req.user._id,
      page: req.query.page,
      limit: req.query.limit,
      eventType: req.query.category || req.query.eventType || null,
      fromDate: req.query.fromDate || null,
      toDate: req.query.toDate || null,
    });
    return res.json(result);
  } catch {
    return res.status(500).json({ message: 'Server error' });
  }
});

// GET /api/profile/account-security/recovery
router.get('/recovery', auth, async (req, res) => {
  return res.json({
    email: req.user.email || null,
    emailVerified: Boolean(req.user.emailVerified),
    emailRecoveryAvailable: Boolean(req.user.email),
    mobileRecoveryAvailable: false,
    recoveryCodesAvailable: false,
  });
});

module.exports = router;
