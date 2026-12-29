const test = require('node:test');
const assert = require('node:assert/strict');
const { GovAPIService, EXPECTED_FIELDS } = require('../services/govPriceService');

function makeJsonResponse(body, status = 200, headers = {}) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: {
      get: (k) => headers[String(k).toLowerCase()] || null,
    },
    json: async () => body,
  };
}

function makeSampleRecord(overrides = {}) {
  return {
    state: 'Tamil Nadu',
    district: 'Erode',
    market: 'Erode',
    commodity: 'Turmeric',
    variety: 'Finger',
    grade: 'FAQ',
    arrival_date: '23/12/2026',
    min_price: '11500',
    max_price: '13200',
    modal_price: '12400',
    ...overrides,
  };
}

const noopSleep = async () => {};

test('1. Missing API key returns explicit GOV_API_KEY_MISSING without fabricated data', async () => {
  const prevKey = process.env.GOV_API_KEY;
  delete process.env.GOV_API_KEY;
  try {
    const svc = new GovAPIService();
    const res = await svc.fetchAgmarknetRecords({ state: 'Tamil Nadu' });
    assert.equal(res.success, false);
    assert.equal(res.code, 'GOV_API_KEY_MISSING');
    assert.equal(res.records.length, 0);
    assert.equal(res.isComplete, false);
  } finally {
    if (prevKey !== undefined) process.env.GOV_API_KEY = prevKey;
  }
});

test('2 & 3. Successful response with Tamil Nadu filter', async () => {
  process.env.GOV_API_KEY = 'test-key-only';
  const requestedUrls = [];
  const svc = new GovAPIService();

  const res = await svc.fetchAgmarknetRecords({
    state: 'Tamil Nadu',
    district: 'Erode',
    commodity: 'Turmeric',
    limit: 10,
    fetchImpl: async (url) => {
      requestedUrls.push(url);
      return makeJsonResponse({ total: 1, records: [makeSampleRecord()] });
    },
  });

  assert.equal(res.success, true);
  assert.equal(res.isComplete, true);
  assert.equal(res.records.length, 1);
  assert.match(requestedUrls[0], /filters%5Bstate%5D=Tamil\+Nadu/);
  assert.match(requestedUrls[0], /filters%5Bdistrict%5D=Erode/);
  assert.match(requestedUrls[0], /filters%5Bcommodity%5D=Turmeric/);
});

test('4. Pagination across multiple pages completes cleanly', async () => {
  process.env.GOV_API_KEY = 'test-key-only';
  const svc = new GovAPIService();
  let call = 0;

  const res = await svc.fetchAgmarknetRecords({
    state: 'Tamil Nadu',
    limit: 2,
    maxPages: 5,
    maxRequests: 5,
    fetchImpl: async () => {
      call += 1;
      if (call === 1) {
        return makeJsonResponse({
          total: 3,
          records: [makeSampleRecord({ market: 'M1' }), makeSampleRecord({ market: 'M2' })],
        });
      }
      return makeJsonResponse({
        total: 3,
        records: [makeSampleRecord({ market: 'M3' })],
      });
    },
  });

  assert.equal(res.success, true);
  assert.equal(res.pagesFetched, 2);
  assert.equal(res.records.length, 3);
  assert.equal(res.isComplete, true);
});

test('5. Repeated page detection stops pagination and flags incomplete', async () => {
  process.env.GOV_API_KEY = 'test-key-only';
  const svc = new GovAPIService();
  const duplicatePage = [makeSampleRecord({ market: 'M1' }), makeSampleRecord({ market: 'M2' })];

  const res = await svc.fetchAgmarknetRecords({
    state: 'Tamil Nadu',
    limit: 2,
    maxPages: 5,
    maxRequests: 5,
    fetchImpl: async () => makeJsonResponse({ total: 10, records: duplicatePage }),
  });

  assert.equal(res.success, true);
  assert.equal(res.pagesFetched, 2);
  assert.equal(res.records.length, 2);
  assert.equal(res.isComplete, false);
  assert.equal(res.incompleteReason, 'repeated_page');
});

test('6. Empty response handled cleanly', async () => {
  process.env.GOV_API_KEY = 'test-key-only';
  const svc = new GovAPIService();

  const res = await svc.fetchAgmarknetRecords({
    state: 'Tamil Nadu',
    fetchImpl: async () => makeJsonResponse({ total: 0, records: [] }),
  });

  assert.equal(res.success, true);
  assert.equal(res.records.length, 0);
  assert.equal(res.isComplete, true);
});

