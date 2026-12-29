const { test } = require('node:test');
const assert = require('node:assert/strict');
const { load, validate } = require('./knowledge/cropTaskKnowledge/validateKnowledgeBase');

test('physical manifest and canonical references agree',()=>{
  const result=validate(load());
  assert.equal(result.sourceCount,19);
  assert.equal(result.materializedRuleCount,8);
  assert.equal(result.enabledRuleCount,0);
  assert.equal(result.productionApprovedCount,0);
});

const mutations = {
  'merged turmeric seasons': d=>d.profiles[0].contexts.pop(),
  'lost candidate conditions': d=>d.rules[0].scope='Any method',
  'changed research trigger': d=>d.rules[0].researchTrigger='always',
  'extra rule': d=>d.rules.push(d.rules[0]),
  'source lacks section': d=>d.evidence[0].section=null,
  'incorrect crop reference': d=>d.rules[0].cropId='garlic',
  'invalid crop method': d=>d.rules[0].methods=['clove_planting'],
  'invalid variety': d=>d.rules[0].varieties=[],
  'unknown stage': d=>d.rules[0].stages=['absent'],
  'unknown disease': d=>d.rules[0].conditionIds=['absent'],
  'unknown source': d=>d.profiles[0].lifecycle[0].sourceIds=['absent'],
  'cross-subtype onion': d=>d.rules[1].subtype='large_common_bulb_onion',
  'unapproved action': d=>d.rules[0].proposedActions=['CANCEL_OBSOLETE_TASK'],
  'hardware action': d=>d.rules[0].proposedActions=['START_PUMP'],
  'operator': d=>d.rules[0].preconditions[0].operator='execute',
  'field': d=>d.rules[0].preconditions[0].field='payload.func',
  'executable property': d=>d.rules[0].script='unsafe',
  'stale policy': d=>d.rules[0].freshness.stale='ACCEPT',
  'missing evidence': d=>d.rules[0].requiredEvidence=[],
  'invalid units': d=>d.profiles[0].environment[0].unit='days',
  'assumed dry': d=>d.profiles[0].environment[0].value=0,
  'language': d=>d.rules[0].description.ta='english only',
  'implicit approval': d=>delete d.rules[0].productionApproved,
  'activation': d=>d.rules[0].enabled=true,
  'candidate approval': d=>d.candidates[0][0].productionApproved=true,
  'model label': d=>d.coverage.tomato.models[0].labels[0].label='altered',
  'model index': d=>d.coverage.potato.models[0].labels[0].index=999,
  'route order': d=>d.coverage.tomato.preferredRoutes.reverse(),
  'prediction treated as diagnosis': d=>d.profiles[0].predictionIsDiagnosis=true,
  'manifest drift': d=>d.manifest.recoveryRuleCount=0
};
for (const [name,mutate] of Object.entries(mutations)) test('reject '+name,()=>{
  const fixture=load();
  mutate(fixture);
  assert.throws(()=>validate(fixture));
});
