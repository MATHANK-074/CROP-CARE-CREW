/**
 * CROP RECOMMENDATION ENGINE — Offline-First, Sensor-Ready
 * 
 * This module contains a deterministic local crop suitability scoring engine.
 * It works 100% offline with zero external API dependencies.
 * 
 * Architecture:
 *   USER INPUT / ESP32 SENSOR DATA
 *          ↓
 *     normalizeInput()
 *          ↓
 *     scoreCrop() × N crops
 *          ↓
 *     getRecommendations() → Top 5
 *          ↓
 *     { crop, score, reasons[], warnings[], waterRequirement, season }
 * 
 * Sensor-ready: accepts data from manual input, ESP32, or simulation.
 */

// ============================================================
// SENSOR DATA INTERFACE
// ============================================================
/**
 * @typedef {Object} SensorData
 * @property {'manual'|'esp32'|'simulation'|'cached'} source
 * @property {number|null} soilMoisture   - 0-100%
 * @property {number|null} temperature    - °C
 * @property {number|null} humidity       - 0-100%
 * @property {number|null} nitrogen       - mg/kg
 * @property {number|null} phosphorus     - mg/kg
 * @property {number|null} potassium      - mg/kg
 * @property {number|null} ph             - 0-14
 * @property {number|null} waterLevel     - 0-100%
 * @property {string|null} timestamp      - ISO string
 */

/**
 * Create a normalized SensorData object.
 * Use this when integrating ESP32 hardware later.
 */
export const createSensorData = (source, rawData) => ({
  source: source || 'manual',
  soilMoisture: rawData.soilMoisture ?? null,
  temperature: rawData.temperature ?? null,
  humidity: rawData.humidity ?? null,
  nitrogen: rawData.nitrogen ?? null,
  phosphorus: rawData.phosphorus ?? null,
  potassium: rawData.potassium ?? null,
  ph: rawData.ph ?? null,
  waterLevel: rawData.waterLevel ?? null,
  timestamp: rawData.timestamp || new Date().toISOString()
});

/**
 * Generate simulation sensor data (clearly labeled).
 * These are realistic values for Tamil Nadu conditions.
 * NOT real sensor data — for demo/testing only.
 */
export const getSimulatedSensorData = () => createSensorData('simulation', {
  soilMoisture: 55 + Math.round(Math.random() * 20 - 10),   // 45-65%
  temperature: 28 + Math.round(Math.random() * 8 - 4),       // 24-32°C
  humidity: 65 + Math.round(Math.random() * 20 - 10),        // 55-75%
  nitrogen: 40 + Math.round(Math.random() * 20),             // 40-60 mg/kg
  phosphorus: 25 + Math.round(Math.random() * 15),           // 25-40 mg/kg
  potassium: 20 + Math.round(Math.random() * 15),            // 20-35 mg/kg
  ph: +(6.0 + Math.random() * 1.5).toFixed(1),               // 6.0-7.5
  waterLevel: 50 + Math.round(Math.random() * 30),           // 50-80%
  timestamp: new Date().toISOString()
});

