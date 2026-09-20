// server/services/nutrientValidationService.js

/**
 * Strict Input Validation Service for Nutrient Advisory Engine
 * Rejects invalid, negative, NaN, or non-finite numbers.
 */

function validateNutrientInputs(payload = {}) {
  const { crop, soil = {}, yieldTarget } = payload;

  if (!crop || typeof crop !== 'string' || !crop.trim()) {
    return { valid: false, code: 'UNSUPPORTED_CROP', message: 'Target crop is required.' };
  }

  // Helper for numeric check
  const isInvalidNum = (val) => {
    if (val === null || val === undefined || val === '') return false;
    const n = Number(val);
    return isNaN(n) || !isFinite(n) || n < 0;
  };

  if (isInvalidNum(soil.nitrogen) || isInvalidNum(soil.soilN)) {
    return { valid: false, code: 'INVALID_SENSOR_DATA', message: 'Nitrogen (N) must be a non-negative finite number.' };
  }
  if (isInvalidNum(soil.phosphorus) || isInvalidNum(soil.soilP)) {
    return { valid: false, code: 'INVALID_SENSOR_DATA', message: 'Phosphorus (P) must be a non-negative finite number.' };
  }
  if (isInvalidNum(soil.potassium) || isInvalidNum(soil.soilK)) {
    return { valid: false, code: 'INVALID_SENSOR_DATA', message: 'Potassium (K) must be a non-negative finite number.' };
  }

  // pH check
  const ph = soil.ph ?? soil.soilPH;
  if (ph !== null && ph !== undefined && ph !== '') {
    const phNum = Number(ph);
    if (isNaN(phNum) || !isFinite(phNum) || phNum < 3.0 || phNum > 11.0) {
      return { valid: false, code: 'INVALID_SENSOR_DATA', message: 'Soil pH must be between 3.0 and 11.0.' };
    }
  }

  // Moisture check
  const moisture = soil.moisture ?? soil.soilMoisture;
  if (moisture !== null && moisture !== undefined && moisture !== '') {
    const mNum = Number(moisture);
    if (isNaN(mNum) || !isFinite(mNum) || mNum < 0 || mNum > 100) {
      return { valid: false, code: 'INVALID_SENSOR_DATA', message: 'Soil moisture must be between 0% and 100%.' };
    }
  }

  // Yield target check
  if (yieldTarget !== undefined && yieldTarget !== null && yieldTarget !== '') {
    const yNum = Number(yieldTarget);
    if (isNaN(yNum) || !isFinite(yNum) || yNum <= 0) {
      return { valid: false, code: 'INVALID_YIELD_TARGET', message: 'Yield target must be a positive number.' };
    }
  }

  return { valid: true };
}

module.exports = {
  validateNutrientInputs
};
