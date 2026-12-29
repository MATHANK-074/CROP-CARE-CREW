const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const express = require('express');
const http = require('http');

const {
  isTrustedGitHubReleaseUrl,
  doesReleaseUrlMatchVersion,
  validateReleaseMetadata,
  loadReleaseMetadata,
  evaluateAppVersion,
} = require('../services/appVersionService');
const appVersionRouter = require('../routes/appVersion');

const SAMPLE_SHA256 = 'a'.repeat(64);

async function runTests() {
  let passed = 0;

  // 1. Default metadata is in safe draft state (no unpublished APK advertised)
  const defaultMetadata = loadReleaseMetadata();
  assert.strictEqual(defaultMetadata.platform, 'android');
  assert.strictEqual(defaultMetadata.releaseState, 'draft');
  assert.strictEqual(defaultMetadata.latestVersion, '1.0.0');
  assert.strictEqual(defaultMetadata.latestVersionCode, 1);
  assert.strictEqual(defaultMetadata.minimumSupportedVersionCode, 1);
  passed += 1;

  // 2. Draft and withdrawn states NEVER advertise an APK download even if clientVersionCode is older
  const draftBehind = evaluateAppVersion({
    metadata: {
      ...defaultMetadata,
      releaseState: 'draft',
      latestVersion: '1.1.0',
      latestVersionCode: 2,
      updateType: 'optional',
    },
    clientVersionCode: 1,
  });
  assert.strictEqual(draftBehind.isPublished, false);
  assert.strictEqual(draftBehind.updateAvailable, false);
  assert.strictEqual(draftBehind.updateType, 'none');
  assert.strictEqual(draftBehind.downloadUrl, null);
  assert.strictEqual(draftBehind.sha256, null);

  const withdrawnBehind = evaluateAppVersion({
    metadata: {
      ...defaultMetadata,
      releaseState: 'withdrawn',
      latestVersion: '1.1.0',
      latestVersionCode: 2,
      updateType: 'required',
    },
    clientVersionCode: 1,
  });
  assert.strictEqual(withdrawnBehind.isPublished, false);
  assert.strictEqual(withdrawnBehind.updateAvailable, false);
  assert.strictEqual(withdrawnBehind.updateType, 'none');
  assert.strictEqual(withdrawnBehind.downloadUrl, null);
  passed += 1;

  // 3. Published release requires valid SHA-256 and matching version tag
  const publishedMissingSha = validateReleaseMetadata({
    ...defaultMetadata,
    releaseState: 'published',
    sha256: null,
  });
  assert.strictEqual(publishedMissingSha.valid, false);

  const publishedTagMismatch = validateReleaseMetadata({
    ...defaultMetadata,
    releaseState: 'published',
    latestVersion: '1.2.0',
    latestVersionCode: 3,
    sha256: SAMPLE_SHA256,
    downloadUrl:
      'https://github.com/MATHANK-074/CROP-CARE-CREW/releases/download/v1.0.0/KrishiGuard-v1.0.0.apk',
  });
  assert.strictEqual(publishedTagMismatch.valid, false);
  assert.strictEqual(
    doesReleaseUrlMatchVersion(
      'https://github.com/MATHANK-074/CROP-CARE-CREW/releases/download/v1.2.0/KrishiGuard-v1.2.0.apk',
      '1.2.0'
    ),
    true
  );
  passed += 1;

  // 4. Published optional & required APK updates
  const optionalPublished = {
    ...defaultMetadata,
    releaseState: 'published',
    latestVersion: '1.1.0',
    latestVersionCode: 2,
    minimumSupportedVersionCode: 1,
    updateType: 'optional',
    sha256: SAMPLE_SHA256,
    downloadUrl:
      'https://github.com/MATHANK-074/CROP-CARE-CREW/releases/download/v1.1.0/KrishiGuard-v1.1.0.apk',
  };
  const optionalResult = evaluateAppVersion({
    metadata: optionalPublished,
    clientVersionCode: 1,
  });
  assert.strictEqual(optionalResult.isPublished, true);
  assert.strictEqual(optionalResult.updateAvailable, true);
  assert.strictEqual(optionalResult.isSupported, true);
  assert.strictEqual(optionalResult.updateType, 'optional');
  assert.strictEqual(optionalResult.sha256, SAMPLE_SHA256);
  assert.strictEqual(
    optionalResult.checksumVerification,
    'external_browser_manual_github_sha256'
  );

  const requiredPublished = {
    ...optionalPublished,
    latestVersion: '2.0.0',
    latestVersionCode: 3,
    minimumSupportedVersionCode: 2,
    downloadUrl:
      'https://github.com/MATHANK-074/CROP-CARE-CREW/releases/download/v2.0.0/KrishiGuard-v2.0.0.apk',
  };
  const requiredResult = evaluateAppVersion({
    metadata: requiredPublished,
    clientVersionCode: 1,
  });
  assert.strictEqual(requiredResult.updateAvailable, true);
  assert.strictEqual(requiredResult.isSupported, false);
  assert.strictEqual(requiredResult.updateType, 'required');
  passed += 1;

  // 5. Strict HTTPS GitHub-release URL validation
  assert.strictEqual(
    isTrustedGitHubReleaseUrl(
      'https://github.com/MATHANK-074/CROP-CARE-CREW/releases/download/v1.0.0/KrishiGuard-v1.0.0.apk'
    ),
    true
  );
  assert.strictEqual(
    isTrustedGitHubReleaseUrl(
      'http://github.com/MATHANK-074/CROP-CARE-CREW/releases/download/v1.0.0/KrishiGuard-v1.0.0.apk'
    ),
    false
  );
  assert.strictEqual(
    isTrustedGitHubReleaseUrl('https://evil.example.com/KrishiGuard.apk'),
    false
  );
  assert.strictEqual(
    isTrustedGitHubReleaseUrl(
      'https://github.com/other-org/other-repo/releases/download/v1.0.0/app.apk'
    ),
    false
  );
  assert.strictEqual(isTrustedGitHubReleaseUrl('javascript:alert(1)'), false);
  passed += 1;

  // 6. Corrupted metadata rejection
  const corrupted = {
    ...defaultMetadata,
    releaseState: 'invalid_state',
    latestVersionCode: 1,
    minimumSupportedVersionCode: 3,
    downloadUrl: 'http://insecure.example.com/app.apk',
    releaseNotes: { en: 'Only English' },
  };
  const validation = validateReleaseMetadata(corrupted);
  assert.strictEqual(validation.valid, false);
  assert.ok(validation.errors.length >= 4);
  assert.throws(() => evaluateAppVersion({ metadata: corrupted, clientVersionCode: 1 }));
  passed += 1;

  // 7. HTTP route GET /api/app/version (read-only) and corrupted file handling
  const app = express();
  app.use('/api/app', appVersionRouter);
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  try {
    const port = server.address().port;
    const getRes = await new Promise((resolve, reject) => {
      http
        .get(`http://127.0.0.1:${port}/api/app/version?platform=android&versionCode=1`, (res) => {
          let body = '';
          res.on('data', (c) => (body += c));
          res.on('end', () => resolve({ status: res.statusCode, body: JSON.parse(body) }));
        })
        .on('error', reject);
    });
    assert.strictEqual(getRes.status, 200);
    assert.strictEqual(getRes.body.success, true);
    assert.strictEqual(getRes.body.releaseState, 'draft');
    assert.strictEqual(getRes.body.isPublished, false);
    assert.strictEqual(getRes.body.downloadUrl, null);
    assert.strictEqual(getRes.body.updateType, 'none');

    // Unsupported platform
    const badPlatformRes = await new Promise((resolve, reject) => {
      http
        .get(`http://127.0.0.1:${port}/api/app/version?platform=ios`, (res) => {
          let body = '';
          res.on('data', (c) => (body += c));
          res.on('end', () => resolve({ status: res.statusCode, body: JSON.parse(body) }));
        })
        .on('error', reject);
    });
    assert.strictEqual(badPlatformRes.status, 400);

    // Corrupted metadata file returns 503 safely
    const tmpPath = path.join(os.tmpdir(), `kg-corrupt-version-${Date.now()}.json`);
    fs.writeFileSync(tmpPath, '{not-valid-json', 'utf8');
    const prevEnv = process.env.APP_VERSION_METADATA_PATH;
    process.env.APP_VERSION_METADATA_PATH = tmpPath;
    try {
      const corruptRes = await new Promise((resolve, reject) => {
        http
          .get(`http://127.0.0.1:${port}/api/app/version?platform=android`, (res) => {
            let body = '';
            res.on('data', (c) => (body += c));
            res.on('end', () => resolve({ status: res.statusCode, body: JSON.parse(body) }));
          })
          .on('error', reject);
      });
      assert.strictEqual(corruptRes.status, 503);
      assert.strictEqual(corruptRes.body.success, false);
    } finally {
      if (prevEnv === undefined) {
        delete process.env.APP_VERSION_METADATA_PATH;
      } else {
        process.env.APP_VERSION_METADATA_PATH = prevEnv;
      }
      if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
    }

    // Write endpoints do not exist
    const postRes = await new Promise((resolve, reject) => {
      const req = http.request(
        {
          hostname: '127.0.0.1',
          port,
          path: '/api/app/version',
          method: 'POST',
        },
        (res) => {
          resolve({ status: res.statusCode });
        }
      );
      req.on('error', reject);
      req.end();
    });
    assert.strictEqual(postRes.status, 404);
    passed += 1;
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }

  console.log(`appVersion.test.js: ${passed}/7 checks passed`);
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