// ============================================================
// CROP DATABASE — 25+ Indian/Tamil Nadu crops
// ============================================================
const CROP_DATABASE = [
  {
    name: "Rice",
    nameTA: "நெல்",
    soilTypes: ["Clayey", "Loamy", "Alluvial", "Black Cotton"],
    phRange: [5.5, 7.5],
    nRange: [40, 80],
    pRange: [20, 50],
    kRange: [15, 40],
    waterNeed: "High",
    seasons: ["Kharif", "Summer"],
    temperatureRange: [20, 37],
    rainfallRange: [1000, 2500],
    drainagePreference: "poor",
    moistureRange: [50, 90],
    cropFamily: "Cereals",
    rotationAvoid: ["Rice"],
    rotationBenefit: ["Black Gram", "Green Gram", "Groundnut"],
    expectedYield: "4-6 tons/acre",
    growthDays: 120
  },
  {
    name: "Tomato",
    nameTA: "தக்காளி",
    soilTypes: ["Loamy", "Sandy", "Red", "Alluvial"],
    phRange: [6.0, 7.5],
    nRange: [30, 70],
    pRange: [25, 60],
    kRange: [20, 50],
    waterNeed: "Medium",
    seasons: ["Rabi", "Kharif", "Summer"],
    temperatureRange: [18, 30],
    rainfallRange: [400, 1200],
    drainagePreference: "good",
    moistureRange: [40, 70],
    cropFamily: "Solanaceae",
    rotationAvoid: ["Tomato", "Brinjal", "Chilli"],
    rotationBenefit: ["Maize", "Onion", "Legumes"],
    expectedYield: "8-15 tons/acre",
    growthDays: 110
  },
  {
    name: "Groundnut",
    nameTA: "நிலக்கடலை",
    soilTypes: ["Sandy", "Loamy", "Red"],
    phRange: [5.5, 7.0],
    nRange: [10, 40],
    pRange: [20, 50],
    kRange: [15, 40],
    waterNeed: "Low",
    seasons: ["Kharif", "Rabi"],
    temperatureRange: [25, 35],
    rainfallRange: [500, 1200],
    drainagePreference: "good",
    moistureRange: [30, 60],
    cropFamily: "Legumes",
    rotationAvoid: ["Groundnut"],
    rotationBenefit: ["Rice", "Maize", "Cotton"],
    expectedYield: "1-2 tons/acre",
    growthDays: 105
  },
  {
    name: "Chilli",
    nameTA: "மிளகாய்",
    soilTypes: ["Loamy", "Sandy", "Black Cotton", "Red"],
    phRange: [6.0, 7.0],
    nRange: [30, 60],
    pRange: [20, 50],
    kRange: [20, 50],
    waterNeed: "Medium",
    seasons: ["Kharif", "Rabi"],
    temperatureRange: [20, 35],
    rainfallRange: [600, 1200],
    drainagePreference: "good",
    moistureRange: [40, 65],
    cropFamily: "Solanaceae",
    rotationAvoid: ["Chilli", "Tomato", "Brinjal"],
    rotationBenefit: ["Rice", "Maize", "Onion"],
    expectedYield: "2-4 tons/acre",
    growthDays: 150
  },
  {
    name: "Banana",
    nameTA: "வாழை",
    soilTypes: ["Loamy", "Alluvial", "Clayey"],
    phRange: [6.0, 7.5],
    nRange: [40, 80],
    pRange: [25, 55],
    kRange: [30, 70],
    waterNeed: "High",
    seasons: ["Perennial", "Kharif"],
    temperatureRange: [20, 35],
    rainfallRange: [1000, 2500],
    drainagePreference: "good",
    moistureRange: [50, 80],
    cropFamily: "Fruits",
    rotationAvoid: ["Banana"],
    rotationBenefit: ["Paddy", "Sugarcane"],
    expectedYield: "15-25 tons/acre",
    growthDays: 330
  },
  {
    name: "Sugarcane",
    nameTA: "கரும்பு",
    soilTypes: ["Loamy", "Alluvial", "Clayey", "Black Cotton"],
    phRange: [6.0, 8.0],
    nRange: [40, 80],
    pRange: [20, 50],
    kRange: [25, 60],
    waterNeed: "High",
    seasons: ["Perennial", "Kharif"],
    temperatureRange: [20, 38],
    rainfallRange: [750, 2000],
    drainagePreference: "moderate",
    moistureRange: [50, 85],
    cropFamily: "Cereals",
    rotationAvoid: ["Sugarcane"],
    rotationBenefit: ["Green Gram", "Rice"],
    expectedYield: "30-40 tons/acre",
    growthDays: 365
  },
  {
    name: "Cotton",
    nameTA: "பருத்தி",
    soilTypes: ["Black Cotton", "Loamy", "Alluvial"],
    phRange: [6.0, 8.0],
    nRange: [30, 60],
    pRange: [15, 40],
    kRange: [15, 40],
    waterNeed: "Medium",
    seasons: ["Kharif"],
    temperatureRange: [21, 35],
    rainfallRange: [600, 1200],
    drainagePreference: "good",
    moistureRange: [40, 65],
    cropFamily: "Fiber",
    rotationAvoid: ["Cotton"],
    rotationBenefit: ["Groundnut", "Green Gram", "Sorghum"],
    expectedYield: "1.5-3 tons/acre",
    growthDays: 160
  },
  {
    name: "Maize",
    nameTA: "மக்காச்சோளம்",
    soilTypes: ["Loamy", "Sandy", "Alluvial", "Red"],
    phRange: [5.5, 7.5],
    nRange: [35, 70],
    pRange: [20, 45],
    kRange: [15, 40],
    waterNeed: "Medium",
    seasons: ["Kharif", "Rabi"],
    temperatureRange: [18, 32],
    rainfallRange: [500, 1000],
    drainagePreference: "good",
    moistureRange: [40, 70],
    cropFamily: "Cereals",
    rotationAvoid: ["Maize"],
    rotationBenefit: ["Black Gram", "Groundnut", "Soybean"],
    expectedYield: "3-5 tons/acre",
    growthDays: 100
  },
  {
    name: "Brinjal",
    nameTA: "கத்தரி",
    soilTypes: ["Loamy", "Sandy", "Alluvial", "Red"],
    phRange: [5.5, 7.0],
    nRange: [30, 60],
    pRange: [25, 55],
    kRange: [20, 45],
    waterNeed: "Medium",
    seasons: ["Kharif", "Rabi", "Summer"],
    temperatureRange: [20, 35],
    rainfallRange: [500, 1200],
    drainagePreference: "good",
    moistureRange: [40, 65],
    cropFamily: "Solanaceae",
    rotationAvoid: ["Brinjal", "Tomato", "Chilli"],
    rotationBenefit: ["Onion", "Maize", "Legumes"],
    expectedYield: "10-20 tons/acre",
    growthDays: 140
  },
  {
    name: "Onion",
    nameTA: "வெங்காயம்",
    soilTypes: ["Loamy", "Sandy", "Red", "Alluvial"],
    phRange: [6.0, 7.5],
    nRange: [25, 55],
    pRange: [20, 50],
    kRange: [20, 50],
    waterNeed: "Low",
    seasons: ["Rabi", "Kharif"],
    temperatureRange: [15, 30],
    rainfallRange: [350, 800],
    drainagePreference: "good",
    moistureRange: [30, 55],
    cropFamily: "Allium",
    rotationAvoid: ["Onion", "Garlic"],
    rotationBenefit: ["Rice", "Maize", "Tomato"],
    expectedYield: "8-15 tons/acre",
    growthDays: 120
  },
  {
    name: "Coconut",
    nameTA: "தேங்காய்",
    soilTypes: ["Sandy", "Loamy", "Red", "Laterite", "Alluvial"],
    phRange: [5.5, 8.0],
    nRange: [20, 50],
    pRange: [15, 40],
    kRange: [30, 70],
    waterNeed: "Medium",
    seasons: ["Perennial"],
    temperatureRange: [20, 35],
    rainfallRange: [1000, 2500],
    drainagePreference: "good",
    moistureRange: [40, 70],
    cropFamily: "Palms",
    rotationAvoid: [],
    rotationBenefit: [],
    expectedYield: "50-100 nuts/tree/year",
    growthDays: 365
  },
  {
    name: "Ragi",
    nameTA: "கேழ்வரகு",
    soilTypes: ["Red", "Sandy", "Loamy", "Laterite"],
    phRange: [5.0, 7.5],
    nRange: [15, 40],
    pRange: [10, 35],
    kRange: [10, 30],
    waterNeed: "Low",
    seasons: ["Kharif", "Rabi"],
    temperatureRange: [20, 35],
    rainfallRange: [350, 1000],
    drainagePreference: "good",
    moistureRange: [25, 55],
    cropFamily: "Millets",
    rotationAvoid: [],
    rotationBenefit: ["Groundnut", "Black Gram"],
    expectedYield: "1-2 tons/acre",
    growthDays: 110
  },
  {
    name: "Black Gram",
    nameTA: "உளுந்து",
    soilTypes: ["Loamy", "Black Cotton", "Alluvial", "Red"],
    phRange: [6.0, 7.5],
    nRange: [10, 30],
    pRange: [15, 40],
    kRange: [10, 30],
    waterNeed: "Low",
    seasons: ["Rabi", "Kharif"],
    temperatureRange: [25, 35],
    rainfallRange: [400, 900],
    drainagePreference: "good",
    moistureRange: [30, 55],
    cropFamily: "Legumes",
    rotationAvoid: ["Black Gram"],
    rotationBenefit: ["Rice", "Maize", "Cotton"],
    expectedYield: "0.5-1 ton/acre",
    growthDays: 80
  },
  {
    name: "Green Gram",
    nameTA: "பச்சைப்பயறு",
    soilTypes: ["Loamy", "Sandy", "Red", "Alluvial"],
    phRange: [6.0, 7.5],
    nRange: [10, 30],
    pRange: [15, 40],
    kRange: [10, 30],
    waterNeed: "Low",
    seasons: ["Kharif", "Summer"],
    temperatureRange: [25, 35],
    rainfallRange: [400, 800],
    drainagePreference: "good",
    moistureRange: [30, 55],
    cropFamily: "Legumes",
    rotationAvoid: ["Green Gram"],
    rotationBenefit: ["Rice", "Maize", "Cotton"],
    expectedYield: "0.5-1 ton/acre",
    growthDays: 65
  },
  {
    name: "Mango",
    nameTA: "மாம்பழம்",
    soilTypes: ["Loamy", "Alluvial", "Red", "Laterite"],
    phRange: [5.5, 7.5],
    nRange: [20, 50],
    pRange: [15, 40],
    kRange: [20, 50],
    waterNeed: "Medium",
    seasons: ["Perennial"],
    temperatureRange: [24, 40],
    rainfallRange: [600, 2500],
    drainagePreference: "good",
    moistureRange: [35, 65],
    cropFamily: "Fruits",
    rotationAvoid: [],
    rotationBenefit: [],
    expectedYield: "5-10 tons/acre (mature)",
    growthDays: 365
  },
  {
    name: "Wheat",
    nameTA: "கோதுமை",
    soilTypes: ["Loamy", "Clayey", "Alluvial", "Black Cotton"],
    phRange: [6.0, 8.0],
    nRange: [40, 80],
    pRange: [20, 50],
    kRange: [15, 40],
    waterNeed: "Medium",
    seasons: ["Rabi"],
    temperatureRange: [10, 25],
    rainfallRange: [400, 1000],
    drainagePreference: "good",
    moistureRange: [40, 65],
    cropFamily: "Cereals",
    rotationAvoid: ["Wheat"],
    rotationBenefit: ["Rice", "Mustard", "Legumes"],
    expectedYield: "2-4 tons/acre",
    growthDays: 130
  },
  {
    name: "Sunflower",
    nameTA: "சூரியகாந்தி",
    soilTypes: ["Loamy", "Black Cotton", "Alluvial", "Red"],
    phRange: [6.0, 8.0],
    nRange: [25, 55],
    pRange: [20, 45],
    kRange: [15, 35],
    waterNeed: "Low",
    seasons: ["Kharif", "Rabi"],
    temperatureRange: [20, 35],
    rainfallRange: [500, 1000],
    drainagePreference: "good",
    moistureRange: [35, 60],
    cropFamily: "Oilseeds",
    rotationAvoid: ["Sunflower"],
    rotationBenefit: ["Wheat", "Rice", "Legumes"],
    expectedYield: "0.8-1.5 tons/acre",
    growthDays: 95
  },
  {
    name: "Potato",
    nameTA: "உருளைக்கிழங்கு",
    soilTypes: ["Loamy", "Sandy", "Alluvial"],
    phRange: [5.0, 6.5],
    nRange: [35, 70],
    pRange: [30, 60],
    kRange: [30, 60],
    waterNeed: "Medium",
    seasons: ["Rabi"],
    temperatureRange: [15, 25],
    rainfallRange: [500, 1000],
    drainagePreference: "good",
    moistureRange: [50, 75],
    cropFamily: "Solanaceae",
    rotationAvoid: ["Potato", "Tomato"],
    rotationBenefit: ["Maize", "Wheat", "Legumes"],
    expectedYield: "8-15 tons/acre",
    growthDays: 100
  },
  {
    name: "Sorghum",
    nameTA: "சோளம்",
    soilTypes: ["Black Cotton", "Red", "Loamy", "Sandy"],
    phRange: [5.5, 8.0],
    nRange: [20, 50],
    pRange: [10, 35],
    kRange: [10, 30],
    waterNeed: "Low",
    seasons: ["Kharif", "Rabi"],
    temperatureRange: [25, 40],
    rainfallRange: [300, 800],
    drainagePreference: "good",
    moistureRange: [25, 55],
    cropFamily: "Cereals",
    rotationAvoid: [],
    rotationBenefit: ["Groundnut", "Black Gram"],
    expectedYield: "1.5-3 tons/acre",
    growthDays: 110
  },
  {
    name: "Turmeric",
    nameTA: "மஞ்சள்",
    soilTypes: ["Loamy", "Red", "Sandy", "Alluvial"],
    phRange: [5.5, 7.5],
    nRange: [30, 60],
    pRange: [20, 50],
    kRange: [25, 55],
    waterNeed: "Medium",
    seasons: ["Kharif"],
    temperatureRange: [20, 35],
    rainfallRange: [800, 2000],
    drainagePreference: "good",
    moistureRange: [40, 70],
    cropFamily: "Spices",
    rotationAvoid: ["Turmeric", "Ginger"],
    rotationBenefit: ["Rice", "Onion"],
    expectedYield: "3-5 tons/acre",
    growthDays: 240
  },
  {
    name: "Okra",
    nameTA: "வெண்டை",
    soilTypes: ["Loamy", "Sandy", "Red", "Alluvial"],
    phRange: [6.0, 7.5],
    nRange: [25, 50],
    pRange: [20, 45],
    kRange: [20, 40],
    waterNeed: "Medium",
    seasons: ["Kharif", "Summer"],
    temperatureRange: [24, 38],
    rainfallRange: [400, 1200],
    drainagePreference: "good",
    moistureRange: [40, 65],
    cropFamily: "Vegetables",
    rotationAvoid: [],
    rotationBenefit: ["Legumes", "Rice"],
    expectedYield: "4-8 tons/acre",
    growthDays: 60
  },
  {
    name: "Sesame",
    nameTA: "எள்",
    soilTypes: ["Sandy", "Loamy", "Red"],
    phRange: [5.5, 8.0],
    nRange: [15, 40],
    pRange: [10, 35],
    kRange: [10, 30],
    waterNeed: "Low",
    seasons: ["Kharif", "Summer"],
    temperatureRange: [25, 40],
    rainfallRange: [300, 700],
    drainagePreference: "good",
    moistureRange: [25, 50],
    cropFamily: "Oilseeds",
    rotationAvoid: [],
    rotationBenefit: ["Rice", "Groundnut"],
    expectedYield: "0.3-0.6 tons/acre",
    growthDays: 90
  },
  {
    name: "Pearl Millet",
    nameTA: "கம்பு",
    soilTypes: ["Sandy", "Loamy", "Red", "Laterite"],
    phRange: [5.5, 8.0],
    nRange: [15, 40],
    pRange: [10, 30],
    kRange: [10, 25],
    waterNeed: "Low",
    seasons: ["Kharif", "Summer"],
    temperatureRange: [25, 40],
    rainfallRange: [250, 700],
    drainagePreference: "good",
    moistureRange: [20, 50],
    cropFamily: "Millets",
    rotationAvoid: [],
    rotationBenefit: ["Groundnut", "Black Gram"],
    expectedYield: "1-2 tons/acre",
    growthDays: 80
  },
  {
    name: "Mustard",
    nameTA: "கடுகு",
    soilTypes: ["Loamy", "Sandy", "Alluvial"],
    phRange: [6.0, 7.5],
    nRange: [25, 55],
    pRange: [15, 40],
    kRange: [10, 30],
    waterNeed: "Low",
    seasons: ["Rabi"],
    temperatureRange: [10, 25],
    rainfallRange: [300, 700],
    drainagePreference: "good",
    moistureRange: [30, 55],
    cropFamily: "Oilseeds",
    rotationAvoid: ["Mustard"],
    rotationBenefit: ["Rice", "Wheat", "Potato"],
    expectedYield: "0.5-1.2 tons/acre",
    growthDays: 110
  },
  {
    name: "Soybean",
    nameTA: "சோயாபீன்",
    soilTypes: ["Loamy", "Black Cotton", "Alluvial"],
    phRange: [6.0, 7.5],
    nRange: [10, 30],
    pRange: [20, 50],
    kRange: [15, 40],
    waterNeed: "Medium",
    seasons: ["Kharif"],
    temperatureRange: [20, 32],
    rainfallRange: [600, 1200],
    drainagePreference: "good",
    moistureRange: [40, 65],
    cropFamily: "Legumes",
    rotationAvoid: ["Soybean"],
    rotationBenefit: ["Wheat", "Maize", "Cotton"],
    expectedYield: "1-2 tons/acre",
    growthDays: 100
  }
];

