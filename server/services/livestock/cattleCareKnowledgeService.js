const fs = require('fs');
const path = require('path');
const { FEED_PROFILES } = require('./cattleClassificationService');

const DEFAULT_CARE_KNOWLEDGE_PATH = path.resolve(
  __dirname,
  '../../data/livestock/cattle_care_knowledge_v1.json'
);

const VALID_PROFILES = new Set(Object.values(FEED_PROFILES));
const ALLOWED_CATEGORIES = new Set([
  'feeding_and_nutrition',
  'water_and_hydration',
  'milk_production',
  'health_and_hygiene',
  'growth_and_reproduction',
  'veterinary_care',
]);
const ALLOWED_ROUTINE_TYPES = new Set([
  'daily_care_check',
  'farmer_configured_recurring',
  'event_triggered_review',
  'veterinary_confirmed_reminder',
  'manual_activity',
]);

function loadCattleCareKnowledge(filePath = DEFAULT_CARE_KNOWLEDGE_PATH) {
  if (!fs.existsSync(filePath)) {
    const err = new Error(`Cattle care knowledge file not found at ${filePath}`);
    err.code = 'CARE_KNOWLEDGE_MISSING';
    throw err;
  }
  const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  return validateCareTemplates(parsed);
}

function validateCareTemplates(knowledge) {
  if (!knowledge || typeof knowledge !== 'object' || !Array.isArray(knowledge.templates)) {
    const err = new Error('Invalid cattle care knowledge structure: templates array is required.');
    err.code = 'INVALID_CARE_KNOWLEDGE';
    throw err;
  }

  const seenIds = new Set();
  const sources = knowledge.sources || {};

  for (const tpl of knowledge.templates) {
    const id = String(tpl?.templateId || '').trim();
    if (!id) {
      const err = new Error('Care template missing templateId.');
      err.code = 'MISSING_TEMPLATE_ID';
      throw err;
    }
    if (seenIds.has(id)) {
      const err = new Error(`Duplicate care template ID: ${id}`);
      err.code = 'DUPLICATE_TEMPLATE_ID';
      throw err;
    }
    seenIds.add(id);

    if (!ALLOWED_CATEGORIES.has(tpl.activityCategory)) {
      const err = new Error(`Invalid activityCategory '${tpl.activityCategory}' on ${id}`);
      err.code = 'INVALID_CARE_CATEGORY';
      throw err;
    }
    if (!ALLOWED_ROUTINE_TYPES.has(tpl.routineType)) {
      const err = new Error(`Invalid routineType '${tpl.routineType}' on ${id}`);
      err.code = 'INVALID_ROUTINE_TYPE';
      throw err;
    }
    if (!tpl?.title?.en || !tpl?.title?.ta || !tpl?.description?.en || !tpl?.description?.ta) {
      const err = new Error(`Missing English/Tamil title or description on ${id}`);
      err.code = 'MISSING_LOCALIZED_CONTENT';
      throw err;
    }

    const profiles = Array.isArray(tpl.applicableProfiles) ? tpl.applicableProfiles : [];
    if (profiles.length === 0) {
      const err = new Error(`Template ${id} has no applicableProfiles.`);
      err.code = 'MISSING_PROFILE_REFERENCE';
      throw err;
    }
    for (const p of profiles) {
      if (!VALID_PROFILES.has(p)) {
        const err = new Error(`Invalid F2 profile reference '${p}' in template ${id}`);
        err.code = 'INVALID_PROFILE_REFERENCE';
        throw err;
      }
    }

    for (const srcId of tpl.sourceIds || []) {
      if (!sources[srcId]) {
        const err = new Error(`Unknown sourceId '${srcId}' in template ${id}`);
        err.code = 'UNKNOWN_SOURCE_REFERENCE';
        throw err;
      }
    }

    if (tpl.automationEligible === true && tpl.validationStatus !== 'low_risk_daily_observation') {
      const err = new Error(
        `Template ${id} cannot be automationEligible when validationStatus is '${tpl.validationStatus}'`
      );
      err.code = 'UNVERIFIED_AUTOMATION_FORBIDDEN';
      throw err;
    }
  }

  return {
    valid: true,
    version: String(knowledge.version || '1.0.0-prototype'),
    region: String(knowledge.region || 'Tamil Nadu, India'),
    supportedProfiles: Array.from(VALID_PROFILES),
    careCategories: Array.from(ALLOWED_CATEGORIES),
    sources,
    templates: knowledge.templates,
  };
}

