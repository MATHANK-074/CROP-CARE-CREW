const crypto = require('crypto');
const CropPrice = require('../models/CropPrice');
const fetch = (...args) => import('node-fetch').then(({ default: fetch }) => fetch(...args));

const AGMARKNET_RESOURCE_ID = '9ef84268-d588-465a-a308-a864a43d0070';
const AGMARKNET_BASE_URL = `https://api.data.gov.in/resource/${AGMARKNET_RESOURCE_ID}`;

const EXPECTED_FIELDS = [
  'state',
  'district',
  'market',
  'commodity',
  'variety',
  'grade',
  'arrival_date',
  'min_price',
  'max_price',
  'modal_price',
];

const SOURCE_TYPES = Object.freeze({
  AGMARKNET: 'data.gov.in',
  NECC_EGG: 'necc_egg',
  BROILER_LIVE: 'broiler_live',
  MILK_PROCUREMENT: 'milk_procurement',
  LIVESTOCK_MARKET: 'livestock_market',
});

function redactUrl(rawUrl) {
  return String(rawUrl || '').replace(/([?&]api-key=)[^&]+/gi, '$1[REDACTED]');
}

function defaultSleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseArrivalDate(rawDate) {
  if (!rawDate || typeof rawDate !== 'string') return null;
  const trimmed = rawDate.trim();
  // Support DD/MM/YYYY or DD-MM-YYYY (common AGMARKNET format)
  const dmy = trimmed.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmy) {
    const day = Number(dmy[1]);
    const month = Number(dmy[2]);
    const year = Number(dmy[3]);
    const dt = new Date(Date.UTC(year, month - 1, day));
    if (!Number.isNaN(dt.getTime())) return dt;
  }
  // Support YYYY-MM-DD / ISO
  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function parseRetryAfterMs(headerVal, fallbackMs) {
  if (!headerVal) return fallbackMs;
  const secs = Number(headerVal);
  if (Number.isFinite(secs) && secs >= 0) {
    return Math.min(secs * 1000, 60000);
  }
  const dateMs = Date.parse(headerVal);
  if (Number.isFinite(dateMs)) {
    return Math.min(Math.max(0, dateMs - Date.now()), 60000);
  }
  return fallbackMs;
}

function preserveSourceRecord(rec, fetchedAt) {
  const preserved = {};
  for (const field of EXPECTED_FIELDS) {
    preserved[field] = rec && rec[field] !== undefined ? rec[field] : null;
  }
  return {
    ...preserved,
    source: SOURCE_TYPES.AGMARKNET,
    resourceId: AGMARKNET_RESOURCE_ID,
    marketType: 'wholesale_mandi',
    priceUnit: 'unverified',
    unitVerified: false,
    arrivalDateRaw: preserved.arrival_date,
    arrivalDateParsed: parseArrivalDate(preserved.arrival_date),
    fetchedAt,
  };
}

function computePageSignature(records) {
  return crypto
    .createHash('sha256')
    .update(JSON.stringify(records))
    .digest('hex');
}

class GovAPIService {
  constructor() {
    this.resourceId = AGMARKNET_RESOURCE_ID;
    this.baseURL = AGMARKNET_BASE_URL;
  }

  getApiKey() {
    const key = process.env.GOV_API_KEY;
    return typeof key === 'string' && key.trim().length > 0 ? key.trim() : null;
  }

  buildAgmarknetUrl({ apiKey, state, district, commodity, limit, offset }) {
    const params = new URLSearchParams();
    params.set('api-key', apiKey);
    params.set('format', 'json');
    params.set('limit', String(limit));
    params.set('offset', String(offset));
    if (state) params.set('filters[state]', state);
    if (district) params.set('filters[district]', district);
    if (commodity) params.set('filters[commodity]', commodity);
    return `${this.baseURL}?${params.toString()}`;
  }

  async fetchSinglePageWithRetry(url, {
    timeoutMs = 8000,
    maxRetries = 3,
    baseBackoffMs = 500,
    fetchImpl = fetch,
    sleepImpl = defaultSleep,
  } = {}) {
    let lastError = null;

    for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);

