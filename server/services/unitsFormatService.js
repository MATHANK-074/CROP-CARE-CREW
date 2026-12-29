const FarmSetting = require('../models/FarmSetting');
const { LAND_MEASUREMENT_UNITS } = require('../utils/areaUnits');
const {
  WEIGHT_UNITS,
  LIQUID_VOLUME_UNITS,
  TEMPERATURE_UNITS,
} = require('../utils/unitConversions');

const DATE_FORMATS = Object.freeze(['DD/MM/YYYY', 'MM/DD/YYYY', 'YYYY-MM-DD']);
const TIME_FORMATS = Object.freeze(['12h', '24h']);
const NUMBER_FORMATS = Object.freeze(['indian', 'international']);
const DECIMAL_PRECISIONS = Object.freeze([0, 1, 2, 3]);
const CURRENCIES = Object.freeze(['INR']);

const DEFAULT_UNITS_FORMAT = Object.freeze({
  landMeasurement: 'acre',
  weightUnit: 'kg',
  liquidVolumeUnit: 'litre',
  temperatureUnit: 'celsius',
  dateFormat: 'DD/MM/YYYY',
  timeFormat: '12h',
  numberFormat: 'indian',
  decimalPrecision: 2,
  currency: 'INR',
});

const ALLOWED_UPDATE_FIELDS = new Set([
  'landMeasurement',
  'landAreaUnit',
  'weightUnit',
  'liquidVolumeUnit',
  'temperatureUnit',
  'dateFormat',
  'timeFormat',
  'numberFormat',
  'decimalPrecision',
  'currency',
  'version',
  'unitsFormatVersion',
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
      ...DEFAULT_UNITS_FORMAT,
      unitsFormatVersion: 1,
      preferencesVersion: 1,
    });
  }
  return setting;
}

function serializeUnitsFormat(setting) {
  return {
    preferences: {
      landMeasurement: setting.landMeasurement || DEFAULT_UNITS_FORMAT.landMeasurement,
      weightUnit: setting.weightUnit || DEFAULT_UNITS_FORMAT.weightUnit,
      liquidVolumeUnit: setting.liquidVolumeUnit || DEFAULT_UNITS_FORMAT.liquidVolumeUnit,
      temperatureUnit: setting.temperatureUnit || DEFAULT_UNITS_FORMAT.temperatureUnit,
      dateFormat: setting.dateFormat || DEFAULT_UNITS_FORMAT.dateFormat,
      timeFormat: setting.timeFormat || DEFAULT_UNITS_FORMAT.timeFormat,
      numberFormat: setting.numberFormat || DEFAULT_UNITS_FORMAT.numberFormat,
      decimalPrecision:
        typeof setting.decimalPrecision === 'number'
          ? setting.decimalPrecision
          : DEFAULT_UNITS_FORMAT.decimalPrecision,
      currency: setting.currency || DEFAULT_UNITS_FORMAT.currency,
    },
    version: setting.unitsFormatVersion || 1,
    updatedAt: setting.updatedAt ? new Date(setting.updatedAt).toISOString() : new Date().toISOString(),
    availableOptions: {
      landMeasurement: [...LAND_MEASUREMENT_UNITS],
      weightUnit: [...WEIGHT_UNITS],
      liquidVolumeUnit: [...LIQUID_VOLUME_UNITS],
      temperatureUnit: [...TEMPERATURE_UNITS],
      dateFormat: [...DATE_FORMATS],
      timeFormat: [...TIME_FORMATS],
      numberFormat: [...NUMBER_FORMATS],
      decimalPrecision: [...DECIMAL_PRECISIONS],
      currency: [...CURRENCIES],
    },
  };
}

function validateEnumField(field, value, allowed) {
  if (!allowed.includes(value)) {
    throw makeError(
      400,
      'VALIDATION_ERROR',
      `Invalid ${field}. Allowed values: ${allowed.join(', ')}`
    );
  }
}

async function getUnitsFormatPreferences({ userId }) {
  const setting = await ensureUserSetting(userId);
  return serializeUnitsFormat(setting);
}

