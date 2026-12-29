const assert = require('assert');
const http = require('http');
require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const {
  parseMarketSyncConfig,
  runMarketSyncOnce,
  getMarketSyncStatus,
} = require('../services/marketSchedulerService');
const { ingestNormalizedMarketData } = require('../services/marketIngestionService');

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
            resolve({ status: res.statusCode, body: JSON.parse(raw || '{}') });
          } catch {
            resolve({ status: res.statusCode, body: raw });
          }
        });
      }
    );
    req.on('error', reject);
    if (data) req.write(data);
    req.end();
  });
}

function createInMemoryModels(initialRuns = []) {
  const runs = [...initialRuns];
  const prices = [];
  const conflicts = [];
  const locks = [];
  return {
    runs,
    MarketCollectionRun: {
      findOne(q) {
        const list = runs.filter((r) =>
          Object.entries(q || {}).every(([k, v]) => r[k] === v)
        );
        return {
          sort(sortObj) {
            const [field, dir] = Object.entries(sortObj)[0];
            list.sort((a, b) => {
              const av = a[field] ? new Date(a[field]).getTime() : 0;
              const bv = b[field] ? new Date(b[field]).getTime() : 0;
              return dir < 0 ? bv - av : av - bv;
            });
            return { lean: async () => list[0] || null };
          },
          lean: async () => list[0] || null,
        };
      },
      find(q) {
        const list = runs.filter((r) =>
          Object.entries(q || {}).every(([k, v]) => r[k] === v)
        );
        return {
          sort: () => ({ limit: () => ({ lean: async () => list.slice(0, 10) }) }),
        };
      },
      async create(doc) {
        runs.push({ ...doc });
        return doc;
      },
      async updateOne(filter, update) {
        const target = runs.find((r) => r.runId === filter.runId);
        if (target && update.$set) Object.assign(target, update.$set);
      },
      async updateMany(filter, update) {
        let modifiedCount = 0;
        for (const r of runs) {
          const matchSource = !filter.sourceId || r.sourceId === filter.sourceId;
          const matchPub = filter.isPublishedSnapshot === undefined || r.isPublishedSnapshot === filter.isPublishedSnapshot;
          const matchNe = !filter.runId?.$ne || r.runId !== filter.runId.$ne;
          const matchStatus = !filter.status || r.status === filter.status;
          if (matchSource && matchPub && matchNe && matchStatus && update.$set) {
            Object.assign(r, update.$set);
            modifiedCount += 1;
          }
        }
        return { modifiedCount };
      },
    },
    MarketSyncLock: {
      findOneAndUpdate(filter, update, opts) {
        return {
          lean: async () => {
            const idx = locks.findIndex((l) => l.lockKey === filter.lockKey);
            if (idx >= 0 && locks[idx].expiresAt > new Date()) {
              const err = new Error('dup');
              err.code = 11000;
              throw err;
            }
            const doc = { ...update.$set, fencingToken: (locks[idx]?.fencingToken || 0) + 1 };
            if (idx >= 0) locks[idx] = doc;
            else locks.push(doc);
            return doc;
          },
        };
      },
      async findOne(q) {
        const found = locks.find((l) => l.lockKey === q.lockKey && l.ownerId === q.ownerId && l.fencingToken === q.fencingToken);
        return { lean: async () => found || null };
      },
      async deleteOne(q) {
        const idx = locks.findIndex((l) => l.lockKey === q.lockKey && l.ownerId === q.ownerId);
        if (idx >= 0) { locks.splice(idx, 1); return { deletedCount: 1 }; }
        return { deletedCount: 0 };
      },
    },
    MarketPrice: {
      find: () => ({ select: () => ({ lean: async () => prices }) }),
      async bulkWrite() { return {}; },
      async updateMany() { return {}; },
    },
    MarketPriceConflict: { async insertMany() { return []; } },
  };
}

async function run() {
  // 1. Scheduler config uses 6-hour interval
  const cfg = parseMarketSyncConfig(process.env);
  assert.strictEqual(cfg.enabled, true);
  assert.strictEqual(cfg.intervalHours, 6);

  // 2. Empty AGMARKNET response (0 records) does NOT overwrite prior valid published snapshot
  const models = createInMemoryModels([
    {
      runId: 'prev-valid-run',
      sourceId: 'data.gov.in',
      status: 'complete',
      isPublishedSnapshot: true,
      latestSourceArrivalDate: '2026-12-26',
      startedAt: new Date(Date.now() - 3600000),
      publishedAt: new Date(Date.now() - 3600000),
      insertedRecords: 5428,
      unchangedRecords: 0,
    },
  ]);

  const emptyIngest = await ingestNormalizedMarketData({
    rawRecords: [],
    sourceId: 'data.gov.in',
    isCompleteCollection: true,
    models,
  });
  assert.strictEqual(emptyIngest.isPublishedSnapshot, false);
  const stillValid = models.runs.find((r) => r.runId === 'prev-valid-run');
  assert.strictEqual(stillValid.isPublishedSnapshot, true);

  // Age the empty run past 60s manual rate limit so we test the live API failure branch
  models.runs.forEach((r) => { r.startedAt = new Date(Date.now() - 120000); });

  // 3. API failure preserves previous valid snapshot
  const failRes = await runMarketSyncOnce({
    trigger: 'manual_refresh',
    force: true,
    configOverride: cfg,
    collector: {
      fetchAgmarknetRecords: async () => ({
        success: false,
        code: 'UPSTREAM_503',
        message: 'data.gov.in unavailable',
        records: [],
      }),
    },
    models,
  });
  assert.strictEqual(failRes.success, false);
  assert.strictEqual(stillValid.isPublishedSnapshot, true);

  // 4. Live Express endpoints on localhost:5001
  const liveBase = process.env.TEST_BACKEND_URL || 'http://127.0.0.1:5001';
  const statusRes = await requestJson(`${liveBase}/api/market/status`);
  assert.strictEqual(statusRes.status, 200);
  const liveDate = statusRes.body.latestSourceMarketDate;
  assert.match(String(liveDate), /^\d{4}-\d{2}-\d{2}$/);
  assert.strictEqual(statusRes.body.intervalHours, 6);

  // Concurrent manual refresh calls on live Express
  const [r1, r2] = await Promise.all([
    requestJson(`${liveBase}/api/market/refresh`, 'POST', { force: true }),
    requestJson(`${liveBase}/api/market/refresh`, 'POST', { force: true }),
  ]);
  assert.strictEqual(r1.status, 200);
  assert.strictEqual(r2.status, 200);
  assert.strictEqual(r1.body.latestSourceMarketDate, liveDate);

  // Live sync endpoint returns matching latestSourceArrivalDate records
  const syncRes = await requestJson(`${liveBase}/api/market/sync?limit=5&state=Tamil%20Nadu`);
  assert.strictEqual(syncRes.status, 200);
  assert.strictEqual(syncRes.body.latestSourceArrivalDate, liveDate);
  assert(Array.isArray(syncRes.body.records));

  console.log('PASS: All Market Refresh, Scheduler, Empty-Snapshot Guard, and Live E2E tests passed.');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
