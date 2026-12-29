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
const { generateOTP } = require('../services/securityOTPService');

const TEST_URI = 'mongodb://127.0.0.1:27017/krishiguard_account_security_test';
const JWT_SECRET = process.env.JWT_SECRET || 'test_secret_key_for_account_security';

let server;
let baseUrl;
const sentEmails = [];
let simulateSmtpFailure = false;

async function api(method, path, body, token = null) {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const text = await res.text();
  return { status: res.status, json: text ? JSON.parse(text) : null };
}

function extractOtpFromEmail(emailObj) {
  const match = String(emailObj?.text || '').match(/Verification Code:\s*(\d{6})/);
  return match ? match[1] : null;
}

test.before(async () => {
  process.env.JWT_SECRET = JWT_SECRET;
  process.env.OTP_HMAC_SECRET = 'test_otp_hmac_secret_value_12345';
  process.env.OTP_RESEND_SECONDS = '60';
  process.env.OTP_MAX_ATTEMPTS = '5';
  process.env.OTP_EXPIRY_MINUTES = '5';

  setMailTransportOverride({
    verify: async () => true,
    sendMail: async (mail) => {
      if (simulateSmtpFailure) {
        const err = new Error('Simulated SMTP outage');
        err.code = 'ECONNREFUSED';
        throw err;
      }
      sentEmails.push(mail);
      return { messageId: `mock-${sentEmails.length}` };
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
  app.use(express.json());
  app.use('/api/auth', authRoutes);
  app.use('/api/profile/account-security', accountSecurityRoutes);

  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  setMailTransportOverride(null);
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

test('1. OTP generator produces 6-digit strings preserving leading zeroes', () => {
  for (let i = 0; i < 50; i += 1) {
    const code = generateOTP();
    assert.match(code, /^\d{6}$/);
  }
});

test('2. Registration enforces 15-char policy, creates server session, and Email Verification OTP verifies email', async () => {
  const shortPw = await api('POST', '/api/auth/register', {
    name: 'Short Pass',
    email: 'short@example.com',
    password: 'short',
    phone: '9876543210',
  });
  assert.equal(shortPw.status, 400);
  assert.equal(shortPw.json.code, 'PASSWORD_TOO_SHORT');

  const reg1 = await api('POST', '/api/auth/register', {
    name: 'Sec Farmer 1',
    email: 'sec1@example.com',
    password: 'MyStrongFarmPassphrase1!',
    phone: '9876543210',
  });
  assert.equal(reg1.status, 200);
  assert.ok(reg1.json.token);
  const token1 = reg1.json.token;

  const reg2 = await api('POST', '/api/auth/register', {
    name: 'Sec Farmer 2',
    email: 'sec2@example.com',
    password: 'AnotherStrongPassphrase2!',
    phone: '9876543211',
  });
  assert.equal(reg2.status, 200);
  const token2 = reg2.json.token;

  // Request Email Verification OTP
  const reqOtp = await api('POST', '/api/profile/account-security/email/request-otp', {}, token1);
  assert.equal(reqOtp.status, 200);
  assert.equal(sentEmails.length, 1);
  const otpCode = extractOtpFromEmail(sentEmails[0]);
  assert.match(otpCode, /^\d{6}$/);

  // Verify OTP digest is not plaintext in MongoDB
  const otpDoc = await SecurityOTP.findOne({ email: 'sec1@example.com' }).lean();
  assert.ok(otpDoc);
  assert.notEqual(otpDoc.otpDigest, otpCode);

  // Resend cooldown enforced
  const cooldown = await api('POST', '/api/profile/account-security/email/request-otp', {}, token1);
  assert.equal(cooldown.status, 429);
  assert.equal(cooldown.json.code, 'OTP_RESEND_COOLDOWN');

  // Cross-user cannot verify user1's OTP
  const crossUser = await api(
    'POST',
    '/api/profile/account-security/email/verify-otp',
    { otp: otpCode },
    token2
  );
  assert.equal(crossUser.status, 400);

  // Incorrect OTP rejected
  const wrongOtp = await api(
    'POST',
    '/api/profile/account-security/email/verify-otp',
    { otp: otpCode === '000000' ? '111111' : '000000' },
    token1
  );
  assert.equal(wrongOtp.status, 400);

  // Correct OTP verifies email
  const verified = await api(
    'POST',
    '/api/profile/account-security/email/verify-otp',
    { otp: otpCode },
    token1
  );
  assert.equal(verified.status, 200);
  assert.equal(verified.json.emailVerified, true);

  // Single-use enforcement
  const reuse = await api(
    'POST',
    '/api/profile/account-security/email/verify-otp',
    { otp: otpCode },
    token1
  );
  assert.equal(reuse.status, 400);
});

test('3. Forgot Password flow, enumeration protection, SMTP outage, session invalidation, and Change Password', async () => {
  // Unknown account returns identical generic 200 response (no enumeration)
  const unknownReq = await api('POST', '/api/auth/forgot-password/request-otp', {
    email: 'nonexistent_farmer@example.com',
  });
  assert.equal(unknownReq.status, 200);

  // Simulated SMTP failure returns 503 safely
  simulateSmtpFailure = true;
  const smtpFail = await api('POST', '/api/auth/forgot-password/request-otp', {
    email: 'sec1@example.com',
  });
  assert.equal(smtpFail.status, 503);
  assert.equal(smtpFail.json.code, 'EMAIL_SERVICE_UNAVAILABLE');
  simulateSmtpFailure = false;

  // Reset cooldown by expiring resendAvailableAt for test speed
  await SecurityOTP.updateMany({}, { $set: { resendAvailableAt: new Date(Date.now() - 1000) } });

  const prevCount = sentEmails.length;
  const fpReq = await api('POST', '/api/auth/forgot-password/request-otp', {
    email: 'sec1@example.com',
  });
  assert.equal(fpReq.status, 200);
  assert.equal(sentEmails.length, prevCount + 1);
  const fpOtp = extractOtpFromEmail(sentEmails[sentEmails.length - 1]);

  // Verify OTP -> single-use resetToken
  const fpVerify = await api('POST', '/api/auth/forgot-password/verify-otp', {
    email: 'sec1@example.com',
    otp: fpOtp,
  });
  assert.equal(fpVerify.status, 200);
  assert.ok(fpVerify.json.resetToken);

  // Reset Password
  const newPass = 'ResetStrongFarmPassphrase99!';
  const fpReset = await api('POST', '/api/auth/forgot-password/reset', {
    resetToken: fpVerify.json.resetToken,
    newPassword: newPass,
  });
  assert.equal(fpReset.status, 200);

  // Reset token cannot be reused
  const fpReuse = await api('POST', '/api/auth/forgot-password/reset', {
    resetToken: fpVerify.json.resetToken,
    newPassword: 'AnotherPassphrase99999!',
  });
  assert.equal(fpReuse.status, 400);

  // Old password rejected, new password accepted
  const oldLogin = await api('POST', '/api/auth/login', {
    email: 'sec1@example.com',
    password: 'MyStrongFarmPassphrase1!',
  });
  assert.equal(oldLogin.status, 400);

  const loginA = await api('POST', '/api/auth/login', {
    email: 'sec1@example.com',
    password: newPass,
  });
  assert.equal(loginA.status, 200);
  const tokenA = loginA.json.token;

  const loginB = await api('POST', '/api/auth/login', {
    email: 'sec1@example.com',
    password: newPass,
  });
  assert.equal(loginB.status, 200);
  const tokenB = loginB.json.token;

  // Sessions list shows 2 active sessions
  const sessionsRes = await api('GET', '/api/profile/account-security/sessions', undefined, tokenA);
  assert.equal(sessionsRes.status, 200);
  assert.equal(sessionsRes.json.sessions.length, 2);

  // Revoke other devices from tokenA -> tokenB becomes 401 SESSION_REVOKED
  const revokeOthers = await api(
    'POST',
    '/api/profile/account-security/sessions/revoke-others',
    {},
    tokenA
  );
  assert.equal(revokeOthers.status, 200);
  assert.equal(revokeOthers.json.revokedCount, 1);

  const revokedAccess = await api('GET', '/api/profile/account-security', undefined, tokenB);
  assert.equal(revokedAccess.status, 401);
  assert.equal(revokedAccess.json.code, 'SESSION_REVOKED');

  // Change password from tokenA
  const wrongCur = await api(
    'POST',
    '/api/profile/account-security/change-password',
    { currentPassword: 'WrongCurrentPassword!', newPassword: 'ChangedFarmPassphrase77!' },
    tokenA
  );
  assert.equal(wrongCur.status, 400);
  assert.equal(wrongCur.json.code, 'INCORRECT_CURRENT_PASSWORD');

  const changed = await api(
    'POST',
    '/api/profile/account-security/change-password',
    { currentPassword: newPass, newPassword: 'ChangedFarmPassphrase77!' },
    tokenA
  );
  assert.equal(changed.status, 200);
  assert.ok(changed.json.token);

  // Security activity logs exist, are user-scoped, and contain no raw secrets
  const act = await api('GET', '/api/profile/account-security/activity?limit=10', undefined, changed.json.token);
  assert.equal(act.status, 200);
  assert.ok(act.json.items.length >= 4);
  const serialized = JSON.stringify(act.json.items);
  assert.equal(serialized.includes('ChangedFarmPassphrase77!'), false);
  assert.equal(serialized.includes(fpOtp), false);
});