      try {
        const response = await fetchImpl(url, { signal: controller.signal });
        clearTimeout(timer);

        if (response.status === 429) {
          const retryAfterHeader = response.headers && typeof response.headers.get === 'function'
            ? response.headers.get('retry-after')
            : null;
          const waitMs = parseRetryAfterMs(
            retryAfterHeader,
            Math.min(baseBackoffMs * Math.pow(2, attempt), 15000)
          );
          lastError = Object.assign(new Error('HTTP 429 Too Many Requests'), {
            code: 'RATE_LIMITED',
            status: 429,
          });
          if (attempt < maxRetries) {
            await sleepImpl(waitMs);
            continue;
          }
          throw lastError;
        }

        if (!response.ok) {
          const err = Object.assign(
            new Error(`Government API HTTP ${response.status}`),
            { code: 'HTTP_ERROR', status: response.status }
          );
          if (response.status >= 500 && attempt < maxRetries) {
            lastError = err;
            await sleepImpl(Math.min(baseBackoffMs * Math.pow(2, attempt), 15000));
            continue;
          }
          throw err;
        }

        let data;
        try {
          data = await response.json();
        } catch {
          throw Object.assign(new Error('Malformed JSON response from government API'), {
            code: 'MALFORMED_RESPONSE',
          });
        }

        if (!data || typeof data !== 'object' || !Array.isArray(data.records)) {
          throw Object.assign(new Error('Malformed response structure: missing records array'), {
            code: 'MALFORMED_RESPONSE',
          });
        }

        return data;
      } catch (error) {
        clearTimeout(timer);
        if (error && error.name === 'AbortError') {
          lastError = Object.assign(new Error(`Government API request timed out after ${timeoutMs}ms`), {
            code: 'TIMEOUT',
          });
        } else if (error && (error.code === 'MALFORMED_RESPONSE' || (error.code === 'HTTP_ERROR' && error.status < 500))) {
          throw error;
        } else {
          lastError = error;
        }

        if (attempt < maxRetries) {
          await sleepImpl(Math.min(baseBackoffMs * Math.pow(2, attempt), 15000));
          continue;
        }
        throw lastError;
      }
    }

    throw lastError || new Error('Government API request failed');
  }

  /**
   * Secure, paginated AGMARKNET collector.
   * Never fabricates data and explicitly reports incomplete downloads.
   */
  async fetchAgmarknetRecords(options = {}) {
    const apiKey = this.getApiKey();
    if (!apiKey) {
      return {
        success: false,
        code: 'GOV_API_KEY_MISSING',
        message: 'GOV_API_KEY is not configured on the server.',
        records: [],
        isComplete: false,
        incompleteReason: 'missing_api_key',
        pagesFetched: 0,
        requestCount: 0,
        totalReported: null,
        fetchedAt: new Date().toISOString(),
      };
    }

    const {
      state = 'Tamil Nadu',
      district = '',
      commodity = '',
      limit = 100,
      maxPages = 10,
      maxRequests = 15,
      timeoutMs = 8000,
      maxRetries = 3,
      baseBackoffMs = 500,
      fetchImpl = fetch,
      sleepImpl = defaultSleep,
    } = options;

    const safeLimit = Math.max(1, Math.min(Number(limit) || 100, 1000));
    const safeMaxPages = Math.max(1, Number(maxPages) || 10);
    const safeMaxRequests = Math.max(1, Number(maxRequests) || 15);
    const fetchedAt = new Date().toISOString();

    const collected = [];
    const seenSignatures = new Set();
    let offset = 0;
    let pagesFetched = 0;
    let requestCount = 0;
    let totalReported = null;
    let isComplete = true;
    let incompleteReason = null;

    try {
      while (pagesFetched < safeMaxPages && requestCount < safeMaxRequests) {
        const url = this.buildAgmarknetUrl({
          apiKey,
          state,
          district: district ? String(district).trim() : '',
          commodity: commodity ? String(commodity).trim() : '',
          limit: safeLimit,
          offset,
        });

        requestCount += 1;
        const pageData = await this.fetchSinglePageWithRetry(url, {
          timeoutMs,
          maxRetries,
          baseBackoffMs,
          fetchImpl,
          sleepImpl,
        });

        if (typeof pageData.total === 'number' || typeof pageData.total === 'string') {
          const parsedTotal = Number(pageData.total);
          if (Number.isFinite(parsedTotal)) totalReported = parsedTotal;
        }

        const pageRecords = pageData.records;
        pagesFetched += 1;

        if (pageRecords.length === 0) {
          if (totalReported !== null && collected.length < totalReported) {
            isComplete = false;
            incompleteReason = 'empty_page_before_total';
          }
          break;
        }

        const sig = computePageSignature(pageRecords);
        if (seenSignatures.has(sig)) {
          isComplete = false;
          incompleteReason = 'repeated_page';
          break;
        }
        seenSignatures.add(sig);

        for (const rec of pageRecords) {
          collected.push(preserveSourceRecord(rec, fetchedAt));
        }

        if (pageRecords.length < safeLimit) {
          break;
        }

        if (totalReported !== null && offset + pageRecords.length >= totalReported) {
          break;
        }

        offset += pageRecords.length;

        if (pagesFetched >= safeMaxPages || requestCount >= safeMaxRequests) {
          isComplete = false;
          incompleteReason = pagesFetched >= safeMaxPages ? 'max_pages_reached' : 'max_requests_reached';
          break;
        }
      }

      return {
        success: true,
        code: isComplete ? 'OK' : 'INCOMPLETE_COLLECTION',
        source: SOURCE_TYPES.AGMARKNET,
        resourceId: this.resourceId,
        filters: { state, district: district || null, commodity: commodity || null },
        records: collected,
        count: collected.length,
        totalReported,
        pagesFetched,
        requestCount,
        isComplete,
        incompleteReason,
        fetchedAt,
      };
    } catch (error) {
      return {
        success: false,
        code: error.code || 'API_ERROR',
        message: error.message || 'Failed to fetch from government API',
        source: SOURCE_TYPES.AGMARKNET,
        resourceId: this.resourceId,
        filters: { state, district: district || null, commodity: commodity || null },
        records: collected,
        count: collected.length,
        totalReported,
        pagesFetched,
        requestCount,
        isComplete: false,
        incompleteReason: error.code || 'api_error',
        fetchedAt,
      };
    }
  }

  /**
   * Extensible collector entrypoint for Phase 9+ multi-source compatibility.
   */
  async collectMarketRecords({ source = SOURCE_TYPES.AGMARKNET, ...options } = {}) {
    if (source !== SOURCE_TYPES.AGMARKNET) {
      return {
        success: false,
        code: 'UNSUPPORTED_SOURCE',
        message: `Market source '${source}' is not enabled in Phase 9.2.`,
        records: [],
        isComplete: false,
      };
    }
    return this.fetchAgmarknetRecords(options);
  }

  async fetchCropPrices(crops = [], options = {}) {
    const cropList = Array.isArray(crops) && crops.length > 0 ? crops : [''];
    const allRecords = [];
    let allComplete = true;

    for (const crop of cropList) {
      const res = await this.fetchAgmarknetRecords({
        ...options,
        commodity: crop || undefined,
      });
      if (!res.success) {
        const err = new Error(res.message || 'Government API fetch failed');
        err.code = res.code;
        throw err;
      }
      if (!res.isComplete) allComplete = false;
      allRecords.push(...res.records);
    }

    return Object.assign(allRecords, { isComplete: allComplete });
  }

  async storePriceData(apiData) {
    const savedPrices = [];
    const skippedPrices = [];

    for (const record of apiData) {
      try {
        const recordDate = parseArrivalDate(record.arrival_date || record.date) || new Date();
        const priceData = {
          crop_name: (record.commodity || 'unknown').toLowerCase(),
          city: record.district || record.market || 'unknown',
          state: record.state || 'unknown',
          price: parseFloat(record.modal_price || record.price || 0),
          market: record.market || 'unknown',
          date: recordDate,
        };

        const startOfDay = new Date(recordDate.getFullYear(), recordDate.getMonth(), recordDate.getDate());
        const endOfDay = new Date(recordDate.getFullYear(), recordDate.getMonth(), recordDate.getDate(), 23, 59, 59);

        const existingPrice = await CropPrice.findOne({
          crop_name: priceData.crop_name,
          city: priceData.city,
          date: { $gte: startOfDay, $lte: endOfDay },
        });

        if (existingPrice) {
          skippedPrices.push({
            crop: priceData.crop_name,
            city: priceData.city,
            reason: 'already exists',
          });
          continue;
        }

        const newPrice = new CropPrice(priceData);
        const savedPrice = await newPrice.save();
        savedPrices.push(savedPrice);
      } catch (error) {
        skippedPrices.push({
          crop: record.commodity,
          city: record.district,
          reason: error.message,
        });
      }
    }

    return {
      success: true,
      saved: savedPrices.length,
      skipped: skippedPrices.length,
      details: {
        savedPrices: savedPrices.map((p) => ({
          crop: p.crop_name,
          city: p.city,
          price: p.price,
          date: p.date,
        })),
        skippedPrices,
      },
    };
  }

  async fetchAndStorePrices(crops, options = {}) {
    try {
      const apiData = await this.fetchCropPrices(crops, options);
      if (!apiData || apiData.length === 0) {
        return {
          success: true,
          message: 'No matching records returned by government API',
          saved: 0,
          skipped: 0,
          isComplete: Boolean(apiData?.isComplete),
        };
      }

      const result = await this.storePriceData(apiData);
      return {
        ...result,
        isComplete: Boolean(apiData.isComplete),
      };
    } catch (error) {
      return {
        success: false,
        code: error.code || 'API_ERROR',
        message: error.message,
        saved: 0,
        skipped: 0,
        isComplete: false,
      };
    }
  }
}

const instance = new GovAPIService();
instance.GovAPIService = GovAPIService;
instance.AGMARKNET_RESOURCE_ID = AGMARKNET_RESOURCE_ID;
instance.AGMARKNET_BASE_URL = AGMARKNET_BASE_URL;
instance.EXPECTED_FIELDS = EXPECTED_FIELDS;
instance.SOURCE_TYPES = SOURCE_TYPES;
instance.parseArrivalDate = parseArrivalDate;
instance.redactUrl = redactUrl;

module.exports = instance;