// ============================================================
// SCORING WEIGHTS
// ============================================================
const WEIGHTS = {
  soil: 20,
  ph: 12,
  npk: 12,
  water: 18,
  season: 15,
  temperature: 8,
  rainfall: 5,
  drainage: 4,
  moisture: 4,
  rotation: 2
};

// ============================================================
// SCORING FUNCTIONS
// ============================================================

/** Check if a value falls within a range. Returns 0-1. */
const rangeScore = (value, min, max) => {
  if (value == null || value === '') return 0.7; // No data → neutral
  const v = parseFloat(value);
  if (isNaN(v)) return 0.7;
  if (v >= min && v <= max) return 1.0;
  // Partial credit for close values
  const rangeWidth = max - min;
  if (v < min) {
    const diff = min - v;
    return Math.max(0, 1 - (diff / (rangeWidth || 1)));
  }
  const diff = v - max;
  return Math.max(0, 1 - (diff / (rangeWidth || 1)));
};

/** Normalize a soil type name to match database keys. */
const normalizeSoilType = (soil) => {
  if (!soil) return '';
  const s = soil.toLowerCase().trim();
  const mapping = {
    'loamy': 'Loamy',
    'sandy': 'Sandy',
    'clay': 'Clayey',
    'clayey': 'Clayey',
    'black cotton': 'Black Cotton',
    'black soil': 'Black Cotton',
    'black': 'Black Cotton',
    'red soil': 'Red',
    'red': 'Red',
    'alluvial': 'Alluvial',
    'laterite': 'Laterite',
    'silty': 'Loamy', // treat silty as loamy-equivalent
  };
  return mapping[s] || soil;
};

