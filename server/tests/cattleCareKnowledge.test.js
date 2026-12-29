const test = require('node:test');
const assert = require('node:assert/strict');

const { loadFeedCatalogue } = require('../services/livestock/feedCatalogueService');
const { FEED_PROFILES } = require('../services/livestock/cattleClassificationService');
const {
  loadCattleCareKnowledge,
  validateCareTemplates,
  getCareTemplatesByProfile,
  getCareTemplateById,
  getApplicableCareCategories,
  getRequiredAnimalInputs,
  getAutomationEligibleTemplates,
} = require('../services/livestock/cattleCareKnowledgeService');

test('1-2. Existing F1 feed catalogue remains valid and all 11 F2 profiles are supported', () => {
  const feedCat = loadFeedCatalogue();
  assert.equal(feedCat.valid, true);
  assert.equal(feedCat.feeds.length, 30);

  const kb = loadCattleCareKnowledge();
  assert.equal(kb.valid, true);
  assert.ok(kb.templates.length >= 20);

  for (const profile of Object.values(FEED_PROFILES)) {
    const tpls = getCareTemplatesByProfile(profile);
    assert.ok(tpls.length > 0, `Expected care templates for ${profile}`);
  }
});

test('3-4 & 12. Unique template IDs, invalid profile rejection, and unverified automation forbidden', () => {
  const kb = loadCattleCareKnowledge();
  const ids = kb.templates.map((t) => t.templateId);
  assert.equal(ids.length, new Set(ids).size);

  assert.throws(
    () =>
      validateCareTemplates({
        templates: [kb.templates[0], kb.templates[0]],
        sources: kb.sources,
      }),
    (err) => err.code === 'DUPLICATE_TEMPLATE_ID'
  );

  assert.throws(
    () =>
      validateCareTemplates({
        templates: [{ ...kb.templates[0], templateId: 'bad_prof', applicableProfiles: ['NON_EXISTENT_PROFILE'] }],
        sources: kb.sources,
      }),
    (err) => err.code === 'INVALID_PROFILE_REFERENCE'
  );

  assert.throws(
    () =>
      validateCareTemplates({
        templates: [
          {
            ...kb.templates[0],
            templateId: 'bad_auto',
            validationStatus: 'unverified_review_only',
            automationEligible: true,
          },
        ],
        sources: kb.sources,
      }),
    (err) => err.code === 'UNVERIFIED_AUTOMATION_FORBIDDEN'
  );
});

test('5-10. Newborn, adult, lactating, dry, male, and combined pregnant+lactating rules', () => {
  const newborn = getCareTemplatesByProfile('NEWBORN_CALF', { lifeStage: 'newborn_calf' });
  assert.ok(newborn.some((t) => t.templateId === 'care_calf_feeding_assessment'));
  assert.ok(newborn.some((t) => t.templateId === 'care_bedding_cleanliness'));
  const colostrum = getCareTemplateById('care_newborn_colostrum_review');
  assert.equal(colostrum.automationEligible, false);

  const lactating = getCareTemplatesByProfile('LACTATING_COW', {
    lifeStage: 'adult',
    sex: 'female',
    lactationStatus: 'lactating',
  });
  assert.ok(lactating.some((t) => t.activityCategory === 'milk_production'));
  assert.ok(lactating.some((t) => t.templateId === 'care_adult_feeding_routine'));

  const dry = getCareTemplatesByProfile('DRY_COW', {
    lifeStage: 'adult',
    sex: 'female',
    lactationStatus: 'dry_period',
  });
  assert.equal(dry.some((t) => t.activityCategory === 'milk_production'), false);

  for (const maleProf of ['MALE_MAINTENANCE', 'BREEDING_BULL', 'WORKING_BULLOCK']) {
    const maleTpls = getCareTemplatesByProfile(maleProf, { lifeStage: 'adult', sex: 'male' });
    assert.equal(maleTpls.some((t) => t.activityCategory === 'milk_production'), false);
    assert.equal(maleTpls.some((t) => t.templateId === 'care_pregnancy_observation'), false);
    assert.equal(maleTpls.some((t) => t.templateId === 'care_calving_preparation_review'), false);
  }

  const combined = getCareTemplatesByProfile(['LACTATING_COW', 'PREGNANT_COW'], {
    lifeStage: 'adult',
    sex: 'female',
    lactationStatus: 'lactating',
  });
  const combinedIds = combined.map((t) => t.templateId);
  assert.equal(combinedIds.length, new Set(combinedIds).size);
  assert.ok(combinedIds.includes('care_morning_milk_recording'));
  assert.ok(combinedIds.includes('care_pregnancy_observation'));
});

test('11-13. Insufficient data, automation eligibility, categories, required inputs, and EN/TA content', () => {
  const ins = getCareTemplatesByProfile('INSUFFICIENT_DATA');
  assert.equal(ins.length, 1);
  assert.equal(ins[0].templateId, 'care_complete_animal_profile');
  assert.equal(getAutomationEligibleTemplates('INSUFFICIENT_DATA').length, 0);

  const cats = getApplicableCareCategories('LACTATING_COW', { sex: 'female', lactationStatus: 'lactating' });
  assert.ok(cats.includes('milk_production') && cats.includes('water_and_hydration'));
  assert.ok(getRequiredAnimalInputs('LACTATING_COW').includes('lactationStatus'));

  const kb = loadCattleCareKnowledge();
  for (const tpl of kb.templates) {
    assert.ok(tpl.title.en.trim().length > 0 && tpl.title.ta.trim().length > 0);
    assert.ok(tpl.description.en.trim().length > 0 && tpl.description.ta.trim().length > 0);
    if (tpl.activityCategory === 'veterinary_care') {
      assert.equal(tpl.automationEligible, false);
    }
  }
});
