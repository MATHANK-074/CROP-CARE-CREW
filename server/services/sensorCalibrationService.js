// server/services/sensorCalibrationService.js

/**
 * ESP32 Sensor Unit Safety & Calibration Verification Service
 * Ensures raw sensor values (mg/kg or ppm) are not silently converted
 * into available soil nutrient values (kg/ha) without a validated calibration profile.
 */

const KNOWN_CALIBRATION_PROFILES = {
  'ESP32_LAB_CALIBRATED_V1': {
    sensorModel: 'ESP32_NPK_7IN1',
    rawUnit: 'mg/kg',
    targetUnit: 'kg/ha',
    calibrationId: 'ESP32_LAB_CALIBRATED_V1',
    conversionFactor: 2.24, // 1 mg/kg in topsoil ~ 2.24 kg/ha
    validated: true,
    validatedAgainst: 'State Agricultural Laboratory Soil Test Correlation',
    validationDate: '2026-01-15'
  }
};

function validateSensorCalibration(sensorMeta = {}) {
  const { source, calibrated, calibrationId, unitProfile, rawUnit, targetUnit } = sensorMeta;

  // Manual soil entry from field staff is pre-validated
  if (source === 'AUTHORIZED_MANUAL' || source === 'manual') {
    return {
      validated: true,
      status: 'CALIBRATED',
      conversionFactor: 1.0,
      targetUnit: targetUnit || 'kg/ha',
      message: 'Authorized manual soil measurements used directly.'
    };
  }

  // If uncalibrated ESP32 or missing profile
  if (!calibrated || !calibrationId) {
    return {
      validated: false,
      status: 'SENSOR_CALIBRATION_REQUIRED',
      message: 'Live sensor data is available, but its NPK values are not yet validated for direct STCR fertilizer calculation.'
    };
  }

  const profile = KNOWN_CALIBRATION_PROFILES[calibrationId];
  if (!profile || !profile.validated) {
    return {
      validated: false,
      status: 'SENSOR_CALIBRATION_REQUIRED',
      message: 'Live sensor data is available, but its NPK values are not yet validated for direct STCR fertilizer calculation.'
    };
  }

  return {
    validated: true,
    status: 'CALIBRATED',
    sensorModel: profile.sensorModel,
    rawUnit: profile.rawUnit,
    targetUnit: profile.targetUnit,
    calibrationId: profile.calibrationId,
    conversionFactor: profile.conversionFactor,
    validatedAgainst: profile.validatedAgainst,
    validationDate: profile.validationDate
  };
}

module.exports = {
  validateSensorCalibration,
  KNOWN_CALIBRATION_PROFILES
};
