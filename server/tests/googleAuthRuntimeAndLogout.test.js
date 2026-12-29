const assert = require('assert');
const fs = require('fs');
const path = require('path');

const MOBILE_ROOT = path.join(__dirname, '..', '..', 'mobile app');
const CAPABILITIES_PATH = path.join(MOBILE_ROOT, 'services', 'auth', 'authCapabilities.ts');
const GOOGLE_AUTH_PATH = path.join(MOBILE_ROOT, 'services', 'auth', 'googleAuthService.ts');
const AUTH_CONTEXT_PATH = path.join(MOBILE_ROOT, 'context', 'AuthContext.tsx');

/**
 * Pure mirror of detectAuthRuntimeCapabilities logic to verify runtime classification matrix.
 */
function classifyRuntime({ platformOs, executionEnvironment, appOwnership, isDev, hasNativeGoogleModule }) {
  if (platformOs === 'web') {
    return { runtimeKind: 'web', isExpoGo: false, isWeb: true, nativeGoogleSignInAvailable: false };
  }
  const isExpoGo = executionEnvironment === 'storeClient' || appOwnership === 'expo';
  if (isExpoGo) {
    return { runtimeKind: 'expo_go', isExpoGo: true, isWeb: false, nativeGoogleSignInAvailable: false };
  }
  const runtimeKind = isDev ? 'dev_build' : 'production_apk';
  return {
    runtimeKind,
    isExpoGo: false,
    isWeb: false,
    nativeGoogleSignInAvailable: Boolean(hasNativeGoogleModule),
  };
}

function runTests() {
  let passed = 0;

  // 1. Runtime capability matrix (never relies solely on Platform.OS === 'android')
  const expoGoAndroid = classifyRuntime({
    platformOs: 'android',
    executionEnvironment: 'storeClient',
    appOwnership: 'expo',
    isDev: true,
    hasNativeGoogleModule: false,
  });
  assert.strictEqual(expoGoAndroid.runtimeKind, 'expo_go');
  assert.strictEqual(expoGoAndroid.nativeGoogleSignInAvailable, false);

  const webRuntime = classifyRuntime({
    platformOs: 'web',
    executionEnvironment: 'bare',
    appOwnership: null,
    isDev: false,
    hasNativeGoogleModule: false,
  });
  assert.strictEqual(webRuntime.runtimeKind, 'web');
  assert.strictEqual(webRuntime.nativeGoogleSignInAvailable, false);

  const devBuild = classifyRuntime({
    platformOs: 'android',
    executionEnvironment: 'bare',
    appOwnership: null,
    isDev: true,
    hasNativeGoogleModule: true,
  });
  assert.strictEqual(devBuild.runtimeKind, 'dev_build');
  assert.strictEqual(devBuild.nativeGoogleSignInAvailable, true);

  const prodApk = classifyRuntime({
    platformOs: 'android',
    executionEnvironment: 'standalone',
    appOwnership: null,
    isDev: false,
    hasNativeGoogleModule: true,
  });
  assert.strictEqual(prodApk.runtimeKind, 'production_apk');
  assert.strictEqual(prodApk.nativeGoogleSignInAvailable, true);

  const unlinkedNative = classifyRuntime({
    platformOs: 'android',
    executionEnvironment: 'standalone',
    appOwnership: null,
    isDev: false,
    hasNativeGoogleModule: false,
  });
  assert.strictEqual(unlinkedNative.nativeGoogleSignInAvailable, false);
  passed += 1;

  // 2. Verify authCapabilities.ts checks storeClient, expo ownership, web, and TurboModuleRegistry
  const capSrc = fs.readFileSync(CAPABILITIES_PATH, 'utf8');
  assert.ok(capSrc.includes("TurboModuleRegistry?.get?.('RNGoogleSignin')"));
  assert.ok(capSrc.includes("executionEnvironment === 'storeClient'"));
  assert.ok(capSrc.includes("appOwnership === 'expo'"));
  assert.ok(capSrc.includes("platformOs === 'web'"));
  passed += 1;

  // 3. Verify googleAuthService.ts gates require() behind nativeGoogleSignInAvailable
  const googleSrc = fs.readFileSync(GOOGLE_AUTH_PATH, 'utf8');
  const gateIdx = googleSrc.indexOf('if (!capabilities.nativeGoogleSignInAvailable)');
  const reqIdx = googleSrc.indexOf("require('@react-native-google-signin/google-signin')");
  assert.ok(gateIdx !== -1 && reqIdx !== -1 && gateIdx < reqIdx);
  assert.ok(googleSrc.includes('getGoogleAuthCapabilities()'));
  assert.ok(googleSrc.includes('provider_error_ignored'));
  passed += 1;

  // 4. Verify AuthContext.tsx has single-flight logout guard + finally cleanup
  const ctxSrc = fs.readFileSync(AUTH_CONTEXT_PATH, 'utf8');
  assert.ok(ctxSrc.includes('signOutPromiseRef'));
  assert.ok(ctxSrc.includes('clearSecureSession()'));
  assert.ok(ctxSrc.includes('sessionRef.current = null'));
  assert.ok(ctxSrc.includes("setStatus('unauthenticated')"));
  assert.ok(ctxSrc.includes('finally {'));
  passed += 1;

  console.log(`googleAuthRuntimeAndLogout.test.js: ${passed}/4 checks passed`);
}

runTests();
