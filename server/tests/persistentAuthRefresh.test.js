const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const http = require('node:http');
const mongoose = require('mongoose');

const User = require('../models/User');
const AuthSession = require('../models/AuthSession');
const SecurityOTP = require('../models/SecurityOTP');
const PasswordResetToken = require('../models/PasswordResetToken');
const SecurityActivity = require('../models/SecurityActivity');
const authRoutes = require('../routes/auth');
const { setMailTransportOverride } = require('../services/emailService');

const TEST_URI = 'mongodb://127.0.0.1:27017/krishiguard_persistent_auth_test';
const JWT_SECRET = process.env.JWT_SECRET || 'test_secret_persistent_auth';

let server;
let baseUrl;
const sentEmails = [];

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

test.before(async () => {
  process.env.JWT_SECRET = JWT_SECRET;
  process.env.OTP_HMAC_SECRET = 'test_persistent_auth_hmac_secret';

  setMailTransportOverride({
    verify: async () => true,
    sendMail: async (mail) => {
      sentEmails.push(mail);
      return { messageId: `pa-${sentEmails.length}` };
    },
  });

  await mongoose.connect(TEST_URI);
  await Promise.all([
    User.deleteMany({}),
    AuthSession.deleteMany({}),
    SecurityOTP.deleteMany({}),
    PasswordResetToken.deleteMany({}),
    SecurityActivity.deleteMany({}),
  ]);

  const app = express();
  app.use(express.json());
  app.use('/api/auth', authRoutes);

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

test('1. Register/Login return refreshToken, /refresh rotates atomically and blocks replay', async () => {
  const reg = await api('POST', '/api/auth/register', {
    name: 'Persistent Farmer',
    email: 'persist@example.com',
    password: 'PersistentStrongPassword1!',
    phone: '9876543210',
  });
  assert.equal(reg.status, 200);
  assert.ok(reg.json.token);
  assert.ok(reg.json.refreshToken);

  // Silent refresh succeeds and rotates refreshToken
  const ref1 = await api('POST', '/api/auth/refresh', { refreshToken: reg.json.refreshToken });
  assert.equal(ref1.status, 200);
  assert.ok(ref1.json.token);
  assert.ok(ref1.json.refreshToken);
  assert.notEqual(ref1.json.refreshToken, reg.json.refreshToken);

  // Replay of old refreshToken is rejected AND revokes the active session chain
  const replay = await api('POST', '/api/auth/refresh', { refreshToken: reg.json.refreshToken });
  assert.equal(replay.status, 401);

  const compromisedChild = await api('POST', '/api/auth/refresh', { refreshToken: ref1.json.refreshToken });
  assert.equal(compromisedChild.status, 401);

  // Fresh login -> concurrent refresh requests allow at most 1 rotation and trigger reuse revocation on the second
  const loginConc = await api('POST', '/api/auth/login', {
    email: 'persist@example.com',
    password: 'PersistentStrongPassword1!',
  });
  assert.equal(loginConc.status, 200);
  const [cr1, cr2] = await Promise.all([
    api('POST', '/api/auth/refresh', { refreshToken: loginConc.json.refreshToken }),
    api('POST', '/api/auth/refresh', { refreshToken: loginConc.json.refreshToken }),
  ]);
  const statuses = [cr1.status, cr2.status].sort();
  assert.deepEqual(statuses, [200, 401]);

  // Fresh login -> explicit logout revokes session and blocks subsequent refresh
  const loginLogout = await api('POST', '/api/auth/login', {
    email: 'persist@example.com',
    password: 'PersistentStrongPassword1!',
  });
  assert.equal(loginLogout.status, 200);
  const logout = await api('POST', '/api/auth/logout', {}, loginLogout.json.token);
  assert.equal(logout.status, 200);
  const afterLogout = await api('POST', '/api/auth/refresh', { refreshToken: loginLogout.json.refreshToken });
  assert.equal(afterLogout.status, 401);
});

test('2. Password reset and deleted account invalidate refresh tokens', async () => {
  const login = await api('POST', '/api/auth/login', {
    email: 'persist@example.com',
    password: 'PersistentStrongPassword1!',
  });
  assert.equal(login.status, 200);
  const rt = login.json.refreshToken;
  assert.ok(rt);

  // Forgot password -> verify OTP -> reset password
  await api('POST', '/api/auth/forgot-password', { email: 'persist@example.com' });
  const otpMatch = String(sentEmails[sentEmails.length - 1]?.text || '').match(/Verification Code:\s*(\d{6})/);
  assert.ok(otpMatch);
  const ver = await api('POST', '/api/auth/verify-reset-otp', {
    email: 'persist@example.com',
    otp: otpMatch[1],
  });
  assert.equal(ver.status, 200);

  const reset = await api('POST', '/api/auth/reset-password', {
    resetToken: ver.json.resetToken,
    newPassword: 'UpdatedPersistentPassword2!',
    confirmPassword: 'UpdatedPersistentPassword2!',
  });
  assert.equal(reset.status, 200);

  // Old refresh token is rejected after password reset
  const afterReset = await api('POST', '/api/auth/refresh', { refreshToken: rt });
  assert.equal(afterReset.status, 401);

  // Login with new password, then delete user -> refresh rejected
  const login2 = await api('POST', '/api/auth/login', {
    email: 'persist@example.com',
    password: 'UpdatedPersistentPassword2!',
  });
  assert.equal(login2.status, 200);
  await User.deleteOne({ email: 'persist@example.com' });
  const afterDelete = await api('POST', '/api/auth/refresh', { refreshToken: login2.json.refreshToken });
  assert.equal(afterDelete.status, 401);
});
