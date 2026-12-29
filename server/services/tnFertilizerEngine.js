const AREA_TO_HA = { hectares: 1, acres: 0.404686, cents: 0.00404686 };

function toHectares(area, unit = 'acres') {
  return (Number(area) || 1) * (AREA_TO_HA[unit] || AREA_TO_HA.acres);
}

function clampZero(v) {
  return Math.max(0, Math.round(v * 100) / 100);
}

function recommendFertilizer({ farm, soilContext, cropId, mode = 'INTEGRATED', targetYieldQHa = null }) {
  const normMode = String(mode || 'INTEGRATED').toUpperCase();
  const ha = farm?.area > 0 && AREA_TO_HA[farm.areaUnit] ? toHectares(farm.area, farm.areaUnit) : null;
  const src = soilContext?.measurementSource;
  const params = soilContext?.availableMeasurements || {};

  if (normMode === 'ORGANIC') {
    return {
      success: true, planAvailable: false, status: 'GENERAL_GUIDANCE_ONLY',
      mode: 'ORGANIC',
      cropId,
      areaHectares: ha && Math.round(ha * 1000) / 1000,
      educationalNote: 'Includes Nammalvar-inspired natural farming principles (mulching, jeevamrutham, green manure) as an educational approach.',
      organicInputs: ['Farmyard Manure (FYM) / Compost', 'Vermicompost', 'Green Manure (Sunhemp / Daincha)', 'Biofertilizers (Azospirillum / Phosphobacteria)'],
      warnings: ['Organic inputs vary in nutrient concentration; verify with local TNAU guidance.'],
      sources: ['https://agritech.tnau.ac.in/org_farm/orgfarm_index.html'],
    };
  }

  const values = [params.n?.value, params.p?.value, params.k?.value];
  const unavailable = (status, message) => ({
    success: false, planAvailable: false, status, code: status, mode: normMode,
    cropId, message, warnings: [message], sources: []
  });
  if (!['CHEMICAL', 'INTEGRATED'].includes(normMode) ||
      (targetYieldQHa != null && (!Number.isFinite(targetYieldQHa) || targetYieldQHa <= 0))) {
    return unavailable('INVALID_INPUT', 'Check the mode and target yield in q/ha.');
  }
  if (src !== 'LABORATORY_TEST' || values.some(v => v == null || v === '')) {
    return unavailable('INSUFFICIENT_SOIL_DATA', 'Laboratory N, P and K measurements are required.');
  }
  if (values.some(v => !Number.isFinite(v) || v < 0)) {
    return unavailable('INVALID_INPUT', 'Check the laboratory nutrient values.');
  }
  return unavailable('UNVERIFIED_EQUATION', 'No verified crop and soil equation is available for this pathway. No fertilizer dose calculated.');
}

module.exports = { recommendFertilizer, toHectares, clampZero };
