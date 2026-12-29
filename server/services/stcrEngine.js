// Only reviewed catalog data can define equations. No request-supplied rules.
const catalog = require('../data/stcrRules.json');
const loadSTCRRules = () => structuredClone(catalog);
const key = value => typeof value === 'string' ? value.trim().toLowerCase() : '';
const valid = value => Number.isFinite(value) && value >= 0;
const blocked = (status, message) => ({ success: false, planAvailable: false, status, code: status, message });
const invalid = () => blocked('INVALID_INPUT', 'Check numeric values, target range and measurement units.');
const unverified = () => blocked('UNVERIFIED_EQUATION', 'No verified equation for this crop and soil. No dose calculated.');
const review = () => blocked('EXPERT_REVIEW_REQUIRED', 'An agricultural expert must confirm the lab methods, farmyard manure inputs and local applicability. No dose calculated.');

function normalizeYield(value, from, to) {
  if (!valid(value) || value === 0 || ![from, to].every(u => ['q/ha', 't/ha'].includes(u))) return null;
  const result = from === to ? value : from === 't/ha' ? value * 10 : value / 10;
  return Number.isFinite(result) && result > 0 ? result : null;
}

function calculateSTCR(p = {}) {
  if (!p || typeof p !== 'object') return invalid();
  const cropRules = catalog.filter(r => key(r.crop) === key(p.crop));
  if (!cropRules.length) return blocked('UNSUPPORTED_CROP', 'No STCR rule for this crop.');
  const matches = cropRules.filter(r => key(r.productionSystem) === key(p.productionSystem ?? p.irrigation)
    && key(r.soilSeries) === key(p.soilSeries ?? p.soilType) && key(r.region) === key(p.region));
  if (matches.length !== 1) return blocked('UNSUPPORTED_SOIL_CONTEXT', 'Check the soil series, production system and region.');
  const [rule] = matches;
  const soil = [p.soilN, p.soilP, p.soilK];
  const manure = [p.organicN, p.organicP, p.organicK];
  if (soil.some(x => x == null || x === '')) return blocked('INSUFFICIENT_SOIL_DATA', 'Laboratory N, P and K measurements are required.');
  const target = p.yieldTarget ?? p.targetYield;
  if (!soil.every(valid) || manure.some(x => x != null && !valid(x))
      || !normalizeYield(target, p.targetYieldUnit, p.targetYieldUnit)
      || (p.soilUnit != null && p.soilUnit !== 'kg/ha')) return invalid();

  // Never infer a target unit for an unverified equation from its legacy label.
  if (rule.evidenceStatus !== 'COEFFICIENTS_CONFIRMED' || !rule.source?.url || !rule.source.section) return unverified();
  if (!rule.id || !rule.formulaVersion || !rule.limitations || rule.inputUnits?.T !== rule.targetYieldUnit ||
      !['SN','SP','SK','ON','OP','OK'].every(k => rule.inputUnits[k] === 'kg/ha')) return unverified();
  const T = normalizeYield(target, p.targetYieldUnit, rule.targetYieldUnit);
  const range = rule.targetRange;
  if (!range || !valid(range.min) || !valid(range.max)) return unverified();
  if (!T || T < range.min || T > range.max) return invalid();
  if (p.soilSource !== 'LABORATORY_TEST' || p.soilUnit !== 'kg/ha') {
    return blocked('INSUFFICIENT_SOIL_DATA', 'A laboratory report with N, P and K in kg/ha is required.');
  }

  // S1 has no approved production context. A catalog flag alone cannot authorize a dose.
  if (rule.validated !== true || rule.productionApproved !== true || !Array.isArray(rule.approvedDistricts)
      || !p.district || !rule.approvedDistricts.includes(p.district) || rule.soilMethods?.length !== 3
      || !rule.soilMethods?.every((method, i) => method === p.soilMethods?.[i])
      || !manure.every(valid) || p.organicUnit !== 'kg/ha' || p.organicSource !== 'FYM') return review();

  const inputsUsed = { T, SN: soil[0], SP: soil[1], SK: soil[2], ON: manure[0], OP: manure[1], OK: manure[2] };
  const formulaUsed = {};
  const nutrientRequirement = {};
  for (const [output, s, o] of [['N','SN','ON'], ['P2O5','SP','OP'], ['K2O','SK','OK']]) {
    const terms = rule.coefficients?.[output];
    if (!Array.isArray(terms) || terms.length !== 3 || !terms.every(valid)) return unverified();
    const [a,b,c] = terms;
    const value = a * T - b * inputsUsed[s] - c * inputsUsed[o];
    if (!valid(value)) return review();
    formulaUsed[output] = a + '*T - ' + b + '*' + s + ' - ' + c + '*' + o;
    nutrientRequirement[output + '_kg_ha'] = value;
  }
  return {
    success: true, status: 'VERIFIED_PLAN_AVAILABLE', planAvailable: true,
    ruleId: rule.id, formulaVersion: rule.formulaVersion, crop: rule.crop,
    soilSeries: rule.soilSeries, productionSystem: rule.productionSystem, region: rule.region,
    district: p.district, soilMethods: rule.soilMethods, organicSource: p.organicSource,
    sourceReferences: [rule.source], formulaUsed, inputsUsed, inputUnits: rule.inputUnits,
    outputUnit: 'kg/ha', nutrientRequirement, verificationStatus: rule.evidenceStatus,
    limitations: rule.limitations, targetRange: range
  };
}

module.exports = { calculateSTCR, loadSTCRRules, normalizeYield };
