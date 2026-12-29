const core = require('../../mobile app/services/cropSuitabilityCore');

module.exports = {
  knowledgeBase: core.knowledgeBase,
  CROP_ALIASES: core.CROP_ALIASES,
  TRACKED_EVIDENCE_FIELDS: core.TRACKED_EVIDENCE_FIELDS,
  getAllCrops: core.getAllCrops,
  getCropById: core.getCropById,
  getCropByAlias: core.getCropByAlias,
  getCropVarieties: core.getCropVarieties,
  getCropSeason: core.getCropSeason,
  getCropEvidence: core.getCropEvidence,
  getCropRequirements: core.getCropRequirements,
  getKnowledgeCoverage: core.getKnowledgeCoverage,
  validateKnowledgeBase: core.validateKnowledgeBase,
};
