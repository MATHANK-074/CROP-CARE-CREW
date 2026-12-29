const crypto = require('crypto');
const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const User = require('../models/User');
const PasswordResetToken = require('../models/PasswordResetToken');
const SecurityOTP = require('../models/SecurityOTP');
const auth = require('../middleware/auth');
const {
  createOTPChallenge,
  verifyOTPChallenge,
} = require('../services/securityOTPService');
const {
  sendPasswordResetOTP,
  sendPasswordChangedNotification,
} = require('../services/emailService');
const {
  createSession,
  extractDeviceMeta,
  revokeAllSessions,
  revokeSession,
  rotateRefreshSession,
} = require('../services/authSessionService');
const { recordSecurityEvent } = require('../services/securityActivityService');

const router = express.Router();

const MIN_NEW_PASSWORD_LENGTH = 15;
const MAX_PASSWORD_LENGTH = 128;

// Simple in-memory rate limiters for auth & OTP endpoints
const rateBuckets = new Map();
function checkRateLimit(key, maxHits, windowMs) {
  const now = Date.now();
  const entry = rateBuckets.get(key);
  if (!entry || entry.resetAt <= now) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= maxHits) {
    return false;
  }
  entry.count += 1;
  return true;
}

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

function getResetTokenSecret() {
  return (
    process.env.OTP_HMAC_SECRET ||
    process.env.JWT_SECRET ||
    'krishiguard_fallback_reset_token_hmac_secret'
  );
}

function hashResetToken(rawToken) {
  return crypto
    .createHmac('sha256', getResetTokenSecret())
    .update(`PASSWORD_RESET:${String(rawToken)}`)
    .digest('hex');
}

function signAuthToken({ user, sessionId }) {
  return jwt.sign(
    {
      id: user._id,
      sid: sessionId,
      av: user.authVersion || 1,
    },
    process.env.JWT_SECRET || 'supersecretkey',
    { expiresIn: '7d' }
  );
}

