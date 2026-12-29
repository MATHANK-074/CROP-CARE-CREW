const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const http = require('node:http');
const mongoose = require('mongoose');

const User = require('../models/User');
const SecurityOTP = require('../models/SecurityOTP');
const PasswordResetToken = require('../models/PasswordResetToken');
const AuthSession = require('../models/AuthSession');
const SecurityActivity = require('../models/SecurityActivity');
const authRoutes = require('../routes/auth');
const accountSecurityRoutes = require('../routes/accountSecurity');
const { setMailTransportOverride } = require('../services/emailService');

const TEST_URI = 'mongodb://127.0.0.1:27017/krishiguard_forgot_password_sec_test';
const JWT_SECRET = process.env.JWT_SECRET || 'test_secret_forgot_password_security';

let server;
let baseUrl;
const sentEmails = [];
let simulateSmtpFailure = false;

async function api(method, path, body, token = null, ip = '10.0.0.1') {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      'X-Forwarded-For': ip,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const text = await res.text();
  return { status: res.status, json: text ? JSON.parse(text) : null };
}

function extractOtp(emailObj) {
  const match = String(emailObj?.text || '').match(/Verification Code:\s*(\d{6})/);
  return match ? match[1] : null;
}

test.before(async () => {
  process.env.JWT_SECRET = JWT_SECRET;
  process.env.OTP_HMAC_SECRET = 'test_fp_hmac_secret_987654321';
  process.env.OTP_RESEND_SECONDS = '60';
  process.env.OTP_MAX_ATTEMPTS = '5';
  process.env.OTP_EXPIRY_MINUTES = '10';

  setMailTransportOverride({
    verify: async () => true,
    sendMail: async (mail) => {
      if (simulateSmtpFailure) {
        const err = new Error('Simulated SMTP outage');
        err.code = 'ECONNREFUSED';
        throw err;
      }
      sentEmails.push(mail);
      return { messageId: `fp-mock-${sentEmails.length}` };
    },
  });

  await mongoose.connect(TEST_URI);
  await Promise.all([
    User.syncIndexes(),
    SecurityOTP.syncIndexes(),
    PasswordResetToken.syncIndexes(),
    AuthSession.syncIndexes(),
    SecurityActivity.syncIndexes(),
  ]);
  await Promise.all([
    User.deleteMany({}),
    SecurityOTP.deleteMany({}),
    PasswordResetToken.deleteMany({}),
    AuthSession.deleteMany({}),
    SecurityActivity.deleteMany({}),
  ]);

  const app = express();
  app.set('trust proxy', true);
  app.use(express.json());
  app.use('/api/auth', authRoutes);
  app.use('/api/profile/account-security', accountSecurityRoutes);

  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  setMailTransportOverride(null);
  if (server) await new Promise((resolve) => server.close(resolve));
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

test('1. Unregistered email returns generic 200 without OTP or email', async () => {
  const before = sentEmails.length;
  const res = await api('POST', '/api/auth/forgot-password', {
    email: 'nobody_registered@example.com',
  });
  assert.equal(res.status, 200);
  assert.equal(res.json.ok, true);
  assert.equal(sentEmails.length, before);
  const count = await SecurityOTP.countDocuments({ email: 'nobody_registered@example.com' });
  assert.equal(count, 0);
});

test('2. Valid password recovery flow, confirmation email, old password rejected, old session invalidated', async () => {
  const reg = await api('POST', '/api/auth/register', {
    name: 'Farmer Alpha',
    email: 'alpha@example.com',
    password: 'AlphaInitialPassword123!',
    phone: '9876543210',
  });
  assert.equal(reg.status, 200);
  const oldSessionToken = reg.json.token;

  const beforeEmails = sentEmails.length;
  const reqRes = await api('POST', '/api/auth/forgot-password', { email: 'alpha@example.com' });
  assert.equal(reqRes.status, 200);
  assert.equal(sentEmails.length, beforeEmails + 1);

  const otpMail = sentEmails[sentEmails.length - 1];
  assert.match(otpMail.html, /KrishiGuard/);
  assert.match(otpMail.text, /Valid for 10 minutes/);
  const otp = extractOtp(otpMail);
  assert.match(otp, /^\d{6}$/);

  // Verify OTP not stored in plaintext
  const otpDoc = await SecurityOTP.findOne({ email: 'alpha@example.com' }).lean();
  assert.ok(otpDoc);
  assert.notEqual(otpDoc.otpDigest, otp);

  // Verify OTP -> single-use resetToken
  const verifyRes = await api('POST', '/api/auth/verify-reset-otp', {
    email: 'alpha@example.com',
    otp,
  });
  assert.equal(verifyRes.status, 200);
  assert.ok(verifyRes.json.resetToken);
  const resetToken = verifyRes.json.resetToken;

  // OTP replay rejected
  const replayRes = await api('POST', '/api/auth/verify-reset-otp', {
    email: 'alpha@example.com',
    otp,
  });
  assert.equal(replayRes.status, 400);

  // Mismatched confirmPassword rejected
  const mismatchRes = await api('POST', '/api/auth/reset-password', {
    resetToken,
    newPassword: 'AlphaUpdatedPassword456!',
    confirmPassword: 'DifferentPassword789!',
  });
  assert.equal(mismatchRes.status, 400);
  assert.equal(mismatchRes.json.code, 'PASSWORD_MISMATCH');

  // Valid reset
  const newPass = 'AlphaUpdatedPassword456!';
  const resetRes = await api('POST', '/api/auth/reset-password', {
    resetToken,
    newPassword: newPass,
    confirmPassword: newPass,
  });
  assert.equal(resetRes.status, 200);
  assert.equal(resetRes.json.ok, true);

  // Confirmation email sent
  await new Promise((r) => setTimeout(r, 80));
  const confirmMail = sentEmails[sentEmails.length - 1];
  assert.match(confirmMail.subject, /Password Has Been Changed/);

  // Old session invalidated
  const oldSessionCheck = await api('GET', '/api/profile/account-security', undefined, oldSessionToken);
  assert.equal(oldSessionCheck.status, 401);

  // Old password rejected, new password accepted
  const oldLogin = await api('POST', '/api/auth/login', {
    email: 'alpha@example.com',
    password: 'AlphaInitialPassword123!',
  });
  assert.equal(oldLogin.status, 400);

  const newLogin = await api('POST', '/api/auth/login', {
    email: 'alpha@example.com',
    password: newPass,
  });
  assert.equal(newLogin.status, 200);
  assert.ok(newLogin.json.token);
});

test('3. Cooldown, OTP replacement, expired OTP, wrong OTP, excessive attempts, cross-account isolation', async () => {
  const regB = await api('POST', '/api/auth/register', {
    name: 'Farmer Beta',
    email: 'beta@example.com',
    password: 'BetaInitialPassword123!',
    phone: '9876543211',
  });
  assert.equal(regB.status, 200);

  // Request OTP 1 for beta
  const r1 = await api('POST', '/api/auth/forgot-password', { email: 'beta@example.com' });
  assert.equal(r1.status, 200);
  const otp1 = extractOtp(sentEmails[sentEmails.length - 1]);

  // Immediate resend -> 429 cooldown
  const cooldown = await api('POST', '/api/auth/forgot-password', { email: 'beta@example.com' });
  assert.equal(cooldown.status, 429);
  assert.equal(cooldown.json.code, 'OTP_RESEND_COOLDOWN');

  // Expire cooldown, request OTP 2 -> replaces OTP 1
  await SecurityOTP.updateMany({ email: 'beta@example.com' }, { $set: { resendAvailableAt: new Date(Date.now() - 1000) } });
  const r2 = await api('POST', '/api/auth/forgot-password', { email: 'beta@example.com' });
  assert.equal(r2.status, 200);
  const otp2 = extractOtp(sentEmails[sentEmails.length - 1]);

  // Cross-account: alpha cannot verify beta's OTP
  const cross = await api('POST', '/api/auth/verify-reset-otp', {
    email: 'alpha@example.com',
    otp: otp2,
  });
  assert.equal(cross.status, 400);

  // Replaced otp1 is invalid (if different from otp2)
  if (otp1 !== otp2) {
    const oldOtpRes = await api('POST', '/api/auth/verify-reset-otp', {
      email: 'beta@example.com',
      otp: otp1,
    });
    assert.equal(oldOtpRes.status, 400);
  }

  // Excessive wrong attempts (remaining attempts up to 5 -> 429)
  const wrongOtp = otp2 === '000000' ? '111111' : '000000';
  let sawMaxAttempts = false;
  for (let i = 0; i < 5; i += 1) {
    const bad = await api('POST', '/api/auth/verify-reset-otp', {
      email: 'beta@example.com',
      otp: wrongOtp,
    });
    if (bad.status === 429 && bad.json.code === 'OTP_MAX_ATTEMPTS') {
      sawMaxAttempts = true;
      break;
    }
    assert.equal(bad.status, 400);
  }
  assert.equal(sawMaxAttempts, true);

  // Even correct otp2 is now blocked because max attempts reached
  const blockedCorrect = await api('POST', '/api/auth/verify-reset-otp', {
    email: 'beta@example.com',
    otp: otp2,
  });
  assert.equal(blockedCorrect.status, 429);

  // Expired OTP
  await SecurityOTP.updateMany({ email: 'beta@example.com' }, { $set: { resendAvailableAt: new Date(Date.now() - 1000) } });
  const r3 = await api('POST', '/api/auth/forgot-password', { email: 'beta@example.com' });
  assert.equal(r3.status, 200);
  const otp3 = extractOtp(sentEmails[sentEmails.length - 1]);
  await SecurityOTP.updateMany(
    { email: 'beta@example.com', consumedAt: null, invalidatedAt: null },
    { $set: { expiresAt: new Date(Date.now() - 1000) } }
  );
  const expiredRes = await api('POST', '/api/auth/verify-reset-otp', {
    email: 'beta@example.com',
    otp: otp3,
  });
  assert.equal(expiredRes.status, 400);
  assert.equal(expiredRes.json.code, 'OTP_EXPIRED');
});

test('4. Reset without verification, expired reset token, concurrent token reuse, Google-only guard, SMTP outage', async () => {
  // Password reset without verification
  const noVerify = await api('POST', '/api/auth/reset-password', {
    resetToken: 'deadbeef'.repeat(8),
    newPassword: 'SomeStrongPassword123!',
    confirmPassword: 'SomeStrongPassword123!',
  });
  assert.equal(noVerify.status, 400);
  assert.equal(noVerify.json.code, 'RESET_TOKEN_INVALID');

  // Request & verify fresh OTP for delta (isolated from beta's rate-limit bucket)
  await api('POST', '/api/auth/register', {
    name: 'Farmer Delta',
    email: 'delta@example.com',
    password: 'DeltaInitialPassword123!',
    phone: '9876543217',
  });
  const reqA = await api('POST', '/api/auth/forgot-password', { email: 'delta@example.com' }, null, '10.0.0.5');
  assert.equal(reqA.status, 200);
  const otpA = extractOtp(sentEmails[sentEmails.length - 1]);
  const verA = await api('POST', '/api/auth/verify-reset-otp', { email: 'delta@example.com', otp: otpA }, null, '10.0.0.5');
  assert.equal(verA.status, 200);

  // Expire reset token
  await PasswordResetToken.updateMany({}, { $set: { expiresAt: new Date(Date.now() - 1000) } });
  const expTokenRes = await api('POST', '/api/auth/reset-password', {
    resetToken: verA.json.resetToken,
    newPassword: 'DeltaNewStrongPassword1!',
    confirmPassword: 'DeltaNewStrongPassword1!',
  });
  assert.equal(expTokenRes.status, 400);
  assert.equal(expTokenRes.json.code, 'RESET_TOKEN_INVALID');

  // Concurrent reset-token reuse: exactly 1 succeeds, 1 fails
  await SecurityOTP.updateMany({ email: 'delta@example.com' }, { $set: { resendAvailableAt: new Date(Date.now() - 1000) } });
  const reqB = await api('POST', '/api/auth/forgot-password', { email: 'delta@example.com' }, null, '10.0.0.6');
  assert.equal(reqB.status, 200);
  const otpB = extractOtp(sentEmails[sentEmails.length - 1]);
  const verB = await api('POST', '/api/auth/verify-reset-otp', { email: 'delta@example.com', otp: otpB }, null, '10.0.0.6');
  assert.equal(verB.status, 200);

  const [c1, c2] = await Promise.all([
    api('POST', '/api/auth/reset-password', {
      resetToken: verB.json.resetToken,
      newPassword: 'BetaConcurrentPass111!',
      confirmPassword: 'BetaConcurrentPass111!',
    }),
    api('POST', '/api/auth/reset-password', {
      resetToken: verB.json.resetToken,
      newPassword: 'BetaConcurrentPass222!',
      confirmPassword: 'BetaConcurrentPass222!',
    }),
  ]);
  const statuses = [c1.status, c2.status].sort();
  assert.deepEqual(statuses, [200, 400]);

  // Google-only account cannot receive password reset OTP
  await User.create({
    name: 'Google Farmer',
    email: 'googleonly@example.com',
    password: 'GOOGLE_OAUTH_NO_LOCAL_PASSWORD',
    phone: '9876543219',
    authProvider: 'google',
  });
  const beforeGoogle = sentEmails.length;
  const googleReq = await api('POST', '/api/auth/forgot-password', {
    email: 'googleonly@example.com',
  });
  assert.equal(googleReq.status, 200);
  assert.equal(sentEmails.length, beforeGoogle);

  // Email provider failure returns 503 safely and rolls back OTP challenge so immediate retry works
  await api('POST', '/api/auth/register', {
    name: 'Farmer Gamma',
    email: 'gamma@example.com',
    password: 'GammaInitialPassword123!',
    phone: '9876543218',
  });
  simulateSmtpFailure = true;
  const smtpFail = await api('POST', '/api/auth/forgot-password', { email: 'gamma@example.com' }, null, '10.0.0.9');
  assert.equal(smtpFail.status, 503);
  assert.equal(smtpFail.json.code, 'EMAIL_SERVICE_UNAVAILABLE');
  simulateSmtpFailure = false;

  // Immediate retry succeeds without false 60s cooldown
  const retryOk = await api('POST', '/api/auth/forgot-password', { email: 'gamma@example.com' }, null, '10.0.0.10');
  assert.equal(retryOk.status, 200);

  // Authenticated session-based recovery ignores client-supplied userId/email and uses req.user
  const gammaLogin = await api('POST', '/api/auth/login', {
    email: 'gamma@example.com',
    password: 'GammaInitialPassword123!',
  });
  assert.equal(gammaLogin.status, 200);
  await SecurityOTP.updateMany({ email: 'gamma@example.com' }, { $set: { resendAvailableAt: new Date(Date.now() - 1000) } });
  const beforeSessionMail = sentEmails.length;
  const sessionRecovery = await api(
    'POST',
    '/api/auth/forgot-password/session',
    { userId: '000000000000000000000000', email: 'alpha@example.com' },
    gammaLogin.json.token
  );
  assert.equal(sessionRecovery.status, 200);
  assert.equal(sessionRecovery.json.maskedEmail, 'ga***@example.com');
  assert.equal(sentEmails.length, beforeSessionMail + 1);
  assert.equal(sentEmails[sentEmails.length - 1].to, 'gamma@example.com');
});
