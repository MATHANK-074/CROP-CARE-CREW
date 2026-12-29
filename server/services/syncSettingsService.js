const FarmSetting = require('../models/FarmSetting');

const SYNC_INTERVAL_OPTIONS = Object.freeze([15, 30, 60]);

const DEFAULT_SYNC_SETTINGS = Object.freeze({
  automaticSyncEnabled: true,
  syncOnReconnect: true,
  backgroundSyncEnabled: true,
  preferredSyncIntervalMinutes: 15,
});

const ALLOWED_UPDATE_FIELDS = new Set([
  'automaticSyncEnabled',
  'syncOnReconnect',
  'backgroundSyncEnabled',
  'preferredSyncIntervalMinutes',
  'version',
  'syncSettingsVersion',
  'idempotencyKey',
  // Obsolete field safely ignored for backward compatibility without storing or returning
  'wifiOnlyMediaUploads',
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
      ...DEFAULT_SYNC_SETTINGS,
      syncSettingsVersion: 1,
    });
  }
  return setting;
}

function serializeSyncSettings(setting) {
  return {
    preferences: {
      automaticSyncEnabled:
        typeof setting.automaticSyncEnabled === 'boolean'
          ? setting.automaticSyncEnabled
          : DEFAULT_SYNC_SETTINGS.automaticSyncEnabled,
      syncOnReconnect:
        typeof setting.syncOnReconnect === 'boolean'
          ? setting.syncOnReconnect
          : DEFAULT_SYNC_SETTINGS.syncOnReconnect,
      backgroundSyncEnabled:
        typeof setting.backgroundSyncEnabled === 'boolean'
          ? setting.backgroundSyncEnabled
          : DEFAULT_SYNC_SETTINGS.backgroundSyncEnabled,
      preferredSyncIntervalMinutes: SYNC_INTERVAL_OPTIONS.includes(setting.preferredSyncIntervalMinutes)
        ? setting.preferredSyncIntervalMinutes
        : DEFAULT_SYNC_SETTINGS.preferredSyncIntervalMinutes,
    },
    version: setting.syncSettingsVersion || 1,
    updatedAt: setting.updatedAt
      ? new Date(setting.updatedAt).toISOString()
      : new Date().toISOString(),
    availableIntervals: [...SYNC_INTERVAL_OPTIONS],
  };
}

async function getSyncSettings({ userId }) {
  const setting = await ensureUserSetting(userId);
  return serializeSyncSettings(setting);
}

async function updateSyncSettings({ userId, payload }) {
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

  if (idempotencyKey && setting.lastSyncSettingsIdempotencyKey === idempotencyKey) {
    return serializeSyncSettings(setting);
  }

  const expectedVersion =
    payload.version !== undefined
      ? payload.version
      : payload.syncSettingsVersion !== undefined
        ? payload.syncSettingsVersion
        : undefined;

  if (expectedVersion !== undefined) {
    const parsedVersion = Number(expectedVersion);
    if (!Number.isInteger(parsedVersion) || parsedVersion < 1) {
      throw makeError(400, 'INVALID_VERSION', 'version must be a positive integer');
    }
    const currentVersion = setting.syncSettingsVersion || 1;
    if (parsedVersion !== currentVersion) {
      throw makeError(409, 'VERSION_CONFLICT', 'Sync settings were modified elsewhere', {
        latest: serializeSyncSettings(setting),
      });
    }
  }

  let changed = false;

  for (const boolField of [
    'automaticSyncEnabled',
    'syncOnReconnect',
    'backgroundSyncEnabled',
  ]) {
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

  if (payload.preferredSyncIntervalMinutes !== undefined) {
    const interval = payload.preferredSyncIntervalMinutes;
    if (typeof interval !== 'number' || !SYNC_INTERVAL_OPTIONS.includes(interval)) {
      throw makeError(
        400,
        'VALIDATION_ERROR',
        `Invalid preferredSyncIntervalMinutes. Allowed values: ${SYNC_INTERVAL_OPTIONS.join(', ')}`
      );
    }
    if (setting.preferredSyncIntervalMinutes !== interval) {
      setting.preferredSyncIntervalMinutes = interval;
      changed = true;
    }
  }

  if (changed) {
    setting.syncSettingsVersion = (setting.syncSettingsVersion || 1) + 1;
  }

  if (idempotencyKey) {
    setting.lastSyncSettingsIdempotencyKey = idempotencyKey;
  }

  await setting.save();
  return serializeSyncSettings(setting);
}

async function resetSyncSettings({ userId }) {
  const setting = await ensureUserSetting(userId);

  setting.automaticSyncEnabled = DEFAULT_SYNC_SETTINGS.automaticSyncEnabled;
  setting.syncOnReconnect = DEFAULT_SYNC_SETTINGS.syncOnReconnect;
  setting.backgroundSyncEnabled = DEFAULT_SYNC_SETTINGS.backgroundSyncEnabled;
  setting.preferredSyncIntervalMinutes = DEFAULT_SYNC_SETTINGS.preferredSyncIntervalMinutes;
  setting.syncSettingsVersion = (setting.syncSettingsVersion || 1) + 1;
  setting.lastSyncSettingsIdempotencyKey = null;

  await setting.save();
  return serializeSyncSettings(setting);
}

module.exports = {
  DEFAULT_SYNC_SETTINGS,
  SYNC_INTERVAL_OPTIONS,
  getSyncSettings,
  updateSyncSettings,
  resetSyncSettings,
};