/** Normalize season input. */
const normalizeSeason = (season) => {
  if (!season) return '';
  const s = season.toLowerCase().trim();
  const mapping = {
    'kharif': 'Kharif',
    'rabi': 'Rabi',
    'summer': 'Summer',
    'winter': 'Rabi',
    'perennial': 'Perennial',
    'year-round': 'Perennial',
  };
  return mapping[s] || season;
};

/** Map water availability string to numeric level. */
const waterLevel = (water) => {
  if (typeof water === 'boolean') return water ? 'High' : 'Low';
  const w = (water || '').toString().toLowerCase();
  if (w === 'high') return 'High';
  if (w === 'medium') return 'Medium';
  return 'Low';
};

const waterNeedLevel = { 'High': 3, 'Medium': 2, 'Low': 1 };

/**
 * Score a single crop against the user's input data.
 * Returns { score: 0-100, reasons: string[], warnings: string[] }
 */
const scoreCrop = (crop, input) => {
  const reasons = [];
  const warnings = [];
  let totalScore = 0;
  let totalWeight = 0;

  // 1. SOIL TYPE (weight: 20)
  const userSoil = normalizeSoilType(input.soil);
  if (userSoil) {
    const soilMatch = crop.soilTypes.includes(userSoil);
    const soilScore = soilMatch ? 1.0 : 0.2;
    totalScore += soilScore * WEIGHTS.soil;
    totalWeight += WEIGHTS.soil;
    if (soilMatch) {
      reasons.push(`Suitable for ${userSoil} soil`);
    } else {
      warnings.push(`${userSoil} soil is not ideal for this crop`);
    }
  }

  // 2. pH (weight: 12)
  if (input.ph != null && input.ph !== '') {
    const phVal = parseFloat(input.ph);
    const phScore = rangeScore(phVal, crop.phRange[0], crop.phRange[1]);
    totalScore += phScore * WEIGHTS.ph;
    totalWeight += WEIGHTS.ph;
    if (phScore >= 0.8) {
      reasons.push(`Suitable pH (${phVal})`);
    } else if (phScore < 0.5) {
      warnings.push(`pH ${phVal} is outside ideal range (${crop.phRange[0]}-${crop.phRange[1]})`);
    }
  }

  // 3. NPK (weight: 12 total)
  const npkWeight = WEIGHTS.npk / 3;
  let npkProvided = false;
  ['nitrogen', 'phosphorus', 'potassium'].forEach((nutrient, i) => {
    const ranges = [crop.nRange, crop.pRange, crop.kRange];
    const labels = ['Nitrogen', 'Phosphorus', 'Potassium'];
    if (input[nutrient] != null && input[nutrient] !== '') {
      npkProvided = true;
      const val = parseFloat(input[nutrient]);
      const score = rangeScore(val, ranges[i][0], ranges[i][1]);
      totalScore += score * npkWeight;
      totalWeight += npkWeight;
      if (score >= 0.8) {
        reasons.push(`${labels[i]} level adequate`);
      } else if (score < 0.5) {
        warnings.push(`${labels[i]} (${val}) outside optimal range`);
      }
    }
  });

  // 4. WATER AVAILABILITY (weight: 18) — Critical factor
  const userWater = waterLevel(input.water);
  const cropWater = crop.waterNeed;
  const userWL = waterNeedLevel[userWater] || 2;
  const cropWL = waterNeedLevel[cropWater] || 2;

  let waterScore;
  if (userWL >= cropWL) {
    waterScore = 1.0; // Sufficient water
    reasons.push(`Water availability (${userWater}) meets ${cropWater} requirement`);
  } else if (userWL === cropWL - 1) {
    waterScore = 0.5; // Slightly insufficient
    warnings.push(`${cropWater} water needed but only ${userWater} available`);
  } else {
    waterScore = 0.15; // Very insufficient
    warnings.push(`Insufficient water: needs ${cropWater}, available ${userWater}`);
  }
  totalScore += waterScore * WEIGHTS.water;
  totalWeight += WEIGHTS.water;

  // 5. SEASON (weight: 15)
  const userSeason = normalizeSeason(input.season);
  if (userSeason) {
    const seasonMatch = crop.seasons.includes(userSeason) || crop.seasons.includes('Perennial');
    const seasonScore = seasonMatch ? 1.0 : 0.1;
    totalScore += seasonScore * WEIGHTS.season;
    totalWeight += WEIGHTS.season;
    if (seasonMatch) {
      reasons.push(`Suitable for ${userSeason} season`);
    } else {
      warnings.push(`Not typically grown in ${userSeason} season`);
    }
  }

  // 6. TEMPERATURE (weight: 8)
  if (input.minTemp != null && input.minTemp !== '' && input.maxTemp != null && input.maxTemp !== '') {
    const avgTemp = (parseFloat(input.minTemp) + parseFloat(input.maxTemp)) / 2;
    const tempScore = rangeScore(avgTemp, crop.temperatureRange[0], crop.temperatureRange[1]);
    totalScore += tempScore * WEIGHTS.temperature;
    totalWeight += WEIGHTS.temperature;
    if (tempScore >= 0.8) {
      reasons.push(`Temperature range suitable`);
    } else if (tempScore < 0.5) {
      warnings.push(`Temperature outside optimal range`);
    }
  }

  // 7. RAINFALL (weight: 5)
  if (input.rainfall != null && input.rainfall !== '') {
    const rfScore = rangeScore(parseFloat(input.rainfall), crop.rainfallRange[0], crop.rainfallRange[1]);
    totalScore += rfScore * WEIGHTS.rainfall;
    totalWeight += WEIGHTS.rainfall;
    if (rfScore >= 0.8) {
      reasons.push(`Rainfall suitable`);
    }
  }

  // 8. DRAINAGE (weight: 4)
  if (input.drainage) {
    const drainMap = { good: 'good', moderate: 'moderate', poor: 'poor' };
    const userDrain = drainMap[input.drainage.toLowerCase()] || 'good';
    const drainScore = userDrain === crop.drainagePreference ? 1.0 :
      (userDrain === 'moderate' ? 0.7 : 0.4);
    totalScore += drainScore * WEIGHTS.drainage;
    totalWeight += WEIGHTS.drainage;
    if (drainScore >= 0.8) {
      reasons.push(`Drainage matches crop needs`);
    }
  }

  // 9. SOIL MOISTURE (weight: 4)
  if (input.soilMoisture != null && input.soilMoisture !== '') {
    const moistScore = rangeScore(parseFloat(input.soilMoisture), crop.moistureRange[0], crop.moistureRange[1]);
    totalScore += moistScore * WEIGHTS.moisture;
    totalWeight += WEIGHTS.moisture;
    if (moistScore >= 0.8) {
      reasons.push(`Soil moisture level adequate`);
    } else if (moistScore < 0.5) {
      warnings.push(`Soil moisture outside optimal range`);
    }
  }

  // 10. CROP ROTATION (weight: 2)
  if (input.previousCrop) {
    const prevNorm = input.previousCrop.trim();
    const isAvoided = crop.rotationAvoid.some(a =>
      a.toLowerCase() === prevNorm.toLowerCase() || crop.name.toLowerCase() === prevNorm.toLowerCase()
    );
    const isBeneficial = crop.rotationBenefit.some(b =>
      b.toLowerCase() === prevNorm.toLowerCase()
    );

    let rotScore;
    if (isBeneficial) {
      rotScore = 1.0;
      reasons.push(`Good rotation after ${prevNorm}`);
    } else if (isAvoided) {
      rotScore = 0.2;
      warnings.push(`Avoid planting after ${prevNorm} (same family)`);
    } else {
      rotScore = 0.7;
    }
    totalScore += rotScore * WEIGHTS.rotation;
    totalWeight += WEIGHTS.rotation;
  }

  // Normalize to 0-100
  const finalScore = totalWeight > 0 ? Math.round((totalScore / totalWeight) * 100) : 50;

  return {
    crop: crop.name,
    cropTA: crop.nameTA,
    score: Math.min(100, Math.max(0, finalScore)),
    reasons,
    warnings,
    waterRequirement: crop.waterNeed,
    season: crop.seasons.join(', '),
    expectedYield: crop.expectedYield,
    growthDays: crop.growthDays,
    cropFamily: crop.cropFamily
  };
};

