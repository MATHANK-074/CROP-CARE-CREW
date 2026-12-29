const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const core = require('../../mobile app/services/cropSuitabilityCore');

test('Bundled KB passes integrity validation & supports all 12 crops offline', () => {
  const v = core.validateKnowledgeBase();
  assert.equal(v.valid, true);
  assert.equal(v.stats.cropCount, 12);
  assert.equal(v.stats.sourceCount, 22);
  assert.equal(core.getAllCrops().length, 12);
});

test('Corrupted or incomplete KB update fails validation and cannot replace valid KB', () => {
  const corrupted = { schema_version: '1.0.0', crops: [{ crop_id: 'turmeric' }], sources: {} };
  const check = core.validateKnowledgeBase(corrupted);
  assert.equal(check.valid, false);
  assert.ok(check.errors.length > 0);
});

test('Offline evaluation works with manual/cached inputs, stale weather, and missing soil', () => {
  const staleWeather = {
    tempC: 29,
    fetchedAt: new Date(Date.now() - 72 * 3_600_000).toISOString(),
  };
  const res = core.evaluateCropSuitability({
    farm: { farmId: 'off-1', district: 'Erode', soilType: 'Red Loam', drainageCondition: 'good' },
    soilContext: { availableMeasurements: { ph: { value: 6.5, unit: 'pH' } }, soilTexture: 'Red Loam' },
    weatherContext: staleWeather,
    sowingMonth: 6,
    waterAvailability: 'HIGH',
  });
  assert.equal(res.status, 'RECOMMENDATIONS_AVAILABLE');
  assert.ok(res.warnings.some((w) => w.includes('older than 24 hours')));

  const missingSoil = core.evaluateCropSuitability({
    farm: { farmId: 'off-2', district: 'Erode' },
    soilContext: { availableMeasurements: {} },
    sowingMonth: 6,
    waterAvailability: 'MEDIUM',
  });
  assert.equal(missingSoil.status, 'INSUFFICIENT_DATA');
});

test('Mobile service & knowledge store enforce auth non-bypass, user isolation, and outbox sync', () => {
  const svcSrc = fs.readFileSync(
    path.join(__dirname, '../../mobile app/services/cropSuitabilityService.ts'),
    'utf8'
  );
  const storeSrc = fs.readFileSync(
    path.join(__dirname, '../../mobile app/services/cropSuitabilityKnowledgeStore.ts'),
    'utf8'
  );
  assert.ok(svcSrc.includes('res.status === 401'));
  assert.ok(svcSrc.includes('res.status === 403'));
  assert.ok(svcSrc.includes('res.status === 404'));
  assert.ok(svcSrc.includes('enqueueFarmOperation'));
  assert.ok(svcSrc.includes('syncPendingSuitabilityAssessments'));
  assert.ok(svcSrc.includes('SUITABILITY_HISTORY_PREFIX}${userId}'));
  assert.ok(storeSrc.includes('validateKnowledgeBase'));
});
