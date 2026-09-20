// server/services/cropRecommendationService.js
// Provides recommendation logic using the Tamil Nadu crop suitability dataset.
// The user input should include any of the following (if available):
//   soilType, pH, userMinTemp, userMaxTemp, humidity, waterSource, district
// The function returns up to 3 crop recommendations with match reasons.

const { loadDataset } = require('../data/loadCropKnowledge');

function rangeOverlap(minA, maxA, minB, maxB) {
  // Returns true if two ranges overlap (inclusive)
  return Math.max(minA, minB) <= Math.min(maxA, maxB);
}

function evaluateCrop(crop, input) {
  const reasons = [];
  let matchCount = 0;
  // Soil type
  if (input.soilType && crop.SOIL) {
    if (crop.SOIL.toString().trim().toLowerCase() === input.soilType.toString().trim().toLowerCase()) {
      reasons.push('Soil type compatible');
      matchCount++;
    } else {
      reasons.push('Soil type mismatched');
    }
  } else {
    reasons.push('Soil type unavailable');
  }
  // pH
  if (input.pH !== undefined && crop.SOIL_PH_LOW != null && crop.SOIL_PH_HIGH != null) {
    const ph = Number(input.pH);
    const low = Number(crop.SOIL_PH_LOW);
    const high = Number(crop.SOIL_PH_HIGH);
    if (ph >= low && ph <= high) {
      reasons.push('pH within range');
      matchCount++;
    } else {
      reasons.push('pH out of range');
    }
  } else {
    reasons.push('pH unavailable');
  }
  // Temperature
  if (input.userMinTemp !== undefined && input.userMaxTemp !== undefined && crop.MIN_TEMP != null && crop.MAX_TEMP != null) {
    const userMin = Number(input.userMinTemp);
    const userMax = Number(input.userMaxTemp);
    const cropMin = Number(crop.MIN_TEMP);
    const cropMax = Number(crop.MAX_TEMP);
    if (rangeOverlap(userMin, userMax, cropMin, cropMax)) {
      reasons.push('Temperature range compatible');
      matchCount++;
    } else {
      reasons.push('Temperature range mismatched');
    }
  } else {
    reasons.push('Temperature unavailable');
  }
  // Humidity
  if (input.humidity !== undefined && crop.RELATIVE_HUMIDITY_MIN != null && crop.RELATIVE_HUMIDITY_MAX != null) {
    const hum = Number(input.humidity);
    const low = Number(crop.RELATIVE_HUMIDITY_MIN);
    const high = Number(crop.RELATIVE_HUMIDITY_MAX);
    if (hum >= low && hum <= high) {
      reasons.push('Humidity compatible');
      matchCount++;
    } else {
      reasons.push('Humidity mismatched');
    }
  } else {
    reasons.push('Humidity unavailable');
  }
  // Water source
  if (input.waterSource && crop.TYPE_OF_WATERSOURCE) {
    const ds = crop.TYPE_OF_WATERSOURCE.toString().trim().toLowerCase();
    const usr = input.waterSource.toString().trim().toLowerCase();
    if (ds.includes(usr) || usr.includes(ds)) {
      reasons.push('Water source compatible');
      matchCount++;
    } else {
      reasons.push('Water source mismatched');
    }
  } else {
    reasons.push('Water source unavailable');
  }
  // District availability – dataset may have columns named like "Unnamed: 15" etc.
  if (input.district) {
    const districtNorm = input.district.toString().trim().toLowerCase();
    const matching = Object.entries(crop).find(([key, value]) => {
      const keyNorm = key.toString().toLowerCase();
      return keyNorm.includes(districtNorm) && value && value !== 0 && value !== '' && value !== null;
    });
    if (matching) {
      reasons.push('District availability confirmed');
      matchCount++;
    } else {
      reasons.push('District not available');
    }
  } else {
    reasons.push('District unavailable');
  }
  return { cropName: crop.CROPS || crop.NAME || 'Unknown', matchCount, reasons };
}

function recommendCrops(userInput) {
  const dataset = loadDataset();
  if (!Array.isArray(dataset) || dataset.length === 0) {
    return { error: 'Dataset not loaded or empty' };
  }
  const evaluations = dataset.map(c => evaluateCrop(c, userInput));
  const viable = evaluations.filter(e => e.matchCount > 0);
  if (viable.length === 0) {
    return { message: 'Insufficient data to provide recommendations' };
  }
  viable.sort((a, b) => {
    if (b.matchCount !== a.matchCount) return b.matchCount - a.matchCount;
    return a.cropName.localeCompare(b.cropName);
  });
  const top = viable.slice(0, 3);
  return { recommendations: top };
}

module.exports = { recommendCrops };