test('7. Malformed response returns MALFORMED_RESPONSE error', async () => {
  process.env.GOV_API_KEY = 'test-key-only';
  const svc = new GovAPIService();

  const res = await svc.fetchAgmarknetRecords({
    state: 'Tamil Nadu',
    maxRetries: 0,
    fetchImpl: async () => makeJsonResponse({ unexpected: true }),
  });

  assert.equal(res.success, false);
  assert.equal(res.code, 'MALFORMED_RESPONSE');
  assert.equal(res.isComplete, false);
});

test('8. HTTP 429 honors Retry-After and recovers on retry', async () => {
  process.env.GOV_API_KEY = 'test-key-only';
  const svc = new GovAPIService();
  const slept = [];
  let attempt = 0;

  const res = await svc.fetchAgmarknetRecords({
    state: 'Tamil Nadu',
    maxRetries: 2,
    sleepImpl: async (ms) => slept.push(ms),
    fetchImpl: async () => {
      attempt += 1;
      if (attempt === 1) {
        return makeJsonResponse({ error: 'rate limit' }, 429, { 'retry-after': '2' });
      }
      return makeJsonResponse({ total: 1, records: [makeSampleRecord()] });
    },
  });

  assert.equal(res.success, true);
  assert.equal(attempt, 2);
  assert.equal(slept[0], 2000);
});

test('9. Network timeout triggers TIMEOUT error after retries', async () => {
  process.env.GOV_API_KEY = 'test-key-only';
  const svc = new GovAPIService();

  const res = await svc.fetchAgmarknetRecords({
    state: 'Tamil Nadu',
    timeoutMs: 20,
    maxRetries: 1,
    sleepImpl: noopSleep,
    fetchImpl: async (_url, init) =>
      new Promise((_resolve, reject) => {
        init.signal.addEventListener('abort', () => {
          const err = new Error('Aborted');
          err.name = 'AbortError';
          reject(err);
        });
      }),
  });

  assert.equal(res.success, false);
  assert.equal(res.code, 'TIMEOUT');
  assert.equal(res.isComplete, false);
});

test('10, 11 & 12. Preserves 10 source fields, arrival_date, and raw prices without /100 conversion', async () => {
  process.env.GOV_API_KEY = 'test-key-only';
  const svc = new GovAPIService();
  const raw = makeSampleRecord({ modal_price: '12400', arrival_date: '23/12/2026' });

  const res = await svc.fetchAgmarknetRecords({
    state: 'Tamil Nadu',
    fetchImpl: async () => makeJsonResponse({ total: 1, records: [raw] }),
  });

  assert.equal(res.records.length, 1);
  const rec = res.records[0];
  for (const field of EXPECTED_FIELDS) {
    assert.equal(rec[field], raw[field]);
  }
  assert.equal(rec.modal_price, '12400');
  assert.equal(rec.priceUnit, 'unverified');
  assert.equal(rec.unitVerified, false);
  assert.equal(rec.arrivalDateRaw, '23/12/2026');
  assert.equal(rec.arrivalDateParsed.toISOString(), '2026-12-23T00:00:00.000Z');
  assert.ok(rec.fetchedAt);
});

test('13 & 14. No fabricated fallback on failure and incomplete collection flagged at maxPages', async () => {
  process.env.GOV_API_KEY = 'test-key-only';
  const svc = new GovAPIService();
  let page = 0;

  const incompleteRes = await svc.fetchAgmarknetRecords({
    state: 'Tamil Nadu',
    limit: 1,
    maxPages: 1,
    maxRequests: 5,
    fetchImpl: async () => {
      page += 1;
      return makeJsonResponse({
        total: 5,
        records: [makeSampleRecord({ market: `M${page}` })],
      });
    },
  });

  assert.equal(incompleteRes.success, true);
  assert.equal(incompleteRes.isComplete, false);
  assert.equal(incompleteRes.incompleteReason, 'max_pages_reached');

  const failRes = await svc.fetchAndStorePrices(['Turmeric'], {
    maxRetries: 0,
    fetchImpl: async () => makeJsonResponse({ message: 'Server error' }, 500),
  });
  assert.equal(failRes.success, false);
  assert.equal(failRes.saved, 0);
});
