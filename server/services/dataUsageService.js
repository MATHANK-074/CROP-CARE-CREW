const FarmSetting = require('../models/FarmSetting');

const IMAGE_UPLOAD_QUALITIES = Object.freeze(['low', 'standard', 'high']);

const DEFAULT_DATA_USAGE_PREFERENCES = Object.freeze({
  dataSaverMode: true,
  autoDownloadMedia: false,
  preloadContent: false,
  imageUploadQuality: 'standard',
});

const ALLOWED_UPDATE_FIELDS = new Set([
  'dataSaverMode',
  'autoDownloadMedia',
  'preloadContent',
  'imageUploadQuality',
  'version',
  'dataUsageVersion',
  'idempotencyKey',
]);

function makeError(statusCode, code, message, extra = {}) {
  const err = new Error(message);
  err.statusCode = statusCode;
  err.code = code;
  Object.assign(err, extra);
  return err;
}

function hasUnsafeKeys(obj) {
  if (!obj || typeof obj !== 'object') return false;
  return Object.keys(obj).some((k) => k.startsWith('$') || k.includes('.'));
}

async function ensureUserSetting(userId) {
  let setting = await FarmSetting.findOne({ user: userId });
  if (!setting) {
    setting = await FarmSetting.create({
      user: userId,
      ...DEFAULT_DATA_USAGE_PREFERENCES,
      dataUsageVersion: 1,
    });
  }
  return setting;
}

function serializeDataUsagePreferences(setting) {
  return {
    preferences: {
      dataSaverMode:
        typeof setting.dataSaverMode === 'boolean'
          ? setting.dataSaverMode
          : DEFAULT_DATA_USAGE_PREFERENCES.dataSaverMode,
      autoDownloadMedia:
        typeof setting.autoDownloadMedia === 'boolean'
          ? setting.autoDownloadMedia
          : DEFAULT_DATA_USAGE_PREFERENCES.autoDownloadMedia,
      preloadContent:
        typeof setting.preloadContent === 'boolean'
          ? setting.preloadContent
          : DEFAULT_DATA_USAGE_PREFERENCES.preloadContent,
      imageUploadQuality: IMAGE_UPLOAD_QUALITIES.includes(setting.imageUploadQuality)
        ? setting.imageUploadQuality
        : DEFAULT_DATA_USAGE_PREFERENCES.imageUploadQuality,
    },
    version: setting.dataUsageVersion || 1,
    updatedAt: setting.updatedAt
      ? new Date(setting.updatedAt).toISOString()
      : new Date().toISOString(),
    availableQualities: [...IMAGE_UPLOAD_QUALITIES],
  };
}

async function getDataUsagePreferences({ userId }) {
  const setting = await ensureUserSetting(userId);
  return serializeDataUsagePreferences(setting);
}

async function updateDataUsagePreferences({ userId, payload }) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw makeError(400, 'INVALID_PAYLOAD', 'Payload must be an object');
  }
  if (hasUnsafeKeys(payload)) {
    throw makeError(400, 'UNSAFE_PAYLOAD', 'Invalid keys in payload');
  }

  for (const key of Object.keys(payload)) {
    if (!ALLOWED_UPDATE_FIELDS.has(key)) {
      throw makeError(400, 'UNKNOWN_FIELD', `Unsupported field: ${key}`);
    }
  }

  const setting = await ensureUserSetting(userId);

  const idempotencyKey =
    typeof payload.idempotencyKey === 'string' && payload.idempotencyKey.trim()
      ? payload.idempotencyKey.trim()
      : null;

  if (idempotencyKey && setting.lastDataUsageIdempotencyKey === idempotencyKey) {
    return serializeDataUsagePreferences(setting);
  }

  const expectedVersion =
    payload.version !== undefined
      ? payload.version
      : payload.dataUsageVersion !== undefined
        ? payload.dataUsageVersion
        : undefined;

  if (expectedVersion !== undefined) {
    const parsedVersion = Number(expectedVersion);
    if (!Number.isInteger(parsedVersion) || parsedVersion < 1) {
      throw makeError(400, 'INVALID_VERSION', 'version must be a positive integer');
    }
    const currentVersion = setting.dataUsageVersion || 1;
    if (parsedVersion !== currentVersion) {
      throw makeError(409, 'VERSION_CONFLICT', 'Data usage preferences were modified elsewhere', {
        latest: serializeDataUsagePreferences(setting),
      });
    }
  }

  let changed = false;

  for (const boolField of ['dataSaverMode', 'autoDownloadMedia', 'preloadContent']) {
    if (payload[boolField] !== undefined) {
      if (typeof payload[boolField] !== 'boolean') {
        throw makeError(400, 'VALIDATION_ERROR', `${boolField} must be a boolean`);
      }
      if (setting[boolField] !== payload[boolField]) {
        setting[boolField] = payload[boolField];
        changed = true;
      }
    }
  }

  if (payload.imageUploadQuality !== undefined) {
    const clean = String(payload.imageUploadQuality).trim().toLowerCase();
    if (!IMAGE_UPLOAD_QUALITIES.includes(clean)) {
      throw makeError(
        400,
        'VALIDATION_ERROR',
        `Invalid imageUploadQuality. Allowed values: ${IMAGE_UPLOAD_QUALITIES.join(', ')}`
      );
    }
    if (setting.imageUploadQuality !== clean) {
      setting.imageUploadQuality = clean;
      changed = true;
    }
  }

  if (changed) {
    setting.dataUsageVersion = (setting.dataUsageVersion || 1) + 1;
  }

  if (idempotencyKey) {
    setting.lastDataUsageIdempotencyKey = idempotencyKey;
  }

  await setting.save();
  return serializeDataUsagePreferences(setting);
}

async function resetDataUsagePreferences({ userId }) {
  const setting = await ensureUserSetting(userId);

  setting.dataSaverMode = DEFAULT_DATA_USAGE_PREFERENCES.dataSaverMode;
  setting.autoDownloadMedia = DEFAULT_DATA_USAGE_PREFERENCES.autoDownloadMedia;
  setting.preloadContent = DEFAULT_DATA_USAGE_PREFERENCES.preloadContent;
  setting.imageUploadQuality = DEFAULT_DATA_USAGE_PREFERENCES.imageUploadQuality;
  setting.dataUsageVersion = (setting.dataUsageVersion || 1) + 1;
  setting.lastDataUsageIdempotencyKey = null;

  await setting.save();
  return serializeDataUsagePreferences(setting);
}

module.exports = {
  DEFAULT_DATA_USAGE_PREFERENCES,
  IMAGE_UPLOAD_QUALITIES,
  getDataUsagePreferences,
  updateDataUsagePreferences,
  resetDataUsagePreferences,
};
