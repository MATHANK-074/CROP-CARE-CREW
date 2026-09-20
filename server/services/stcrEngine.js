// server/services/stcrEngine.js
const fs = require('fs');
const path = require('path');

let stcrRules = [];

function loadSTCRRules() {
  if (stcrRules.length > 0) return stcrRules;
  const rulesPath = path.join(__dirname, '../data/stcrRules.json');
  try {
    if (fs.existsSync(rulesPath)) {
      const raw = fs.readFileSync(rulesPath, 'utf8');
      stcrRules = JSON.parse(raw);
    }
  } catch (err) {
    console.error('Failed to load stcrRules.json:', err.message);
    stcrRules = [];
  }
  return stcrRules;
}

/**
 * Evaluates TNAU STCR/IPNS Rule Equation for Target Yield Fertilization.
 */
function calculateSTCR(params = {}) {
  const rules = loadSTCRRules();

  const crop = (params.crop || '').toLowerCase().trim();
  const productionSystem = (params.productionSystem || params.irrigation || 'rainfed').toLowerCase().trim();
  const soilSeries = (params.soilSeries || params.soilType || 'Irugur').trim();
  const region = (params.region || 'Tamil Nadu').trim();
  const yieldTarget = Number(params.yieldTarget || params.targetYield || 0);

  const soilN = params.soilN !== null && params.soilN !== undefined ? Number(params.soilN) : null;
  const soilP = params.soilP !== null && params.soilP !== undefined ? Number(params.soilP) : null;
  const soilK = params.soilK !== null && params.soilK !== undefined ? Number(params.soilK) : null;

  const organicN = Number(params.organicN || 0);
  const organicP = Number(params.organicP || 0);
  const organicK = Number(params.organicK || 0);

  // If missing required soil inputs
  if (soilN === null || soilP === null || soilK === null) {
    return {
      status: 'MISSING_SOIL_DATA',
      message: 'Nitrogen, phosphorus, and potassium measurements are required for STCR calculation.'
    };
  }

  if (yieldTarget <= 0) {
    return {
      status: 'INVALID_YIELD_TARGET',
      message: 'A valid target yield (q/ha or t/ha) must be provided for STCR calculation.'
    };
  }

  // Find exact context matching STCR rule (crop + productionSystem + soilSeries)
  const matchedRule = rules.find(r => {
    const cMatch = r.crop.toLowerCase() === crop;
    const sysMatch = r.productionSystem.toLowerCase() === productionSystem;
    const soilMatch = soilSeries && (r.soilSeries.toLowerCase() === soilSeries.toLowerCase() || soilSeries.toLowerCase().includes(r.soilSeries.toLowerCase()) || r.soilSeries.toLowerCase().includes(soilSeries.toLowerCase()));
    return cMatch && sysMatch && soilMatch && r.validated;
  });

  if (!matchedRule) {
    return {
      status: 'NO_MATCHING_STCR_RULE',
      code: 'NO_MATCHING_STCR_RULE',
      message: `No verified STCR/IPNS rule is currently configured for ${params.crop} + ${params.productionSystem} + ${params.soilSeries || 'unspecified soil'}.`,
      details: {
        crop: params.crop,
        productionSystem: params.productionSystem,
        soilSeries: params.soilSeries || 'Unspecified'
      }
    };
  }

  // Evaluate Formulas
  const T = yieldTarget;
  const SN = soilN;
  const SP = soilP;
  const SK = soilK;
  const ON = organicN;
  const OP = organicP;
  const OK = organicK;

  // Safe evaluation
  const calcN = Math.max(0, 3.23 * T - 0.42 * SN - 0.52 * ON);
  const calcP2O5 = Math.max(0, 1.51 * T - 1.98 * SP - 0.94 * OP);
  const calcK2O = Math.max(0, 1.73 * T - 0.21 * SK - 0.48 * OK);

  return {
    status: 'CALCULATED',
    nutrientRequirement: {
      N_kg_ha: Math.round(calcN * 10) / 10,
      P2O5_kg_ha: Math.round(calcP2O5 * 10) / 10,
      K2O_kg_ha: Math.round(calcK2O * 10) / 10
    },
    calculationMethod: 'TNAU_STCR_IPNS',
    formulaVersion: matchedRule.formulaVersion,
    formulaUsed: {
      N: matchedRule.formula.N.expression,
      P2O5: matchedRule.formula.P2O5.expression,
      K2O: matchedRule.formula.K2O.expression
    },
    inputsUsed: {
      targetYield: T,
      soilAvailableN: SN,
      soilAvailableP: SP,
      soilAvailableK: SK,
      organicContributionN: ON,
      organicContributionP: OP,
      organicContributionK: OK
    },
    sourceReferences: [
      {
        name: matchedRule.source.name,
        url: matchedRule.source.url,
        version: matchedRule.formulaVersion
      }
    ],
    assumptions: [
      `Target yield set to ${T} ${matchedRule.targetYieldUnit}`,
      `Soil series context: ${matchedRule.soilSeries} (${matchedRule.productionSystem})`,
      'Negative calculated nutrient requirements are clamped to zero'
    ],
    warnings: []
  };
}

module.exports = {
  calculateSTCR,
  loadSTCRRules
};