// ============================================================
// MAIN RECOMMENDATION FUNCTION
// ============================================================

/**
 * Normalize user input from either Basic or Detailed form into a
 * unified format that the scoring engine understands.
 * 
 * This same normalizer can accept data from ESP32 sensors later.
 */
export const normalizeInput = (formData, sensorData = null) => {
  const input = {
    soil: formData.soil || '',
    season: formData.season || '',
    water: formData.water ?? 'Medium',
    landSize: formData.landSize || '',
    previousCrop: formData.previousCrop || '',
    location: formData.location || '',
    // Detailed fields
    ph: formData.phLevel || formData.ph || null,
    nitrogen: formData.nitrogen || null,
    phosphorus: formData.phosphorus || null,
    potassium: formData.potassium || null,
    organicMatter: formData.organicMatter || null,
    soilMoisture: formData.soilMoisture || null,
    soilDepth: formData.soilDepth || null,
    drainage: formData.drainage || null,
    rainfall: formData.rainfall || null,
    minTemp: formData.minTemp || null,
    maxTemp: formData.maxTemp || null,
    irrigationType: formData.irrigationType || null,
    fertilizerUsed: formData.fertilizerUsed || null,
    cropHistory: formData.cropHistory || null,
  };

  // Overlay sensor data if provided (ESP32 / simulation)
  if (sensorData) {
    if (sensorData.soilMoisture != null) input.soilMoisture = sensorData.soilMoisture;
    if (sensorData.temperature != null) {
      // Use sensor temperature as both min and max if not already set
      if (!input.minTemp) input.minTemp = sensorData.temperature - 3;
      if (!input.maxTemp) input.maxTemp = sensorData.temperature + 3;
    }
    if (sensorData.nitrogen != null) input.nitrogen = sensorData.nitrogen;
    if (sensorData.phosphorus != null) input.phosphorus = sensorData.phosphorus;
    if (sensorData.potassium != null) input.potassium = sensorData.potassium;
    if (sensorData.ph != null) input.ph = sensorData.ph;
    if (sensorData.waterLevel != null) {
      // Map water level percentage to High/Medium/Low
      if (sensorData.waterLevel > 60) input.water = 'High';
      else if (sensorData.waterLevel > 30) input.water = 'Medium';
      else input.water = 'Low';
    }
  }

  return input;
};

