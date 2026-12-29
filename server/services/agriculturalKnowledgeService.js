const fs = require('fs');
const path = require('path');

const KB_DIR = path.resolve(__dirname, '../../models/agricultural_intelligence/knowledge_base');

let _cache = null;

function readJson(filename) {
  const fullPath = path.join(KB_DIR, filename);
  return JSON.parse(fs.readFileSync(fullPath, 'utf8'));
}

function getKnowledgeBase(forceReload = false) {
  if (_cache && !forceReload) return _cache;
  _cache = {
    sources: readJson('source_registry.json'),
    parameters: readJson('soil_parameters.json'),
    ratingRules: readJson('soil_rating_rules.json'),
    advisories: readJson('soil_improvement_advisories.json'),
    fertilizerGuidance: readJson('fertilizer_guidance.json'),
    stcrRegistry: readJson('stcr_equation_registry.json'),
  };
  return _cache;
}

function getSourceById(sourceId) {
  const kb = getKnowledgeBase();
  return (kb.sources.sources || []).find((s) => s.id === sourceId) || null;
}

module.exports = {
  KB_DIR,
  getKnowledgeBase,
  getSourceById,
};

