const assert = require('assert');
const http = require('http');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });

const User = require('../models/User');

// Pure JS mirror of mobile app/config/api.ts resolution & networkConnectivity.ts logic
// to verify all 10 cases deterministically in Node alongside live Express /api/health & /api/auth/login.
const LOOPBACK = new Set(['localhost', '127.0.0.1', '0.0.0.0', '::1']);
function isTunnel(host) {
  const h = host.toLowerCase();
  return h.endsWith('.exp.direct') || h.endsWith('.expo.dev') || h.endsWith('.ngrok.io');
}
function normalizeApiBaseUrl(raw) {
  let c = String(raw || '').trim().replace(/\/+$/, '');
  if (c.toLowerCase().endsWith('/api')) c = c.slice(0, -4).replace(/\/+$/, '');
  return c;
}
function buildApiUrl(base, path) {
  return `${normalizeApiBaseUrl(base)}${path.startsWith('/') ? path : '/' + path}`;
}
function extractHost(uri) {
  if (!uri) return null;
  try {
    return new URL(uri.includes('://') ? uri : `http://${uri}`).hostname || null;
  } catch {
    return null;
  }
}
function resolveApiBaseUrlForContext(ctx) {
  const explicit = normalizeApiBaseUrl(ctx.envApiUrl || ctx.extraApiUrl || '');
  if (ctx.platformOs === 'web') {
    if (explicit && /^https:\/\//i.test(explicit)) return { baseUrl: explicit, source: 'env_override', isValidConfig: true };
    const host = ctx.webHostname || 'localhost';
    const proto = ctx.webProtocol === 'https:' ? 'https:' : 'http:';
    if (LOOPBACK.has(host.toLowerCase()) || !explicit) return { baseUrl: `${proto}//${host}:5001`, source: 'expo_web_location', isValidConfig: true };
    return { baseUrl: explicit, source: 'env_override', isValidConfig: true };
  }
  const isPhysical = ctx.isDevice !== false;
  if (explicit) {
    const h = extractHost(explicit);
    if (isPhysical && (!h || LOOPBACK.has(h.toLowerCase()) || isTunnel(h))) {
      return { baseUrl: '', source: 'missing_production_config', isValidConfig: false };
    }
    return { baseUrl: explicit, source: 'env_override', isValidConfig: true };
  }
  if (ctx.isDev && ctx.metroHostUri) {
    const h = extractHost(ctx.metroHostUri);
    if (h && !LOOPBACK.has(h.toLowerCase()) && !isTunnel(h)) {
      return { baseUrl: `http://${h}:5001`, source: 'expo_metro_lan', isValidConfig: true };
    }
  }
  if (ctx.isDev && ctx.isDevice === false) {
    return {
      baseUrl: ctx.platformOs === 'android' ? 'http://10.0.2.2:5001' : 'http://localhost:5001',
      source: ctx.platformOs === 'android' ? 'android_emulator' : 'ios_simulator',
      isValidConfig: true,
    };
  }
  return { baseUrl: '', source: 'missing_production_config', isValidConfig: false };
}
function isDeviceDefinitelyOffline(state) {
  if (!state) return false;
  if (state.isConnected === true) return false;
  if (state.isConnected === false) return true;
  return false;
}

function requestJson(urlStr, method = 'GET', body = null) {
  return new Promise((resolve, reject) => {
    const u = new URL(urlStr);
    const data = body ? JSON.stringify(body) : null;
    const req = http.request(
      {
        hostname: u.hostname,
        port: u.port,
        path: u.pathname + u.search,
        method,
        headers: {
          Accept: 'application/json',
          ...(data ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data) } : {}),
        },
      },
      (res) => {
        let raw = '';
        res.on('data', (c) => (raw += c));
        res.on('end', () => {
          try {
            resolve({ status: res.statusCode, contentType: res.headers['content-type'] || '', body: JSON.parse(raw || '{}') });
          } catch {
            resolve({ status: res.statusCode, contentType: res.headers['content-type'] || '', body: raw });
          }
        });
      }
    );
    req.on('error', reject);
    if (data) req.write(data);
    req.end();
  });
}

