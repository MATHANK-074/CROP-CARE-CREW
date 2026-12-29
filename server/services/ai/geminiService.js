const crypto = require('crypto');
const sharp = require('sharp');
const mongoose = require('mongoose');
const AIAnalysisCache = require('../../models/AIAnalysisCache');
const AIUsageTracker = require('../../models/AIUsageTracker');

const MAX_CONCURRENT_REQUESTS = 2;
let activeRequests = 0;
let lastOutboundTimestampMs = 0;
const inFlightCacheAnalyses = new Map();
let testClientOverride = null;

function getConfig() {
  const maxImageMb = Math.max(1, Number(process.env.GEMINI_MAX_IMAGE_MB) || 10);
  return {
    enabled: String(process.env.GEMINI_ENABLED ?? 'true').toLowerCase() !== 'false',
    apiKey: String(process.env.GEMINI_API_KEY || '').trim(),
    model: String(process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite').trim(),
    timeoutMs: Math.max(5000, Number(process.env.GEMINI_TIMEOUT_MS) || 45000),
    maxOutputTokens: Math.max(256, Number(process.env.GEMINI_MAX_OUTPUT_TOKENS) || 1536),
    maxImageBytes: maxImageMb * 1024 * 1024,
    maxImageMb,
    cacheTtlHours: Math.max(1, Number(process.env.GEMINI_CACHE_TTL_HOURS) || 168),
    maxRetries: Math.min(2, Math.max(0, Number(process.env.GEMINI_MAX_RETRIES ?? 1))),
    dailyAppBudget: Math.max(1, Number(process.env.GEMINI_DAILY_REQUEST_BUDGET) || 20),
    dailyUserBudget: Math.max(1, Number(process.env.GEMINI_USER_DAILY_REQUEST_LIMIT) || 10),
    minIntervalMs: Math.max(0, Number(process.env.GEMINI_MIN_REQUEST_INTERVAL_MS) || 6000),
  };
}

function getDateKey(d = new Date()) {
  return d.toISOString().slice(0, 10);
}

function isDbConnected() {
  return mongoose.connection && mongoose.connection.readyState === 1;
}

function getProviderStatus() {
  const cfg = getConfig();
  return {
    provider: 'gemini',
    enabled: cfg.enabled,
    configured: Boolean(cfg.apiKey),
    model: cfg.model,
    dailyAppBudget: cfg.dailyAppBudget,
    dailyUserBudget: cfg.dailyUserBudget,
    minIntervalMs: cfg.minIntervalMs,
  };
}

function buildCacheKey({
  userId,
  farmId,
  analysisType,
  imageSha256,
  selectedCrop,
  growthStage,
  observations,
  provider = 'gemini',
  model,
  promptVersion,
  schemaVersion,
}) {
  const normalizedObs = String(observations || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
  const payload = JSON.stringify({
    u: String(userId),
    f: String(farmId),
    t: String(analysisType),
    img: String(imageSha256),
    c: String(selectedCrop || '').trim().toLowerCase(),
    g: String(growthStage || '').trim().toLowerCase(),
    o: normalizedObs,
    p: provider,
    m: model,
    pv: promptVersion,
    sv: schemaVersion,
  });
  return crypto.createHash('sha256').update(payload).digest('hex');
}

async function preprocessImageForAi(buffer, maxImageBytes = getConfig().maxImageBytes) {
  if (!buffer || !Buffer.isBuffer(buffer) || buffer.length === 0) {
    return {
      valid: false,
      status: 400,
      errorCode: 'INVALID_IMAGE',
      message: 'Uploaded image file is empty.',
    };
  }
  if (buffer.length > maxImageBytes) {
    return {
      valid: false,
      status: 413,
      errorCode: 'IMAGE_TOO_LARGE',
      message: 'Image exceeds maximum allowed size.',
    };
  }

  const imageSha256 = crypto.createHash('sha256').update(buffer).digest('hex');
  try {
    const base = sharp(buffer);
    const meta = await base.metadata();
    const allowedFormats = new Set(['jpeg', 'png', 'webp']);
    if (!meta.format || !allowedFormats.has(meta.format)) {
      return {
        valid: false,
        status: 400,
        errorCode: 'INVALID_IMAGE',
        message: 'Unsupported image format. Please upload JPEG, PNG, or WebP.',
      };
    }
    if (!meta.width || !meta.height || meta.width < 64 || meta.height < 64) {
      return {
        valid: false,
        status: 422,
        errorCode: 'INVALID_IMAGE',
        message: 'Image resolution is too small (minimum 64x64 pixels).',
      };
    }

    const processedBuffer = await sharp(buffer)
      .rotate() // Apply EXIF orientation and strip metadata
      .resize({
        width: 1280,
        height: 1280,
        fit: 'inside',
        withoutEnlargement: true,
      })
      .jpeg({ quality: 88, mozjpeg: true })
      .toBuffer();

    const stats = await sharp(processedBuffer).stats();
    const channels = stats.channels || [];
    const meanLuma =
      channels.length >= 3
        ? (channels[0].mean + channels[1].mean + channels[2].mean) / 3
        : channels[0]?.mean ?? 128;
    const meanStd =
      channels.length >= 3
        ? (channels[0].stdev + channels[1].stdev + channels[2].stdev) / 3
        : channels[0]?.stdev ?? 30;

    if (meanLuma < 12 || meanLuma > 248 || meanStd < 5) {
      return {
        valid: false,
        status: 422,
        errorCode: 'INVALID_IMAGE',
        message: 'Image appears blank, excessively dark, or overexposed.',
      };
    }

    return {
      valid: true,
      imageSha256,
      originalFormat: meta.format,
      originalWidth: meta.width,
      originalHeight: meta.height,
      processedBuffer,
      mimeType: 'image/jpeg',
    };
  } catch {
    return {
      valid: false,
      status: 400,
      errorCode: 'INVALID_IMAGE',
      message: 'Invalid or corrupted image file.',
    };
  }
}

async function getGeminiClient(apiKey) {
  if (testClientOverride) return testClientOverride;
  const { GoogleGenAI } = require('@google/genai');
  return new GoogleGenAI({ apiKey });
}

function _setTestClient(mockClient) {
  testClientOverride = mockClient;
}

function _resetRuntimeStateForTests() {
  activeRequests = 0;
  lastOutboundTimestampMs = 0;
  inFlightCacheAnalyses.clear();
  testClientOverride = null;
}

async function checkCooldownAndInterval(cfg) {
  const now = Date.now();
  if (cfg.minIntervalMs > 0 && lastOutboundTimestampMs > 0) {
    const elapsed = now - lastOutboundTimestampMs;
    if (elapsed < cfg.minIntervalMs) {
      return {
        allowed: false,
        errorCode: 'RATE_LIMIT_COOLDOWN',
        message: 'Please wait a few seconds before running another AI analysis.',
      };
    }
  }
  if (isDbConnected()) {
    const cd = await AIUsageTracker.findOne({ scopeKey: 'cooldown:gemini' }).lean();
    if (cd?.cooldownUntil && new Date(cd.cooldownUntil).getTime() > now) {
      return {
        allowed: false,
        errorCode: 'AI_QUOTA_EXHAUSTED',
        message: 'AI service is in temporary rate-limit cooldown. Please try again shortly.',
      };
    }
  }
  return { allowed: true };
}

async function reserveQuota(userId, cfg) {
  if (!isDbConnected()) {
    return { ok: true };
  }
  const dateKey = getDateKey();
  const appScope = `app:${dateKey}`;
  const userScope = `user:${userId}:${dateKey}`;

  // Ensure docs exist
  await AIUsageTracker.updateOne(
    { scopeKey: appScope },
    { $setOnInsert: { scopeKey: appScope, dateKey } },
    { upsert: true }
  );
  await AIUsageTracker.updateOne(
    { scopeKey: userScope },
    { $setOnInsert: { scopeKey: userScope, dateKey, userId } },
    { upsert: true }
  );

  // Atomic app daily budget reservation
  const appRes = await AIUsageTracker.findOneAndUpdate(
    { scopeKey: appScope, totalOutboundRequests: { $lt: cfg.dailyAppBudget } },
    { $inc: { totalOutboundRequests: 1 }, $set: { lastRequestAt: new Date() } },
    { new: true }
  );
  if (!appRes) {
    return {
      ok: false,
      errorCode: 'AI_QUOTA_EXHAUSTED',
      message: 'Daily AI analysis budget has been reached.',
    };
  }

  // Atomic user daily budget reservation
  const userRes = await AIUsageTracker.findOneAndUpdate(
    { scopeKey: userScope, totalOutboundRequests: { $lt: cfg.dailyUserBudget } },
    { $inc: { totalOutboundRequests: 1 }, $set: { lastRequestAt: new Date() } },
    { new: true }
  );
  if (!userRes) {
    // Roll back app reservation
    await AIUsageTracker.updateOne(
      { scopeKey: appScope },
      { $inc: { totalOutboundRequests: -1 } }
    );
    return {
      ok: false,
      errorCode: 'USER_QUOTA_EXHAUSTED',
      message: 'You have reached your daily AI analysis limit.',
    };
  }

  return { ok: true, appScope, userScope };
}

async function recordOutcome({ userId, analysisType, success, rateLimited, inputTokens = 0, outputTokens = 0, retryAfterSec = 0 }) {
  if (!isDbConnected()) return;
  const dateKey = getDateKey();
  const incFields = {
    successfulRequests: success ? 1 : 0,
    failedRequests: success ? 0 : 1,
    rateLimitResponses: rateLimited ? 1 : 0,
    inputTokens: Number(inputTokens) || 0,
    outputTokens: Number(outputTokens) || 0,
    [`byModule.${analysisType}`]: 1,
  };
  await Promise.all([
    AIUsageTracker.updateOne({ scopeKey: `app:${dateKey}` }, { $inc: incFields }),
    AIUsageTracker.updateOne({ scopeKey: `user:${userId}:${dateKey}` }, { $inc: incFields }),
  ]);

  if (rateLimited) {
    const cooldownMs = Math.max(30_000, (Number(retryAfterSec) || 60) * 1000);
    await AIUsageTracker.updateOne(
      { scopeKey: 'cooldown:gemini' },
      {
        $set: { cooldownUntil: new Date(Date.now() + cooldownMs) },
        $inc: { consecutiveFailures: 1, rateLimitResponses: 1 },
      },
      { upsert: true }
    );
  } else if (success) {
    await AIUsageTracker.updateOne(
      { scopeKey: 'cooldown:gemini' },
      { $set: { consecutiveFailures: 0, cooldownUntil: null } },
      { upsert: true }
    );
  }
}

async function recordCacheHit(userId, analysisType) {
  if (!isDbConnected()) return;
  const dateKey = getDateKey();
  await Promise.all([
    AIUsageTracker.updateOne(
      { scopeKey: `app:${dateKey}` },
      { $inc: { cacheHits: 1, [`byModule.${analysisType}`]: 1 } },
      { upsert: true }
    ),
    AIUsageTracker.updateOne(
      { scopeKey: `user:${userId}:${dateKey}` },
      { $inc: { cacheHits: 1, [`byModule.${analysisType}`]: 1 } },
      { upsert: true }
    ),
  ]);
}

function classifyGeminiError(err) {
  const status = err?.status || err?.code || err?.response?.status;
  const msg = String(err?.message || '').toLowerCase();
  if (err?.name === 'AbortError' || msg.includes('timeout') || msg.includes('aborted')) {
    return { errorCode: 'AI_SERVICE_TIMEOUT', retryable: true, rateLimited: false, status: 504 };
  }
  if (status === 429 || msg.includes('429') || msg.includes('resource_exhausted') || msg.includes('quota')) {
    return { errorCode: 'AI_RATE_LIMITED', retryable: false, rateLimited: true, status: 429 };
  }
  if (status === 401 || status === 403 || msg.includes('api key') || msg.includes('permission')) {
    return { errorCode: 'AI_AUTH_INVALID', retryable: false, rateLimited: false, status: 502 };
  }
  return { errorCode: 'AI_SERVICE_UNAVAILABLE', retryable: true, rateLimited: false, status: 503 };
}

async function analyzeImageWithGemini({
  userId,
  farmId,
  analysisType,
  imageSha256,
  processedBuffer,
  mimeType,
  selectedCrop,
  growthStage,
  observations,
  systemInstruction,
  userPrompt,
  promptVersion,
  schemaVersion,
  validateResponseFn,
}) {
  const cfg = getConfig();
  if (!cfg.enabled) {
    return {
      ok: false,
      errorCode: 'AI_SERVICE_UNAVAILABLE',
      message: 'Gemini AI service is disabled.',
    };
  }
  if (!cfg.apiKey && !testClientOverride) {
    return {
      ok: false,
      errorCode: 'AI_NOT_CONFIGURED',
      message: 'Gemini API key is not configured.',
    };
  }

  const cacheKey = buildCacheKey({
    userId,
    farmId,
    analysisType,
    imageSha256,
    selectedCrop,
    growthStage,
    observations,
    provider: 'gemini',
    model: cfg.model,
    promptVersion,
    schemaVersion,
  });

  if (isDbConnected()) {
    const cached = await AIAnalysisCache.findOne({
      cacheKey,
      userId,
      expiresAt: { $gt: new Date() },
    }).lean();
    if (cached?.responsePayload) {
      await recordCacheHit(userId, analysisType);
      return {
        ok: true,
        cached: true,
        provider: 'gemini',
        model: cached.model,
        promptVersion,
        schemaVersion,
        data: cached.responsePayload,
      };
    }
  }

  if (inFlightCacheAnalyses.has(cacheKey)) {
    return inFlightCacheAnalyses.get(cacheKey);
  }

  const runPromise = (async () => {
    const gate = await checkCooldownAndInterval(cfg);
    if (!gate.allowed) {
      return { ok: false, errorCode: gate.errorCode, message: gate.message };
    }
    if (activeRequests >= MAX_CONCURRENT_REQUESTS) {
      return {
        ok: false,
        errorCode: 'AI_BUSY',
        message: 'AI service is busy. Please try again in a moment.',
      };
    }

    const quota = await reserveQuota(userId, cfg);
    if (!quota.ok) {
      return { ok: false, errorCode: quota.errorCode, message: quota.message };
    }

    activeRequests += 1;
    lastOutboundTimestampMs = Date.now();
    try {
      const client = await getGeminiClient(cfg.apiKey);
      const base64Image = processedBuffer.toString('base64');

      let lastErr = null;
      const maxAttempts = 1 + cfg.maxRetries;
      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        if (attempt > 1) {
          const retryQuota = await reserveQuota(userId, cfg);
          if (!retryQuota.ok) {
            return { ok: false, errorCode: retryQuota.errorCode, message: retryQuota.message };
          }
        }

        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), cfg.timeoutMs);
        try {
          const resp = await Promise.race([
            client.models.generateContent({
              model: cfg.model,
              contents: [
                {
                  role: 'user',
                  parts: [
                    { text: userPrompt },
                    { inlineData: { mimeType, data: base64Image } },
                  ],
                },
              ],
              config: {
                systemInstruction,
                responseMimeType: 'application/json',
                temperature: 0.2,
                maxOutputTokens: cfg.maxOutputTokens,
              },
            }),
            new Promise((_, reject) => {
              controller.signal.addEventListener('abort', () => {
                const e = new Error('Gemini request timed out');
                e.name = 'AbortError';
                reject(e);
              });
            }),
          ]);
          clearTimeout(timer);

          const rawText = typeof resp?.text === 'string' ? resp.text : '';
          let parsedJson;
          try {
            parsedJson = JSON.parse(rawText);
          } catch {
            await recordOutcome({ userId, analysisType, success: false, rateLimited: false });
            return {
              ok: false,
              errorCode: 'AI_INVALID_RESPONSE',
              message: 'AI returned malformed JSON response.',
            };
          }

          const validated = validateResponseFn(parsedJson);
          if (!validated.valid) {
            await recordOutcome({ userId, analysisType, success: false, rateLimited: false });
            return {
              ok: false,
              errorCode: 'AI_INVALID_RESPONSE',
              message: validated.error || 'AI response failed schema validation.',
            };
          }

          const usage = resp?.usageMetadata || {};
          await recordOutcome({
            userId,
            analysisType,
            success: true,
            rateLimited: false,
            inputTokens: usage.promptTokenCount || 0,
            outputTokens: usage.candidatesTokenCount || 0,
          });

          if (isDbConnected()) {
            const expiresAt = new Date(Date.now() + cfg.cacheTtlHours * 3600 * 1000);
            await AIAnalysisCache.updateOne(
              { cacheKey },
              {
                $set: {
                  cacheKey,
                  userId,
                  farmId: String(farmId),
                  analysisType,
                  imageSha256,
                  provider: 'gemini',
                  model: cfg.model,
                  promptVersion,
                  schemaVersion,
                  responsePayload: validated.data,
                  expiresAt,
                },
              },
              { upsert: true }
            ).catch(() => {});
          }

          return {
            ok: true,
            cached: false,
            provider: 'gemini',
            model: cfg.model,
            promptVersion,
            schemaVersion,
            data: validated.data,
          };
        } catch (err) {
          clearTimeout(timer);
          lastErr = err;
          const classified = classifyGeminiError(err);
          await recordOutcome({
            userId,
            analysisType,
            success: false,
            rateLimited: classified.rateLimited,
          });
          if (!classified.retryable || attempt >= maxAttempts) {
            return {
              ok: false,
              errorCode: classified.errorCode,
              statusCode: classified.status,
              message:
                classified.rateLimited
                  ? 'Gemini API rate limit reached. Please try again later.'
                  : classified.errorCode === 'AI_SERVICE_TIMEOUT'
                    ? 'Gemini analysis timed out. Please try again.'
                    : 'Gemini AI service is currently unavailable.',
            };
          }
        }
      }

      const finalClass = classifyGeminiError(lastErr);
      return {
        ok: false,
        errorCode: finalClass.errorCode,
        statusCode: finalClass.status,
        message: 'Gemini AI service is currently unavailable.',
      };
    } finally {
      activeRequests = Math.max(0, activeRequests - 1);
      inFlightCacheAnalyses.delete(cacheKey);
    }
  })();

  inFlightCacheAnalyses.set(cacheKey, runPromise);
  return runPromise;
}

module.exports = {
  getConfig,
  getProviderStatus,
  buildCacheKey,
  preprocessImageForAi,
  analyzeImageWithGemini,
  _setTestClient,
  _resetRuntimeStateForTests,
};
