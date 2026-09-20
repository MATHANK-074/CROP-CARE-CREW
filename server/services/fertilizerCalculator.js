// server/services/fertilizerCalculator.js
const fs = require('fs');
const path = require('path');

let products = [];

function loadFertilizerProducts() {
  if (products.length > 0) return products;
  const pPath = path.join(__dirname, '../data/fertilizerProducts.json');
  try {
    if (fs.existsSync(pPath)) {
      products = JSON.parse(fs.readFileSync(pPath, 'utf8'));
    }
  } catch (e) {
    console.error('Failed to load fertilizerProducts.json:', e.message);
    products = [];
  }
  return products;
}

/**
 * Production-Grade Dynamic Fertilizer Calculator
 * 
 * Takes STCR per-hectare nutrient requirements (N, P2O5, K2O kg/ha) and farm area (ha).
 * Dynamically computes fertilizer product application rates (kg/ha) and field total quantities (kg)
 * using actual fertilizer product analysis (DAP = 18% N, 46% P2O5; Urea = 46% N; MOP = 60% K2O).
 * 
 * STEP 1: DAP rate (kg/ha) = reqP2O5 / 0.46
 * STEP 2: N supplied by DAP = DAP rate * 0.18
 * STEP 3: Remaining N (kg/ha) = reqN - N from DAP (DAP N subtracted before Urea calculation)
 * STEP 4: Urea rate (kg/ha) = Remaining N / 0.46
 * STEP 5: MOP rate (kg/ha) = reqK2O / 0.60
 * STEP 6: Field total quantities = rate (kg/ha) * area (ha)
 * STEP 7: Re-verify nutrient supply & generate full reconciliation audit trace.
 */
