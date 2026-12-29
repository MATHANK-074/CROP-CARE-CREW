const FarmSetting = require('../models/FarmSetting');
const FarmPreference = require('../models/FarmPreference');
const { FARMING_METHODS, IRRIGATION_METHODS } = require('../models/FarmPreference');
const FarmPlot = require('../models/FarmPlot');
const PhysicalPlot = require('../models/PhysicalPlot');
const User = require('../models/User');
const { LAND_MEASUREMENT_UNITS } = require('../utils/areaUnits');

const VALID_CROP_IDS = new Set([
  'tomato',
  'onion',
  'turmeric',
  'potato',
  'carrot',
  'garlic',
  'chilli',
  'brinjal',
  'groundnut',
  'rice',
  'paddy',
  'sugarcane',
  'maize',
  'sorghum',
  'pearl_millet',
  'finger_millet',
  'little_millet',
  'foxtail_millet',
  'kodo_millet',
  'barnyard_millet',
  'coconut',
  'banana',
  'cotton',
  'other',
]);

const ALLOWED_UPDATE_FIELDS = new Set([
  'farmId',
  'defaultFarmId',
  'rememberLastActiveFarm',
  'landMeasurement',
  'preferredCropId',
  'defaultFieldId',
  'farmingMethod',
  'irrigationMethod',
  'userVersion',
  'farmVersion',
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

async function getOwnedActiveFarm(userId, farmId) {
  const clean = String(farmId || '').trim();
  if (!clean) return null;
  return FarmPlot.findOne({
    userId,
    farmId: clean,
    cultivationStatus: { $ne: 'archived' },
  }).lean();
}

async function ensureUserSetting(userId) {
  let setting = await FarmSetting.findOne({ user: userId });
  if (!setting) {
    const user = await User.findById(userId).select('defaultFarmId').lean();
    setting = await FarmSetting.create({
      user: userId,
      defaultFarmId: user?.defaultFarmId || null,
      rememberLastActiveFarm: true,
      landMeasurement: 'acre',
      preferencesVersion: 1,
    });
  }
  return setting;
}

async function serializePreferences({ userId, farmId = null }) {
  const [setting, activeFarms] = await Promise.all([
    ensureUserSetting(userId),
    FarmPlot.find({ userId, cultivationStatus: { $ne: 'archived' } })
      .sort({ createdAt: 1 })
      .lean(),
  ]);

  const activeFarmIds = new Set(activeFarms.map((f) => f.farmId));
  let dirtySettingFix = false;

  if (setting.defaultFarmId && !activeFarmIds.has(setting.defaultFarmId)) {
    setting.defaultFarmId = null;
    dirtySettingFix = true;
  }
  if (setting.lastActiveFarmId && !activeFarmIds.has(setting.lastActiveFarmId)) {
    setting.lastActiveFarmId = null;
    dirtySettingFix = true;
  }
  if (dirtySettingFix) {
    await setting.save();
    await User.updateOne({ _id: userId }, { $set: { defaultFarmId: setting.defaultFarmId } });
  }

  let farmPref = null;
  const targetFarmId = farmId ? String(farmId).trim() : null;
  if (targetFarmId) {
    if (!activeFarmIds.has(targetFarmId)) {
      throw makeError(404, 'FARM_NOT_FOUND', 'Selected farm not found or inaccessible.');
    }
    const doc = await FarmPreference.findOne({ userId, farmId: targetFarmId });
    if (doc) {
      if (doc.defaultFieldId) {
        const validField = await PhysicalPlot.findOne({
          userId,
          farmId: targetFarmId,
          plotId: doc.defaultFieldId,
          status: 'active',
        }).lean();
        if (!validField) {
          doc.defaultFieldId = null;
          await doc.save();
        }
      }
      farmPref = {
        farmId: doc.farmId,
        preferredCropId: doc.preferredCropId || null,
        defaultFieldId: doc.defaultFieldId || null,
        farmingMethod: doc.farmingMethod || null,
        irrigationMethod: doc.irrigationMethod || null,
        version: doc.version || 1,
        updatedAt: doc.updatedAt || null,
      };
    } else {
      farmPref = {
        farmId: targetFarmId,
        preferredCropId: null,
        defaultFieldId: null,
        farmingMethod: null,
        irrigationMethod: null,
        version: 1,
        updatedAt: null,
      };
    }
  }

  return {
    userPreferences: {
      defaultFarmId: setting.defaultFarmId || null,
      lastActiveFarmId: setting.lastActiveFarmId || null,
      rememberLastActiveFarm: setting.rememberLastActiveFarm !== false,
      landMeasurement: setting.landMeasurement || 'acre',
      version: setting.preferencesVersion || 1,
      updatedAt: setting.updatedAt || null,
    },
    farmPreferences: farmPref,
    effectiveLandMeasurement: setting.landMeasurement || 'acre',
  };
}

async function getFarmPreferences({ userId, farmId = null }) {
  return serializePreferences({ userId, farmId });
}

async function updateFarmPreferences({ userId, payload = {} }) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload) || hasUnsafeKeys(payload)) {
    throw makeError(400, 'INVALID_PAYLOAD', 'Invalid preferences payload.');
  }
  for (const key of Object.keys(payload)) {
    if (!ALLOWED_UPDATE_FIELDS.has(key)) {
      throw makeError(400, 'UNSUPPORTED_FIELD', `Unsupported preference field: ${key}`);
    }
  }

  const setting = await ensureUserSetting(userId);
  const idempotencyKey = payload.idempotencyKey ? String(payload.idempotencyKey).trim() : null;
  const targetFarmId = payload.farmId ? String(payload.farmId).trim() : null;

  if (idempotencyKey && setting.lastPreferencesIdempotencyKey === idempotencyKey) {
    const existingData = await serializePreferences({ userId, farmId: targetFarmId });
    return { ...existingData, idempotentHit: true };
  }

  // Validate user-level version if provided
  if (payload.userVersion !== undefined && payload.userVersion !== null) {
    const uv = Number(payload.userVersion);
    if (!Number.isInteger(uv) || uv < 1) {
      throw makeError(400, 'INVALID_VERSION', 'userVersion must be a positive integer.');
    }
    if (uv !== (setting.preferencesVersion || 1)) {
      const latest = await serializePreferences({ userId, farmId: targetFarmId });
      throw makeError(409, 'PREFERENCES_VERSION_CONFLICT', 'User preferences were updated elsewhere.', { latest });
    }
  }

  // Validate defaultFarmId
  if (payload.defaultFarmId !== undefined) {
    if (payload.defaultFarmId !== null && payload.defaultFarmId !== '') {
      const farm = await getOwnedActiveFarm(userId, payload.defaultFarmId);
      if (!farm) {
        throw makeError(403, 'UNAUTHORIZED_FARM', 'Selected default farm is not accessible.');
      }
      setting.defaultFarmId = farm.farmId;
    } else {
      setting.defaultFarmId = null;
    }
  }

  // Validate rememberLastActiveFarm
  if (payload.rememberLastActiveFarm !== undefined) {
    if (typeof payload.rememberLastActiveFarm !== 'boolean') {
      throw makeError(400, 'INVALID_BOOLEAN', 'rememberLastActiveFarm must be a boolean.');
    }
    setting.rememberLastActiveFarm = payload.rememberLastActiveFarm;
  }

  // Validate landMeasurement
  if (payload.landMeasurement !== undefined) {
    const unit = String(payload.landMeasurement || '').trim();
    if (!LAND_MEASUREMENT_UNITS.includes(unit)) {
      throw makeError(400, 'INVALID_MEASUREMENT_UNIT', 'Unsupported land measurement unit.');
    }
    setting.landMeasurement = unit;
  }

  // Validate farm-specific fields when farmId is provided or farm fields are present
  const hasFarmSpecificFields =
    payload.preferredCropId !== undefined ||
    payload.defaultFieldId !== undefined ||
    payload.farmingMethod !== undefined ||
    payload.irrigationMethod !== undefined;

  let farmDoc = null;
  if (hasFarmSpecificFields || targetFarmId) {
    if (!targetFarmId) {
      throw makeError(400, 'FARM_ID_REQUIRED', 'farmId is required to update farm-specific preferences.');
    }
    const ownedFarm = await getOwnedActiveFarm(userId, targetFarmId);
    if (!ownedFarm) {
      throw makeError(403, 'UNAUTHORIZED_FARM', 'Target farm not found or not owned by user.');
    }

    farmDoc = await FarmPreference.findOne({ userId, farmId: targetFarmId });
    if (!farmDoc) {
      farmDoc = new FarmPreference({ userId, farmId: targetFarmId, version: 1 });
    }

    if (payload.farmVersion !== undefined && payload.farmVersion !== null) {
      const fv = Number(payload.farmVersion);
      if (!Number.isInteger(fv) || fv < 1) {
        throw makeError(400, 'INVALID_VERSION', 'farmVersion must be a positive integer.');
      }
      if (fv !== (farmDoc.version || 1)) {
        const latest = await serializePreferences({ userId, farmId: targetFarmId });
        throw makeError(409, 'PREFERENCES_VERSION_CONFLICT', 'Farm preferences were updated elsewhere.', { latest });
      }
    }

    if (payload.preferredCropId !== undefined) {
      if (payload.preferredCropId !== null && payload.preferredCropId !== '') {
        const cropId = String(payload.preferredCropId).trim();
        if (!VALID_CROP_IDS.has(cropId)) {
          throw makeError(400, 'INVALID_CROP_ID', 'Invalid crop identifier.');
        }
        farmDoc.preferredCropId = cropId;
      } else {
        farmDoc.preferredCropId = null;
      }
    }

    if (payload.defaultFieldId !== undefined) {
      if (payload.defaultFieldId !== null && payload.defaultFieldId !== '') {
        const fieldId = String(payload.defaultFieldId).trim();
        const plot = await PhysicalPlot.findOne({
          userId,
          farmId: targetFarmId,
          plotId: fieldId,
          status: 'active',
        }).lean();
        if (!plot) {
          throw makeError(400, 'INVALID_FIELD_ASSOCIATION', 'Selected field does not belong to this farm.');
        }
        farmDoc.defaultFieldId = fieldId;
      } else {
        farmDoc.defaultFieldId = null;
      }
    }

    if (payload.farmingMethod !== undefined) {
      if (payload.farmingMethod !== null && payload.farmingMethod !== '') {
        const method = String(payload.farmingMethod).trim();
        if (!FARMING_METHODS.includes(method)) {
          throw makeError(400, 'INVALID_FARMING_METHOD', 'Unsupported farming method.');
        }
        farmDoc.farmingMethod = method;
      } else {
        farmDoc.farmingMethod = null;
      }
    }

    if (payload.irrigationMethod !== undefined) {
      if (payload.irrigationMethod !== null && payload.irrigationMethod !== '') {
        const irr = String(payload.irrigationMethod).trim();
        if (!IRRIGATION_METHODS.includes(irr)) {
          throw makeError(400, 'INVALID_IRRIGATION_METHOD', 'Unsupported irrigation method.');
        }
        farmDoc.irrigationMethod = irr;
      } else {
        farmDoc.irrigationMethod = null;
      }
    }
  }

  // Persist user-level setting + farm-level preference
  setting.preferencesVersion = (setting.preferencesVersion || 1) + 1;
  if (idempotencyKey) setting.lastPreferencesIdempotencyKey = idempotencyKey;
  await setting.save();
  await User.updateOne({ _id: userId }, { $set: { defaultFarmId: setting.defaultFarmId || null } });

  if (farmDoc && hasFarmSpecificFields) {
    farmDoc.version = (farmDoc.version || 1) + 1;
    if (idempotencyKey) farmDoc.lastIdempotencyKey = idempotencyKey;
    await farmDoc.save();
  }

  const out = await serializePreferences({ userId, farmId: targetFarmId });
  return { ...out, idempotentHit: false };
}

