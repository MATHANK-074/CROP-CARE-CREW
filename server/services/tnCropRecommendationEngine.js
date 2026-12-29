const core = require('../../mobile app/services/cropSuitabilityCore');
const serverScoringConfig = require('../config/cropSuitabilityScoringConfig.json');

function recommendCrops(params) {
  return core.evaluateCropSuitability({
    ...params,
    scoringConfigOverride: params?.scoringConfigOverride || serverScoringConfig,
  });
}

module.exports = {
  recommendCrops,
  getZoneForDistrict: core.getZoneForDistrict,
  normalizeDistrictName: core.normalizeDistrictName,
  resolveDistrict: core.resolveDistrict,
  crops: core.crops,
  KNOWLEDGE_BASE_VERSION: core.KNOWLEDGE_BASE_VERSION,
};