/**
 * Get crop recommendations based on normalized input.
 * Returns an array of top 5 crops sorted by suitability score.
 * 
 * This function is 100% OFFLINE — no network calls.
 */
export const getRecommendations = (formData, sensorData = null) => {
  const input = normalizeInput(formData, sensorData);

  // Score all crops
  const scored = CROP_DATABASE.map(crop => scoreCrop(crop, input));

  // Sort by score descending
  scored.sort((a, b) => b.score - a.score);

  // Return top 5
  return scored.slice(0, 5);
};

// ============================================================
// VALIDATION
// ============================================================

/**
 * Validate form input. Returns { valid: boolean, errors: { field: message } }
 */
export const validateInput = (formData, formType) => {
  const errors = {};

  // Required for both forms
  if (!formData.soil || !formData.soil.trim()) {
    errors.soil = 'Soil type is required';
  }
  if (!formData.season || !formData.season.trim()) {
    errors.season = 'Season is required';
  }

  // pH validation (Detailed form)
  if (formType === 'detailed' && formData.phLevel) {
    const ph = parseFloat(formData.phLevel);
    if (isNaN(ph) || ph < 0 || ph > 14) {
      errors.phLevel = 'pH must be between 0 and 14';
    }
  }

  // Soil moisture validation
  if (formData.soilMoisture) {
    const m = parseFloat(formData.soilMoisture);
    if (isNaN(m) || m < 0 || m > 100) {
      errors.soilMoisture = 'Soil moisture must be 0-100%';
    }
  }

  // NPK validation
  ['nitrogen', 'phosphorus', 'potassium'].forEach(field => {
    if (formData[field]) {
      const val = parseFloat(formData[field]);
      if (isNaN(val) || val < 0) {
        errors[field] = `${field.charAt(0).toUpperCase() + field.slice(1)} must be a non-negative number`;
      }
    }
  });

  // Organic matter
  if (formData.organicMatter) {
    const om = parseFloat(formData.organicMatter);
    if (isNaN(om) || om < 0 || om > 100) {
      errors.organicMatter = 'Organic matter must be 0-100%';
    }
  }

  // Rainfall
  if (formData.rainfall) {
    const rf = parseFloat(formData.rainfall);
    if (isNaN(rf) || rf < 0) {
      errors.rainfall = 'Rainfall must be non-negative';
    }
  }

  // Land size
  if (formData.landSize) {
    const ls = parseFloat(formData.landSize);
    if (isNaN(ls) || ls <= 0) {
      errors.landSize = 'Land size must be greater than 0';
    }
  }

  // Temperature
  if (formData.minTemp && formData.maxTemp) {
    const min = parseFloat(formData.minTemp);
    const max = parseFloat(formData.maxTemp);
    if (!isNaN(min) && !isNaN(max) && min > max) {
      errors.minTemp = 'Min temperature cannot exceed max temperature';
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors
  };
};

// Export for testing/reference
export { CROP_DATABASE };