async function resetFarmPreferences({ userId, farmId = null, scope = 'all', includeMeasurement = false }) {
  const cleanScope = ['farm', 'user', 'all'].includes(scope) ? scope : 'all';
  const setting = await ensureUserSetting(userId);

  if (cleanScope === 'user' || cleanScope === 'all') {
    setting.defaultFarmId = null;
    setting.rememberLastActiveFarm = true;
    if (cleanScope === 'all' && includeMeasurement === true) {
      setting.landMeasurement = 'acre';
    }
    setting.preferencesVersion = (setting.preferencesVersion || 1) + 1;
    await setting.save();
    await User.updateOne({ _id: userId }, { $set: { defaultFarmId: null } });
  }

  const targetFarmId = farmId ? String(farmId).trim() : null;
  if ((cleanScope === 'farm' || cleanScope === 'all') && targetFarmId) {
    const owned = await getOwnedActiveFarm(userId, targetFarmId);
    if (!owned) {
      throw makeError(404, 'FARM_NOT_FOUND', 'Farm not found or inaccessible.');
    }
    const farmDoc = await FarmPreference.findOne({ userId, farmId: targetFarmId });
    if (farmDoc) {
      farmDoc.preferredCropId = null;
      farmDoc.defaultFieldId = null;
      farmDoc.farmingMethod = null;
      farmDoc.irrigationMethod = null;
      farmDoc.version = (farmDoc.version || 1) + 1;
      await farmDoc.save();
    }
  }

  return serializePreferences({ userId, farmId: targetFarmId });
}

