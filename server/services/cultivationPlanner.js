const rules = require('../knowledge/cropTaskKnowledge/rules.json');
const categories = ['crop_observation','irrigation_assessment','soil_assessment','nutrient_assessment',
  'weed_observation','pest_monitoring','disease_monitoring','crop_maintenance','harvest_assessment','recovery_monitoring'];

function blockedBy(rule, state) {
  if (rule.enabled !== true || rule.productionApproved !== true ||
      rule.expertReviewStatus !== 'APPROVED' || rule.evidenceStatus !== 'SOURCE_VERIFIED' ||
      !rule.sourceIds?.length || !rule.ruleId || !rule.ruleVersion) return 'NOT_APPROVED';
  if (!state.active || !state.stage || !state.plantingMethod || rule.cropId !== state.cropId ||
      rule.subtype !== state.subtype || !rule.methods.includes(state.plantingMethod) ||
      !rule.stages.includes(state.stage) || !rule.varieties.includes(state.variety)) return 'SCOPE_UNCONFIRMED';
  return null;
}

function basePlan({state,profile,farm,businessDate,evidence={},tasks=[],version=1}) {
  if (profile.cropId!==state.cropId || !farm?.farmId || !businessDate) throw new Error('Missing planning context');
  const relevant=rules.filter(r=>r.kind==='cultivation' && profile.ruleIds.includes(r.ruleId));
  const blocked=[], candidates=[];
  for (const rule of relevant) {
    const reference={ruleId:rule.ruleId,ruleVersion:rule.ruleVersion,sourceIds:rule.sourceIds,requiredEvidence:rule.requiredEvidence};
    const reason=blockedBy(rule,state);
    if (reason) blocked.push({...reference,reason});
    else candidates.push(reference); // candidate only, never an instruction or scheduled action
  }
  const missing=Object.keys(evidence).filter(k=>evidence[k]?.status!=='VALID');
  if (!state.stage) missing.push('crop.stage');
  if (!state.plantingMethod) missing.push('crop.method');
  if (profile.subTypes.length && !state.subtype) missing.push('crop.subtype');
  const assessments=state.active && !state.stage && state.stages.length ? [{
    category:'crop_observation',origin:'assessment',priority:'medium',
    reason:{en:'No stage has been recorded. Observation only.',ta:'பயிர் நிலை பதிவாகவில்லை. ஆய்வு மட்டும்.'},
    title:{en:'Record the observed crop stage',ta:'காணப்படும் பயிர் நிலையைப் பதிவு செய்யவும்'}
  }] : [];
  return {kind:'BASE',version,businessDate,farmId:farm.farmId,crop:state.instanceId,
    knowledgeVersion:state.knowledgeVersion,candidates,blocked,missing,categories,
    manualTaskIds:tasks.filter(t=>t.source==='user_created' && String(t.crop)===state.instanceId).map(t=>String(t._id)),
    assessments,status:state.active?'OBSERVATION_ONLY':'INACTIVE'};
}
module.exports={basePlan,blockedBy};