function calculateFertilizerCombination(requiredNutrients = {}, farmAreaHa = 1) {
  const areaHa = Math.max(0, Number(farmAreaHa || 1));

  const reqN = Math.max(0, Number(requiredNutrients.N || requiredNutrients.N_kg_ha || 0));
  const reqP2O5 = Math.max(0, Number(requiredNutrients.P2O5 || requiredNutrients.P2O5_kg_ha || 0));
  const reqK2O = Math.max(0, Number(requiredNutrients.K2O || requiredNutrients.K2O_kg_ha || 0));

  // Dynamic Product Analysis Lookup from fertilizerProducts.json
  const prods = loadFertilizerProducts();
  const dapProd = prods.find(p => p.id === 'DAP');
  const ureaProd = prods.find(p => p.id === 'UREA');
  const mopProd = prods.find(p => p.id === 'MOP');

  const dapP2O5Frac = (dapProd?.analysis?.P2O5 || 46) / 100;
  const dapNFrac = (dapProd?.analysis?.N || 18) / 100;
  const ureaNFrac = (ureaProd?.analysis?.N || 46) / 100;
  const mopK2OFrac = (mopProd?.analysis?.K2O || 60) / 100;

  // STEP 1: Calculate DAP for P2O5 requirement
  const dapRateKgHa = reqP2O5 > 0 ? (reqP2O5 / dapP2O5Frac) : 0;

  // STEP 2: N supplied by DAP
  const nFromDap = dapRateKgHa * dapNFrac;
  const p2o5FromDap = dapRateKgHa * dapP2O5Frac;

  // STEP 3: Subtract DAP N before calculating Urea requirement (Zero double counting)
  const remainingN = Math.max(0, reqN - nFromDap);

  // STEP 4: Calculate Urea for remaining N requirement
  const ureaRateKgHa = remainingN > 0 ? (remainingN / ureaNFrac) : 0;
  const nFromUrea = ureaRateKgHa * ureaNFrac;

  // STEP 5: Calculate MOP for K2O requirement
  const mopRateKgHa = reqK2O > 0 ? (reqK2O / mopK2OFrac) : 0;
  const k2oFromMop = mopRateKgHa * mopK2OFrac;

  // Total Supplied Nutrients per hectare
  const suppliedN = nFromDap + nFromUrea;
  const suppliedP2O5 = p2o5FromDap;
  const suppliedK2O = k2oFromMop;

  // STEP 6: Total Field Quantities = rateKgPerHa * areaHa
  const dapFieldKg = dapRateKgHa * areaHa;
  const ureaFieldKg = ureaRateKgHa * areaHa;
  const mopFieldKg = mopRateKgHa * areaHa;

  // Estimated Prices in INR (₹)
  // Urea: ~₹6.0/kg | DAP: ~₹27.0/kg | MOP: ~₹34.0/kg
  const dapPricePerKg = 27.0;
  const ureaPricePerKg = 6.0;
  const mopPricePerKg = 34.0;

  const dapCostInr = Math.round(dapFieldKg * dapPricePerKg);
  const ureaCostInr = Math.round(ureaFieldKg * ureaPricePerKg);
  const mopCostInr = Math.round(mopFieldKg * mopPricePerKg);
  const totalCostInr = dapCostInr + ureaCostInr + mopCostInr;

  // Validation Check: verify supplied nutrients satisfy requirements within 0.1 kg tolerance
  const nSatisfied = suppliedN >= (reqN - 0.1);
  const p2o5Satisfied = suppliedP2O5 >= (reqP2O5 - 0.1);
  const k2oSatisfied = suppliedK2O >= (reqK2O - 0.1);

  const fertilizerProducts = [
    {
      id: 'DAP',
      name: 'Di-Ammonium Phosphate (DAP)',
      rateKgPerHa: Math.round(dapRateKgHa * 10) / 10,
      quantity_kg_ha: Math.round(dapRateKgHa * 10) / 10,
      fieldQuantityKg: Math.round(dapFieldKg * 10) / 10,
      estimatedCostInr: dapCostInr,
      suppliedNutrients: { N: Math.round(nFromDap * 10) / 10, P2O5: Math.round(p2o5FromDap * 10) / 10, K2O: 0 },
      purpose: p2o5Satisfied ? 'Supplies full Phosphorus and partial Nitrogen' : 'Supplies partial Phosphorus'
    },
    {
      id: 'UREA',
      name: 'Urea',
      rateKgPerHa: Math.round(ureaRateKgHa * 10) / 10,
      quantity_kg_ha: Math.round(ureaRateKgHa * 10) / 10,
      fieldQuantityKg: Math.round(ureaFieldKg * 10) / 10,
      estimatedCostInr: ureaCostInr,
      suppliedNutrients: { N: Math.round(nFromUrea * 10) / 10, P2O5: 0, K2O: 0 },
      purpose: nSatisfied ? 'Supplies remaining Nitrogen balance' : 'Supplies partial Nitrogen'
    },
    {
      id: 'MOP',
      name: 'Muriate of Potash (MOP)',
      rateKgPerHa: Math.round(mopRateKgHa * 10) / 10,
      quantity_kg_ha: Math.round(mopRateKgHa * 10) / 10,
      fieldQuantityKg: Math.round(mopFieldKg * 10) / 10,
      estimatedCostInr: mopCostInr,
      suppliedNutrients: { N: 0, P2O5: 0, K2O: Math.round(k2oFromMop * 10) / 10 },
      purpose: k2oSatisfied ? 'Supplies full Potassium' : 'Supplies partial Potassium'
    }
  ];

  return {
    fertilizerProducts,
    totalEstimatedCostInr: totalCostInr,
    currency: 'INR',
    nutrientBalance: {
      required: { N: Math.round(reqN * 10) / 10, P2O5: Math.round(reqP2O5 * 10) / 10, K2O: Math.round(reqK2O * 10) / 10 },
      supplied: {
        N: Math.round(suppliedN * 10) / 10,
        P2O5: Math.round(suppliedP2O5 * 10) / 10,
        K2O: Math.round(suppliedK2O * 10) / 10
      },
      remaining: {
        N: Math.max(0, Math.round((reqN - suppliedN) * 10) / 10),
        P2O5: Math.max(0, Math.round((reqP2O5 - suppliedP2O5) * 10) / 10),
        K2O: Math.max(0, Math.round((reqK2O - suppliedK2O) * 10) / 10)
      }
    },
    reconciliation: {
      nutrientRequirement: { N: Math.round(reqN * 10) / 10, P2O5: Math.round(reqP2O5 * 10) / 10, K2O: Math.round(reqK2O * 10) / 10 },
      suppliedNutrients: { N: Math.round(suppliedN * 10) / 10, P2O5: Math.round(suppliedP2O5 * 10) / 10, K2O: Math.round(suppliedK2O * 10) / 10 },
      nSatisfied,
      p2o5Satisfied,
      k2oSatisfied,
      fullySatisfied: nSatisfied && p2o5Satisfied && k2oSatisfied
    },
    explanation: `DAP supplies ${Math.round(p2o5FromDap * 10) / 10} kg P2O5 and ${Math.round(nFromDap * 10) / 10} kg N. Urea supplies remaining ${Math.round(nFromUrea * 10) / 10} kg N. MOP supplies ${Math.round(k2oFromMop * 10) / 10} kg K2O.`
  };
}

module.exports = {
  calculateFertilizerCombination,
  loadFertilizerProducts
};
