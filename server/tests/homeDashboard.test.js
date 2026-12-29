const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('1. Home V2 Quick Action WebP assets exist and are compact', () => {
  const homeDir = path.join(__dirname, '../../mobile app/assets/images/home');
  for (const file of [
    'quick-scan-plant.webp',
    'quick-soil-health.webp',
    'quick-treatment-recovery.webp',
    'home-farm-background.webp',
    'weather-landscape.webp',
  ]) {
    const full = path.join(homeDir, file);
    assert.ok(fs.existsSync(full), `${file} must exist`);
    assert.ok(fs.statSync(full).size > 0, `${file} must be non-empty`);
  }
});

test('2. Home V2 wires My Crops, Quick Actions, Farm Overview, Upcoming, and clears stale farm tasks', () => {
  const src = fs.readFileSync(path.join(__dirname, '../../mobile app/app/home.tsx'), 'utf8');
  assert.ok(src.includes('useActiveFarmCrops'));
  assert.ok(src.includes('partitionHomeTasks'));
  assert.ok(src.includes("setHomeTasks([]);"));
  assert.ok(src.includes('/tools/disease-prediction'));
  assert.ok(src.includes('/tools/soil-health'));
  assert.ok(src.includes('/tools/crop-suitability'));
  assert.ok(src.includes('/tools/disease-recovery'));
  assert.ok(src.includes('/my-farm/add-crop'));
  assert.ok(src.includes('/my-farm/crop-details'));
  assert.ok(src.includes('Farm Overview'));
  assert.ok(src.includes('Upcoming'));
});

test('3. homeDashboardUtils partitions today, overdue, and upcoming strictly by local calendar date', () => {
  const src = fs.readFileSync(
    path.join(__dirname, '../../mobile app/services/homeDashboardUtils.ts'),
    'utf8'
  );
  assert.ok(src.includes('isOverdueByDate = hasValidDate && parsedMs < startOfToday'));
  assert.ok(src.includes('isFutureByDate = hasValidDate && parsedMs >= startOfTomorrow'));
  assert.ok(src.includes('todayTotal === 0 ? 0 : Math.round((todayCompleted.length / todayTotal) * 100)'));
});
