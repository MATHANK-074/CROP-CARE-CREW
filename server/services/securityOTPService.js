const crypto = require('crypto');
const SecurityOTP = require('../models/SecurityOTP');

function getOtpConfig() {
  return {
    expiryMinutes: Math.max(1, Number(process.env.OTP_EXPIRY_MINUTES || 10)),
    resendSeconds: Math.max(10, Number(process.env.OTP_RESEND_SECONDS || 60)),
    maxAttempts: Math.max(1, Number(process.env.OTP_MAX_ATTEMPTS || 5)),
    hmacSecret:
      process.env.OTP_HMAC_SECRET ||
      process.env.JWT_SECRET ||
      'krishiguard_fallback_otp_hmac_secret',
  };
}

function makeError(statusCode, code, message, extra = {}) {
  const err = new Error(message);
  err.statusCode = statusCode;
  err.code = code;
  Object.assign(err, extra);
  return err;
}

function generateOTP() {
  const num = crypto.randomInt(0, 1000000);
  return String(num).padStart(6, '0');
}

function computeOTPDigest({ userId, email, purpose, otp }) {
  const { hmacSecret } = getOtpConfig();
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const context = `${String(userId)}:${normalizedEmail}:${purpose}:${String(otp)}`;
  return crypto.createHmac('sha256', hmacSecret).update(context).digest('hex');
}

function constantTimeHexEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) {
    return false;
  }
  return crypto.timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
}

async function checkResendCooldown({ userId, purpose }) {
  const now = new Date();
  const recent = await SecurityOTP.findOne({
    userId,
    purpose,
    consumedAt: null,
    invalidatedAt: null,
    resendAvailableAt: { $gt: now },
  })
    .sort({ createdAt: -1 })
    .lean();

  if (recent) {
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((new Date(recent.resendAvailableAt).getTime() - now.getTime()) / 1000)
    );
    throw makeError(
      429,
      'OTP_RESEND_COOLDOWN',
      `Please wait ${retryAfterSeconds} seconds before requesting another code.`,
      { retryAfterSeconds }
    );
  }
}

async function invalidatePreviousOTP({ userId, purpose }) {
  await SecurityOTP.updateMany(
    {
      userId,
      purpose,
      consumedAt: null,
      invalidatedAt: null,
    },
    { $set: { invalidatedAt: new Date() } }
  );
}

async function createOTPChallenge({ userId, email, purpose }) {
  await checkResendCooldown({ userId, purpose });
  await invalidatePreviousOTP({ userId, purpose });

  const cfg = getOtpConfig();
  const otp = generateOTP();
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const now = Date.now();
  const expiresAt = new Date(now + cfg.expiryMinutes * 60 * 1000);
  const resendAvailableAt = new Date(now + cfg.resendSeconds * 1000);

  const otpDigest = computeOTPDigest({
    userId,
    email: normalizedEmail,
    purpose,
    otp,
  });

  const record = await SecurityOTP.create({
    userId,
    email: normalizedEmail,
    purpose,
    otpDigest,
    expiresAt,
    resendAvailableAt,
    attemptCount: 0,
    maxAttempts: cfg.maxAttempts,
  });

  return {
    challengeId: String(record._id),
    otp,
    expiresAt,
    resendAvailableAt,
    expiryMinutes: cfg.expiryMinutes,
  };
}

async function enforceAttemptLimit(challenge) {
  if (!challenge) {
    throw makeError(400, 'OTP_INVALID', 'Invalid or expired verification code');
  }
  if (challenge.attemptCount >= challenge.maxAttempts) {
    throw makeError(429, 'OTP_MAX_ATTEMPTS', 'Too many incorrect verification attempts');
  }
}

async function verifyOTPChallenge({ userId, email, purpose, otp }) {
  const cleanOtp = String(otp || '').trim();
  if (!/^\d{6}$/.test(cleanOtp)) {
    throw makeError(400, 'OTP_INVALID_FORMAT', 'Verification code must be 6 digits');
  }

  const normalizedEmail = String(email || '').trim().toLowerCase();
  const now = new Date();

  const challenge = await SecurityOTP.findOne({
    userId,
    email: normalizedEmail,
    purpose,
    consumedAt: null,
    invalidatedAt: null,
  }).sort({ createdAt: -1 });

  if (!challenge) {
    throw makeError(400, 'OTP_INVALID', 'Invalid or expired verification code');
  }

  if (challenge.expiresAt <= now) {
    throw makeError(400, 'OTP_EXPIRED', 'Verification code has expired');
  }

  await enforceAttemptLimit(challenge);

  const expectedDigest = computeOTPDigest({
    userId,
    email: normalizedEmail,
    purpose,
    otp: cleanOtp,
  });

  const matches = constantTimeHexEqual(challenge.otpDigest, expectedDigest);
  if (!matches) {
    const updated = await SecurityOTP.findOneAndUpdate(
      {
        _id: challenge._id,
        consumedAt: null,
        invalidatedAt: null,
      },
      { $inc: { attemptCount: 1 } },
      { new: true }
    );
    if (updated && updated.attemptCount >= updated.maxAttempts) {
      throw makeError(429, 'OTP_MAX_ATTEMPTS', 'Too many incorrect verification attempts');
    }
    throw makeError(400, 'OTP_INVALID', 'Invalid verification code');
  }

  // Atomic single-use consumption
  const consumed = await SecurityOTP.findOneAndUpdate(
    {
      _id: challenge._id,
      consumedAt: null,
      invalidatedAt: null,
      expiresAt: { $gt: now },
      $expr: { $lt: ['$attemptCount', '$maxAttempts'] },
    },
    { $set: { consumedAt: now } },
    { new: true }
  );

  if (!consumed) {
    throw makeError(400, 'OTP_INVALID', 'Verification code is no longer valid');
  }

  return consumed;
}

module.exports = {
  generateOTP,
  createOTPChallenge,
  verifyOTPChallenge,
  invalidatePreviousOTP,
  checkResendCooldown,
  enforceAttemptLimit,
  computeOTPDigest,
};