// Configure multer for profile photo uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = path.join(__dirname, '../uploads');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    const ext = path.extname(file.originalname);
    cb(null, `profile-${req.params.id}-${uniqueSuffix}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed'), false);
    }
  },
});

// Register
router.post('/register', async (req, res) => {
  const { name, email, password, phone, location } = req.body || {};
  const normalizedEmail = normalizeEmail(email);
  if (!name || !normalizedEmail || !password || !phone) {
    return res.status(400).json({ code: 'MISSING_FIELDS', message: 'All fields required' });
  }
  if (typeof password !== 'string' || password.length < MIN_NEW_PASSWORD_LENGTH) {
    return res.status(400).json({
      code: 'PASSWORD_TOO_SHORT',
      message: `Password must be at least ${MIN_NEW_PASSWORD_LENGTH} characters`,
    });
  }
  if (password.length > MAX_PASSWORD_LENGTH) {
    return res.status(400).json({
      code: 'PASSWORD_TOO_LONG',
      message: `Password must not exceed ${MAX_PASSWORD_LENGTH} characters`,
    });
  }

  try {
    const exists = await User.findOne({ email: normalizedEmail });
    if (exists) {
      return res.status(400).json({ code: 'USER_EXISTS', message: 'User already exists' });
    }
    const hash = await bcrypt.hash(password, 10);
    const userData = {
      name: String(name).trim(),
      email: normalizedEmail,
      password: hash,
      phone: String(phone).trim(),
      profile_img: '',
      preferred_language: 'en',
      notifications_enabled: true,
      farm_size: 0,
      soilType: 'Loam',
      primaryCrop: 'Corn',
      farmingExperience: 'Beginner',
      emailVerified: false,
      authVersion: 1,
    };
    if (location && location.type === 'Point' && Array.isArray(location.coordinates)) {
      userData.location = location;
    }
    const user = await User.create(userData);
    const session = await createSession({ userId: user._id, req });
    const token = signAuthToken({ user, sessionId: session.sessionId });

    await recordSecurityEvent({
      userId: user._id,
      eventType: 'LOGIN_SUCCESS',
      sessionId: session.sessionId,
      deviceName: session.deviceName,
      platform: session.platform,
      status: 'success',
      safeMetadata: { method: 'register' },
    });

    return res.json({
      token,
      refreshToken: session._rawRefreshToken,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        location: user.location,
        emailVerified: Boolean(user.emailVerified),
      },
    });
  } catch {
    return res.status(500).json({ message: 'Server error' });
  }
});

// Login
router.post('/login', async (req, res) => {
  const { email, password } = req.body || {};
  const normalizedEmail = normalizeEmail(email);
  if (!normalizedEmail || !password) {
    return res.status(400).json({ code: 'MISSING_FIELDS', message: 'All fields required' });
  }

  try {
    const user = await User.findOne({ email: normalizedEmail });
    if (!user) {
      return res.status(400).json({ code: 'INVALID_CREDENTIALS', message: 'Invalid credentials' });
    }
    const match = await bcrypt.compare(String(password), user.password);
    const meta = extractDeviceMeta(req);
    if (!match) {
      await recordSecurityEvent({
        userId: user._id,
        eventType: 'LOGIN_FAILED',
        deviceName: meta.deviceName,
        platform: meta.platform,
        status: 'warning',
      });
      return res.status(400).json({ code: 'INVALID_CREDENTIALS', message: 'Invalid credentials' });
    }

    const session = await createSession({ userId: user._id, req });
    const token = signAuthToken({ user, sessionId: session.sessionId });

    await recordSecurityEvent({
      userId: user._id,
      eventType: 'LOGIN_SUCCESS',
      sessionId: session.sessionId,
      deviceName: session.deviceName,
      platform: session.platform,
      status: 'success',
      safeMetadata: { method: 'email_password' },
    });

    return res.json({
      token,
      refreshToken: session._rawRefreshToken,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        location: user.location,
        profile_img: user.profile_img,
        emailVerified: Boolean(user.emailVerified),
      },
    });
  } catch {
    return res.status(500).json({ message: 'Server error' });
  }
});

// Silent Refresh Session (rotates refresh token and issues fresh JWT)
router.post('/refresh', async (req, res) => {
  const rawRefreshToken = String(req.body?.refreshToken || '').trim();
  if (!rawRefreshToken) {
    return res.status(401).json({
      code: 'REFRESH_TOKEN_MISSING',
      message: 'Refresh token is required',
    });
  }

  try {
    const rotated = await rotateRefreshSession({ rawRefreshToken, req });
    if (!rotated.valid || !rotated.session) {
      return res.status(401).json({
        code: 'SESSION_REVOKED',
        message: 'Session expired. Please sign in again.',
      });
    }

    const user = await User.findById(rotated.session.userId).select('-password');
    if (!user) {
      await revokeSession({
        userId: rotated.session.userId,
        sessionId: rotated.session.sessionId,
        reason: 'user_not_found',
      }).catch(() => {});
      return res.status(401).json({
        code: 'SESSION_EXPIRED',
        message: 'Account is no longer active. Please sign in again.',
      });
    }

    const token = signAuthToken({ user, sessionId: rotated.session.sessionId });
    return res.json({
      token,
      refreshToken: rotated.rawRefreshToken,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        location: user.location,
        profile_img: user.profile_img,
        preferred_language: user.preferred_language,
        farmingExperience: user.farmingExperience,
        defaultFarmId: user.defaultFarmId ?? null,
        emailVerified: Boolean(user.emailVerified),
      },
    });
  } catch {
    return res.status(500).json({ message: 'Server error' });
  }
});

// Logout (revoke current server session)
router.post('/logout', auth, async (req, res) => {
  try {
    if (req.sessionId) {
      await revokeSession({
        userId: req.user._id,
        sessionId: req.sessionId,
        reason: 'user_logout',
      });
    }
    const meta = extractDeviceMeta(req);
    await recordSecurityEvent({
      userId: req.user._id,
      eventType: 'LOGOUT',
      sessionId: req.sessionId || null,
      deviceName: meta.deviceName,
      platform: meta.platform,
      status: 'info',
    });
    return res.json({ ok: true });
  } catch {
    return res.status(500).json({ message: 'Server error' });
  }
});

// Forgot Password Step 1: Request OTP (account-enumeration safe)
async function handleForgotPasswordRequest(req, res) {
  const normalizedEmail = normalizeEmail(req.body?.email);
  if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    return res.status(400).json({ code: 'INVALID_EMAIL', message: 'Valid email is required' });
  }

  const ipKey = `fp_ip:${req.ip || 'unknown'}`;
  const emailKey = `fp_email:${normalizedEmail}`;
  if (!checkRateLimit(ipKey, 10, 15 * 60 * 1000) || !checkRateLimit(emailKey, 5, 15 * 60 * 1000)) {
    return res.status(429).json({
      code: 'RATE_LIMITED',
      message: 'Too many requests. Please try again later.',
    });
  }

  const genericMessage =
    'If an eligible account exists, a verification code will be sent to its registered email.';

  let createdChallengeId = null;
  try {
    const user = await User.findOne({ email: normalizedEmail });
    if (!user || user.authProvider === 'google' || !user.password) {
      return res.json({ ok: true, message: genericMessage });
    }

    const challenge = await createOTPChallenge({
      userId: user._id,
      email: normalizedEmail,
      purpose: 'PASSWORD_RESET',
    });
    createdChallengeId = challenge.challengeId;

    await sendPasswordResetOTP({
      to: normalizedEmail,
      otp: challenge.otp,
      language: user.preferred_language || 'en',
      expiryMinutes: challenge.expiryMinutes,
    });

    const meta = extractDeviceMeta(req);
    await recordSecurityEvent({
      userId: user._id,
      eventType: 'PASSWORD_RESET_REQUESTED',
      deviceName: meta.deviceName,
      platform: meta.platform,
      status: 'info',
    });

    return res.json({ ok: true, message: genericMessage });
  } catch (err) {
    if (err.code === 'EMAIL_SERVICE_UNAVAILABLE' && createdChallengeId) {
      await SecurityOTP.updateOne(
        { _id: createdChallengeId, consumedAt: null, invalidatedAt: null },
        { $set: { invalidatedAt: new Date() } }
      ).catch(() => {});
    }
    if (err.code === 'OTP_RESEND_COOLDOWN') {
      return res.status(429).json({
        code: err.code,
        message: err.message,
        retryAfterSeconds: err.retryAfterSeconds,
      });
    }
    if (err.code === 'EMAIL_SERVICE_UNAVAILABLE') {
      return res.status(503).json({
        code: 'EMAIL_SERVICE_UNAVAILABLE',
        message: 'Email service temporarily unavailable',
      });
    }
    return res.json({ ok: true, message: genericMessage });
  }
}

router.post('/forgot-password', handleForgotPasswordRequest);
router.post('/forgot-password/request-otp', handleForgotPasswordRequest);

// Authenticated Account Recovery: resolve account strictly from validated server session
router.post('/forgot-password/session', auth, async (req, res) => {
  const user = req.user;
  const normalizedEmail = normalizeEmail(user?.email);
  if (!normalizedEmail) {
    return res.status(400).json({ code: 'EMAIL_MISSING', message: 'No registered email found' });
  }
  if (user.authProvider === 'google') {
    return res.status(403).json({
      code: 'GOOGLE_ACCOUNT_RESET_UNSUPPORTED',
      message: 'Password reset is not supported for Google Sign-In accounts',
    });
  }

  let createdChallengeId = null;
  try {
    const challenge = await createOTPChallenge({
      userId: user._id,
      email: normalizedEmail,
      purpose: 'PASSWORD_RESET',
    });
    createdChallengeId = challenge.challengeId;

    await sendPasswordResetOTP({
      to: normalizedEmail,
      otp: challenge.otp,
      language: user.preferred_language || 'en',
      expiryMinutes: challenge.expiryMinutes,
    });

    const meta = extractDeviceMeta(req);
    await recordSecurityEvent({
      userId: user._id,
      eventType: 'PASSWORD_RESET_REQUESTED',
      sessionId: req.sessionId || null,
      deviceName: meta.deviceName,
      platform: meta.platform,
      status: 'info',
    });

    const [local, domain] = normalizedEmail.split('@');
    const maskedEmail =
      local.length <= 2
        ? `${local[0] || '*'}*@${domain}`
        : `${local.slice(0, 2)}${'*'.repeat(Math.min(6, local.length - 2))}@${domain}`;

    return res.json({
      ok: true,
      maskedEmail,
      resendCooldownSeconds: 60,
    });
  } catch (err) {
    if (err.code === 'EMAIL_SERVICE_UNAVAILABLE' && createdChallengeId) {
      await SecurityOTP.updateOne(
        { _id: createdChallengeId, consumedAt: null, invalidatedAt: null },
        { $set: { invalidatedAt: new Date() } }
      ).catch(() => {});
    }
    return res.status(err.statusCode || 500).json({
      code: err.code || 'SERVER_ERROR',
      message: err.message || 'Server error',
      ...(err.retryAfterSeconds ? { retryAfterSeconds: err.retryAfterSeconds } : {}),
    });
  }
});

// Forgot Password Step 2: Verify OTP -> issue short-lived single-use resetToken
async function handleVerifyResetOtp(req, res) {
  const normalizedEmail = normalizeEmail(req.body?.email);
  const otp = String(req.body?.otp || '').trim();
  if (!normalizedEmail || !otp) {
    return res.status(400).json({ code: 'MISSING_FIELDS', message: 'Email and OTP are required' });
  }

  const ipKey = `fp_verify_ip:${req.ip || 'unknown'}`;
  const emailKey = `fp_verify_email:${normalizedEmail}`;
  if (!checkRateLimit(ipKey, 20, 15 * 60 * 1000) || !checkRateLimit(emailKey, 10, 15 * 60 * 1000)) {
    return res.status(429).json({
      code: 'RATE_LIMITED',
      message: 'Too many verification attempts. Please try again later.',
    });
  }

  try {
    const user = await User.findOne({ email: normalizedEmail });
    if (!user || user.authProvider === 'google' || !user.password) {
      return res.status(400).json({ code: 'OTP_INVALID', message: 'Invalid or expired verification code' });
    }

    await verifyOTPChallenge({
      userId: user._id,
      email: normalizedEmail,
      purpose: 'PASSWORD_RESET',
      otp,
    });

    const rawResetToken = crypto.randomBytes(32).toString('hex');
    const expiryMinutes = Math.max(1, Number(process.env.PASSWORD_RESET_TOKEN_EXPIRY_MINUTES || 10));
    const expiresAt = new Date(Date.now() + expiryMinutes * 60 * 1000);

    await PasswordResetToken.updateMany(
      { userId: user._id, purpose: 'PASSWORD_RESET', consumedAt: null, invalidatedAt: null },
      { $set: { invalidatedAt: new Date() } }
    );

    await PasswordResetToken.create({
      userId: user._id,
      tokenDigest: hashResetToken(rawResetToken),
      purpose: 'PASSWORD_RESET',
      expiresAt,
    });

    return res.json({
      ok: true,
      resetToken: rawResetToken,
      expiresInMinutes: expiryMinutes,
    });
  } catch (err) {
    return res.status(err.statusCode || 400).json({
      code: err.code || 'OTP_INVALID',
      message: err.message || 'Invalid verification code',
    });
  }
}

router.post('/verify-reset-otp', handleVerifyResetOtp);
router.post('/forgot-password/verify-otp', handleVerifyResetOtp);

// Forgot Password Step 3: Reset Password using single-use resetToken
async function handleResetPassword(req, res) {
  const resetToken = String(req.body?.resetToken || '').trim();
  const newPassword = req.body?.newPassword;
  const confirmPassword = req.body?.confirmPassword;

  const ipKey = `fp_reset_ip:${req.ip || 'unknown'}`;
  if (!checkRateLimit(ipKey, 20, 15 * 60 * 1000)) {
    return res.status(429).json({
      code: 'RATE_LIMITED',
      message: 'Too many requests. Please try again later.',
    });
  }

  if (!resetToken || typeof newPassword !== 'string') {
    return res.status(400).json({ code: 'MISSING_FIELDS', message: 'resetToken and newPassword are required' });
  }
  if (confirmPassword !== undefined && confirmPassword !== newPassword) {
    return res.status(400).json({
      code: 'PASSWORD_MISMATCH',
      message: 'Passwords do not match',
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

  try {
    const now = new Date();
    const tokenDigest = hashResetToken(resetToken);
    const consumedToken = await PasswordResetToken.findOneAndUpdate(
      {
        tokenDigest,
        purpose: 'PASSWORD_RESET',
        consumedAt: null,
        invalidatedAt: null,
        expiresAt: { $gt: now },
      },
      { $set: { consumedAt: now } },
      { new: true }
    );

    if (!consumedToken) {
      return res.status(400).json({
        code: 'RESET_TOKEN_INVALID',
        message: 'Password reset token is invalid or expired',
      });
    }

    const user = await User.findById(consumedToken.userId);
    if (!user) {
      return res.status(404).json({ code: 'USER_NOT_FOUND', message: 'User not found' });
    }
    if (user.authProvider === 'google' || !user.password) {
      return res.status(403).json({
        code: 'GOOGLE_ACCOUNT_RESET_UNSUPPORTED',
        message: 'Password reset is not supported for Google Sign-In accounts',
      });
    }

    const hash = await bcrypt.hash(newPassword, 10);
    user.password = hash;
    user.passwordChangedAt = now;
    user.authVersion = (user.authVersion || 1) + 1;
    await user.save();

    await Promise.all([
      revokeAllSessions({ userId: user._id, reason: 'password_reset' }),
      SecurityOTP.updateMany(
        { userId: user._id, purpose: 'PASSWORD_RESET', consumedAt: null, invalidatedAt: null },
        { $set: { invalidatedAt: now } }
      ),
      PasswordResetToken.updateMany(
        { userId: user._id, _id: { $ne: consumedToken._id }, consumedAt: null, invalidatedAt: null },
        { $set: { invalidatedAt: now } }
      ),
    ]);

    const meta = extractDeviceMeta(req);
    await Promise.all([
      recordSecurityEvent({
        userId: user._id,
        eventType: 'PASSWORD_RESET_COMPLETED',
        deviceName: meta.deviceName,
        platform: meta.platform,
        status: 'success',
      }),
      recordSecurityEvent({
        userId: user._id,
        eventType: 'ACCOUNT_RECOVERY_COMPLETED',
        deviceName: meta.deviceName,
        platform: meta.platform,
        status: 'success',
      }),
    ]);

    void sendPasswordChangedNotification({
      to: user.email,
      language: user.preferred_language || 'en',
    }).catch(() => {});

    return res.json({ ok: true, message: 'Password reset successful' });
  } catch {
    return res.status(500).json({ message: 'Server error' });
  }
}

router.post('/reset-password', handleResetPassword);
router.post('/forgot-password/reset', handleResetPassword);

// Get user by ID
router.get('/user/:id', auth, async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select('-password');
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    const userObj = user.toObject();
    if (!userObj.createdAt && user._id && typeof user._id.getTimestamp === 'function') {
      userObj.createdAt = user._id.getTimestamp().toISOString();
    }
    return res.json({ user: userObj });
  } catch {
    return res.status(500).json({ message: 'Server error' });
  }
});

// Update user by ID (used by onboarding & profile services)
router.put('/user/:id', auth, async (req, res) => {
  try {
    if (String(req.user._id) !== String(req.params.id)) {
      return res.status(403).json({ code: 'FORBIDDEN', message: 'Forbidden' });
    }
    const {
      name,
      phone,
      location,
      farm_size,
      soilType,
      primaryCrop,
      farmingExperience,
      preferred_language,
      notifications_enabled,
      onboarding,
      defaultFarmId,
    } = req.body || {};

    const updateFields = {};
    if (name !== undefined) {
      const trimmed = String(name).trim();
      if (!trimmed) {
        return res.status(400).json({ code: 'MISSING_FIELDS', message: 'Name is required' });
      }
      updateFields.name = trimmed;
    }
    if (phone !== undefined) updateFields.phone = String(phone).trim();
    if (location !== undefined) updateFields.location = location;
    if (farm_size !== undefined) updateFields.farm_size = Number(farm_size);
    if (soilType !== undefined) updateFields.soilType = soilType;
    if (primaryCrop !== undefined) updateFields.primaryCrop = primaryCrop;
    if (farmingExperience !== undefined) updateFields.farmingExperience = farmingExperience;
    if (preferred_language !== undefined) updateFields.preferred_language = preferred_language;
    if (notifications_enabled !== undefined) updateFields.notifications_enabled = Boolean(notifications_enabled);
    if (defaultFarmId !== undefined) updateFields.defaultFarmId = defaultFarmId;
    if (onboarding && typeof onboarding === 'object') {
      if (onboarding.completed !== undefined) updateFields['onboarding.completed'] = Boolean(onboarding.completed);
      if (onboarding.currentStep !== undefined) updateFields['onboarding.currentStep'] = Number(onboarding.currentStep);
      if (Array.isArray(onboarding.completedSteps)) updateFields['onboarding.completedSteps'] = onboarding.completedSteps;
      if (Array.isArray(onboarding.skippedSteps)) updateFields['onboarding.skippedSteps'] = onboarding.skippedSteps;
      if (onboarding.activeFarmId !== undefined) updateFields['onboarding.activeFarmId'] = onboarding.activeFarmId;
    }

    const user = await User.findByIdAndUpdate(
      req.user._id,
      { $set: updateFields },
      { new: true }
    ).select('-password');

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    return res.json({ user });
  } catch {
    return res.status(500).json({ message: 'Server error' });
  }
});

// Update user profile
router.put('/profile', auth, async (req, res) => {
  try {
    const {
      name,
      phone,
      location,
      farm_size,
      soilType,
      primaryCrop,
      farmingExperience,
      preferred_language,
      notifications_enabled,
    } = req.body || {};

    const updateFields = {};
    if (name !== undefined) updateFields.name = String(name).trim();
    if (phone !== undefined) updateFields.phone = String(phone).trim();
    if (location !== undefined) updateFields.location = location;
    if (farm_size !== undefined) updateFields.farm_size = Number(farm_size);
    if (soilType !== undefined) updateFields.soilType = soilType;
    if (primaryCrop !== undefined) updateFields.primaryCrop = primaryCrop;
    if (farmingExperience !== undefined) updateFields.farmingExperience = farmingExperience;
    if (preferred_language !== undefined) updateFields.preferred_language = preferred_language;
    if (notifications_enabled !== undefined) updateFields.notifications_enabled = Boolean(notifications_enabled);

    const user = await User.findByIdAndUpdate(
      req.user._id,
      { $set: updateFields },
      { new: true }
    ).select('-password');

    return res.json({ user });
  } catch {
    return res.status(500).json({ message: 'Server error' });
  }
});

// Upload profile image
router.post('/user/:id/profile-image', auth, upload.single('profileImage'), async (req, res) => {
  try {
    if (String(req.user._id) !== String(req.params.id)) {
      return res.status(403).json({ message: 'Forbidden' });
    }
    if (!req.file) {
      return res.status(400).json({ message: 'No image uploaded' });
    }
    const imageUrl = `/uploads/${req.file.filename}`;
    const user = await User.findByIdAndUpdate(
      req.user._id,
      { $set: { profile_img: imageUrl } },
      { new: true }
    ).select('-password');
    return res.json({ profile_img: imageUrl, user });
  } catch {
    return res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
module.exports.MIN_NEW_PASSWORD_LENGTH = MIN_NEW_PASSWORD_LENGTH;
module.exports.signAuthToken = signAuthToken;