async function recordLastActiveFarm({ userId, farmId }) {
  const farm = await getOwnedActiveFarm(userId, farmId);
  if (!farm) {
    throw makeError(403, 'UNAUTHORIZED_FARM', 'Farm not found or not accessible.');
  }
  const setting = await ensureUserSetting(userId);
  setting.lastActiveFarmId = farm.farmId;
  await setting.save();
  await User.updateOne({ _id: userId }, { $set: { 'onboarding.activeFarmId': farm.farmId } });
  return {
    lastActiveFarmId: setting.lastActiveFarmId,
    rememberLastActiveFarm: setting.rememberLastActiveFarm !== false,
  };
}

async function resolveInitialActiveFarm({ userId }) {
  const [setting, activeFarms] = await Promise.all([
    ensureUserSetting(userId),
    FarmPlot.find({ userId, cultivationStatus: { $ne: 'archived' } })
      .sort({ createdAt: 1 })
      .lean(),
  ]);

  if (activeFarms.length === 0) {
    return {
      initialFarmId: null,
      reason: 'no_farms',
      rememberLastActiveFarm: setting.rememberLastActiveFarm !== false,
      defaultFarmId: null,
      lastActiveFarmId: null,
    };
  }

  const validIds = new Set(activeFarms.map((f) => f.farmId));
  const remember = setting.rememberLastActiveFarm !== false;
  const lastId = setting.lastActiveFarmId && validIds.has(setting.lastActiveFarmId) ? setting.lastActiveFarmId : null;
  const defId = setting.defaultFarmId && validIds.has(setting.defaultFarmId) ? setting.defaultFarmId : null;

  if (remember && lastId) {
    return {
      initialFarmId: lastId,
      reason: 'last_active_farm',
      rememberLastActiveFarm: true,
      defaultFarmId: defId,
      lastActiveFarmId: lastId,
    };
  }
  if (defId) {
    return {
      initialFarmId: defId,
      reason: 'default_farm',
      rememberLastActiveFarm: remember,
      defaultFarmId: defId,
      lastActiveFarmId: lastId,
    };
  }
  if (activeFarms.length === 1) {
    return {
      initialFarmId: activeFarms[0].farmId,
      reason: 'single_accessible_farm',
      rememberLastActiveFarm: remember,
      defaultFarmId: null,
      lastActiveFarmId: lastId,
    };
  }
  return {
    initialFarmId: null,
    reason: 'farm_selection_required',
    rememberLastActiveFarm: remember,
    defaultFarmId: null,
    lastActiveFarmId: lastId,
  };
}

module.exports = {
  getFarmPreferences,
  updateFarmPreferences,
  resetFarmPreferences,
  recordLastActiveFarm,
  resolveInitialActiveFarm,
  VALID_CROP_IDS,
};