async function updateUnitsFormatPreferences({ userId, payload }) {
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

  if (idempotencyKey && setting.lastUnitsFormatIdempotencyKey === idempotencyKey) {
    return serializeUnitsFormat(setting);
  }

  const expectedVersion =
    payload.version !== undefined
      ? payload.version
      : payload.unitsFormatVersion !== undefined
        ? payload.unitsFormatVersion
        : undefined;

  if (expectedVersion !== undefined) {
    const parsedVersion = Number(expectedVersion);
    if (!Number.isInteger(parsedVersion) || parsedVersion < 1) {
      throw makeError(400, 'INVALID_VERSION', 'version must be a positive integer');
    }
    const currentVersion = setting.unitsFormatVersion || 1;
    if (parsedVersion !== currentVersion) {
      throw makeError(409, 'VERSION_CONFLICT', 'Units & Format preferences were modified elsewhere', {
        latest: serializeUnitsFormat(setting),
      });
    }
  }

  let changed = false;
  let landChanged = false;

  const incomingLand =
    payload.landMeasurement !== undefined ? payload.landMeasurement : payload.landAreaUnit;
  if (incomingLand !== undefined) {
    const clean = String(incomingLand).trim();
    validateEnumField('landMeasurement', clean, LAND_MEASUREMENT_UNITS);
    if (setting.landMeasurement !== clean) {
      setting.landMeasurement = clean;
      changed = true;
      landChanged = true;
    }
  }

  if (payload.weightUnit !== undefined) {
    const clean = String(payload.weightUnit).trim();
    validateEnumField('weightUnit', clean, WEIGHT_UNITS);
    if (setting.weightUnit !== clean) {
      setting.weightUnit = clean;
      changed = true;
    }
  }

  if (payload.liquidVolumeUnit !== undefined) {
    const clean = String(payload.liquidVolumeUnit).trim();
    validateEnumField('liquidVolumeUnit', clean, LIQUID_VOLUME_UNITS);
    if (setting.liquidVolumeUnit !== clean) {
      setting.liquidVolumeUnit = clean;
      changed = true;
    }
  }

  if (payload.temperatureUnit !== undefined) {
    const clean = String(payload.temperatureUnit).trim();
    validateEnumField('temperatureUnit', clean, TEMPERATURE_UNITS);
    if (setting.temperatureUnit !== clean) {
      setting.temperatureUnit = clean;
      changed = true;
    }
  }

  if (payload.dateFormat !== undefined) {
    const clean = String(payload.dateFormat).trim();
    validateEnumField('dateFormat', clean, DATE_FORMATS);
    if (setting.dateFormat !== clean) {
      setting.dateFormat = clean;
      changed = true;
    }
  }

  if (payload.timeFormat !== undefined) {
    const clean = String(payload.timeFormat).trim();
    validateEnumField('timeFormat', clean, TIME_FORMATS);
    if (setting.timeFormat !== clean) {
      setting.timeFormat = clean;
      changed = true;
    }
  }

  if (payload.numberFormat !== undefined) {
    const clean = String(payload.numberFormat).trim();
    validateEnumField('numberFormat', clean, NUMBER_FORMATS);
    if (setting.numberFormat !== clean) {
      setting.numberFormat = clean;
      changed = true;
    }
  }

  if (payload.decimalPrecision !== undefined) {
    const parsed = Number(payload.decimalPrecision);
    if (!Number.isInteger(parsed) || !DECIMAL_PRECISIONS.includes(parsed)) {
      throw makeError(
        400,
        'VALIDATION_ERROR',
        `Invalid decimalPrecision. Allowed values: ${DECIMAL_PRECISIONS.join(', ')}`
      );
    }
    if (setting.decimalPrecision !== parsed) {
      setting.decimalPrecision = parsed;
      changed = true;
    }
  }

  if (payload.currency !== undefined) {
    const clean = String(payload.currency).trim().toUpperCase();
    validateEnumField('currency', clean, CURRENCIES);
    if (setting.currency !== clean) {
      setting.currency = clean;
      changed = true;
    }
  }

  if (changed) {
    setting.unitsFormatVersion = (setting.unitsFormatVersion || 1) + 1;
    if (landChanged) {
      setting.preferencesVersion = (setting.preferencesVersion || 1) + 1;
    }
  }

  if (idempotencyKey) {
    setting.lastUnitsFormatIdempotencyKey = idempotencyKey;
  }

  await setting.save();
  return serializeUnitsFormat(setting);
}

async function resetUnitsFormatPreferences({ userId }) {
  const setting = await ensureUserSetting(userId);
  const landChanged = setting.landMeasurement !== DEFAULT_UNITS_FORMAT.landMeasurement;

  setting.landMeasurement = DEFAULT_UNITS_FORMAT.landMeasurement;
  setting.weightUnit = DEFAULT_UNITS_FORMAT.weightUnit;
  setting.liquidVolumeUnit = DEFAULT_UNITS_FORMAT.liquidVolumeUnit;
  setting.temperatureUnit = DEFAULT_UNITS_FORMAT.temperatureUnit;
  setting.dateFormat = DEFAULT_UNITS_FORMAT.dateFormat;
  setting.timeFormat = DEFAULT_UNITS_FORMAT.timeFormat;
  setting.numberFormat = DEFAULT_UNITS_FORMAT.numberFormat;
  setting.decimalPrecision = DEFAULT_UNITS_FORMAT.decimalPrecision;
  setting.currency = DEFAULT_UNITS_FORMAT.currency;
  setting.unitsFormatVersion = (setting.unitsFormatVersion || 1) + 1;
  setting.lastUnitsFormatIdempotencyKey = null;
  if (landChanged) {
    setting.preferencesVersion = (setting.preferencesVersion || 1) + 1;
  }

  await setting.save();
  return serializeUnitsFormat(setting);
}

module.exports = {
  DEFAULT_UNITS_FORMAT,
  DATE_FORMATS,
  TIME_FORMATS,
  NUMBER_FORMATS,
  DECIMAL_PRECISIONS,
  CURRENCIES,
  getUnitsFormatPreferences,
  updateUnitsFormatPreferences,
  resetUnitsFormatPreferences,
};