function matchesConditions(template, animalContext = {}) {
  const ex = template.exclusionConditions || {};
  if (Array.isArray(ex.sex) && animalContext.sex && ex.sex.includes(animalContext.sex)) {
    return false;
  }
  if (
    Array.isArray(ex.lactationStatus) &&
    animalContext.lactationStatus &&
    ex.lactationStatus.includes(animalContext.lactationStatus)
  ) {
    return false;
  }
  if (
    Array.isArray(ex.lifeStages) &&
    animalContext.lifeStage &&
    ex.lifeStages.includes(animalContext.lifeStage)
  ) {
    return false;
  }
  return true;
}

function getCareTemplatesByProfile(profileOrProfiles, animalContext = {}, knowledgeData = null) {
  const kb = knowledgeData ? validateCareTemplates(knowledgeData) : loadCattleCareKnowledge();
  const profiles = Array.isArray(profileOrProfiles)
    ? profileOrProfiles
    : [profileOrProfiles];

  for (const p of profiles) {
    if (!VALID_PROFILES.has(p)) {
      const err = new Error(`Invalid profile '${p}'`);
      err.code = 'INVALID_PROFILE_REFERENCE';
      throw err;
    }
  }

  const seen = new Set();
  const matched = [];
  for (const tpl of kb.templates) {
    if (seen.has(tpl.templateId)) continue;
    const hasProfile = tpl.applicableProfiles.some((p) => profiles.includes(p));
    if (!hasProfile) continue;
    if (!matchesConditions(tpl, animalContext)) continue;
    seen.add(tpl.templateId);
    matched.push(tpl);
  }
  return matched;
}

function getCareTemplateById(templateId, knowledgeData = null) {
  const kb = knowledgeData ? validateCareTemplates(knowledgeData) : loadCattleCareKnowledge();
  return kb.templates.find((t) => t.templateId === templateId) || null;
}

function getApplicableCareCategories(profileOrProfiles, animalContext = {}, knowledgeData = null) {
  const templates = getCareTemplatesByProfile(profileOrProfiles, animalContext, knowledgeData);
  return Array.from(new Set(templates.map((t) => t.activityCategory)));
}

function getRequiredAnimalInputs(profileOrProfiles, knowledgeData = null) {
  const templates = getCareTemplatesByProfile(profileOrProfiles, {}, knowledgeData);
  const reqs = new Set();
  for (const tpl of templates) {
    for (const r of tpl.requiredAnimalInputs || []) {
      reqs.add(r);
    }
  }
  return Array.from(reqs);
}

function getAutomationEligibleTemplates(profileOrProfiles, animalContext = {}, knowledgeData = null) {
  const templates = getCareTemplatesByProfile(profileOrProfiles, animalContext, knowledgeData);
  return templates.filter(
    (t) => t.automationEligible === true && t.validationStatus === 'low_risk_daily_observation'
  );
}

module.exports = {
  DEFAULT_CARE_KNOWLEDGE_PATH,
  VALID_PROFILES,
  ALLOWED_CATEGORIES,
  ALLOWED_ROUTINE_TYPES,
  loadCattleCareKnowledge,
  validateCareTemplates,
  getCareTemplatesByProfile,
  getCareTemplateById,
  getApplicableCareCategories,
  getRequiredAnimalInputs,
  getAutomationEligibleTemplates,
};