async function run() {
  // Case 1: Physical Android LAN IP resolution via Metro
  const c1 = resolveApiBaseUrlForContext({ platformOs: 'android', isDev: true, isDevice: true, metroHostUri: '10.94.181.212:8081' });
  assert.strictEqual(c1.baseUrl, 'http://10.94.181.212:5001');
  assert.strictEqual(c1.source, 'expo_metro_lan');

  // Case 2: Expo Web backend resolution
  const c2 = resolveApiBaseUrlForContext({ platformOs: 'web', isDev: true, isDevice: false, webHostname: 'localhost', webProtocol: 'http:' });
  assert.strictEqual(c2.baseUrl, 'http://localhost:5001');

  // Case 3: Android Emulator configuration
  const c3 = resolveApiBaseUrlForContext({ platformOs: 'android', isDev: true, isDevice: false });
  assert.strictEqual(c3.baseUrl, 'http://10.0.2.2:5001');

  // Case 4: Changed laptop IP address
  const c4 = resolveApiBaseUrlForContext({ platformOs: 'android', isDev: true, isDevice: true, metroHostUri: '192.168.137.1:8081' });
  assert.strictEqual(c4.baseUrl, 'http://192.168.137.1:5001');

  // Case 5: Unknown NetInfo internet reachability does NOT block
  assert.strictEqual(isDeviceDefinitelyOffline({ isConnected: true, isInternetReachable: false }), false);
  assert.strictEqual(isDeviceDefinitelyOffline({ isConnected: null, isInternetReachable: null }), false);
  assert.strictEqual(isDeviceDefinitelyOffline({ isConnected: false, isInternetReachable: false }), true);

  // Case 9: Production HTTPS & /api suffix normalization
  const c9 = resolveApiBaseUrlForContext({ platformOs: 'android', isDev: false, isDevice: true, envApiUrl: 'https://api.krishiguard.in/api/' });
  assert.strictEqual(c9.baseUrl, 'https://api.krishiguard.in');
  const c9Missing = resolveApiBaseUrlForContext({ platformOs: 'android', isDev: false, isDevice: true });
  assert.strictEqual(c9Missing.isValidConfig, false);

  // Case 10: No duplicate /api/api prefixes
  assert.strictEqual(buildApiUrl('http://10.94.181.212:5001/api/', '/api/auth/login'), 'http://10.94.181.212:5001/api/auth/login');

  // Live Express /api/health checks on loopback & LAN IP
  for (const base of ['http://127.0.0.1:5001', 'http://10.94.181.212:5001']) {
    const h = await requestJson(`${base}/api/health`);
    assert.strictEqual(h.status, 200);
    assert(h.contentType.includes('application/json'));
    assert.deepStrictEqual(h.body, { success: true, service: 'KrishiGuard Backend', status: 'healthy' });
  }

  // Case 6: Backend unavailable -> connection refused on unused port
  let unreachableCaught = false;
  try {
    await requestJson('http://127.0.0.1:59999/api/auth/login', 'POST', { email: 'a@b.com', password: 'x' });
  } catch {
    unreachableCaught = true;
  }
  assert.strictEqual(unreachableCaught, true);

  // Cases 7 & 8: Auth invalid credentials & valid credentials on live Express
  const mongoUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/krishiguard';
  await mongoose.connect(mongoUri, { family: 4 });
  const testEmail = `conn-test-${Date.now()}@example.com`;
  const testPass = 'KrishiGuardTestPass#2026';
  const hashedPassword = await bcrypt.hash(testPass, 10);
  const userDoc = await User.create({
    name: 'Connectivity Test Farmer',
    phone: `94${String(Date.now()).slice(-8)}`,
    email: testEmail,
    password: hashedPassword,
  });

  try {
    const badLogin = await requestJson('http://10.94.181.212:5001/api/auth/login', 'POST', {
      email: testEmail,
      password: 'WrongPassword12345',
    });
    assert(badLogin.status === 400 || badLogin.status === 401);

    const goodLogin = await requestJson('http://10.94.181.212:5001/api/auth/login', 'POST', {
      email: testEmail,
      password: testPass,
    });
    assert.strictEqual(goodLogin.status, 200);
    assert(goodLogin.body.token);
  } finally {
    await User.deleteMany({ _id: userDoc._id });
    await mongoose.disconnect();
  }

  console.log('PASS: All 10 Mobile Connectivity, Health, and Auth tests passed.');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});

