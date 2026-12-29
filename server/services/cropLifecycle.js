const manifest = require('../knowledge/cropTaskKnowledge/manifest.json');
const profiles = manifest.supportedCrops.map(id => require('../knowledge/cropTaskKnowledge/crops/'+id+'/cropProfile.json'));
const active = new Set(['Planning','Growing']);
function profileFor(crop) {
  const name = String(crop.name || '').trim().toLowerCase();
  return profiles.find(p => [p.cropId,p.tamilName,p.commonName.toLowerCase()].includes(name));
}

function lifecycle(crop, registration = {}, history = []) {
  const p = profileFor(crop);
  if (!p) throw new Error('Unsupported crop');
  const subtype = registration.subtype || null;
  const method = registration.method || (crop.plantingMethod === 'direct seeding' ? 'direct_sowing' : crop.plantingMethod);
  if (subtype && !p.subTypes.includes(subtype)) throw new Error('Invalid subtype');
  if (registration.method && !p.cultivationMethods.includes(method)) throw new Error('Invalid method');
  const plantingMethod = p.cultivationMethods.includes(method) ? method : null;
  const stages = p.lifecycle.filter(s=>s.subtype===subtype && (!plantingMethod || s.method===plantingMethod));
  const observations = history.filter(x=>x.stage);
  for (const x of observations) {
    if (!stages.some(s=>s.id===x.stage) || !Number.isFinite(Date.parse(x.at)) ||
        !['FARMER_OBSERVED','EXPERT_CONFIRMED'].includes(x.confidence)) throw new Error('Invalid stage observation');
  }
  const latest = observations.at(-1);
  const referenceDate = registration.referenceDate || (plantingMethod && method===crop.plantingMethod ? crop.plantingDate : null);
  return {
    cropId:p.cropId, instanceId:String(crop._id), variety:crop.variety || null, subtype, plantingMethod,
    plantingDate:crop.plantingDate || null, referenceDate:referenceDate || null,
    status:crop.status, active:active.has(crop.status), knowledgeVersion:manifest.knowledgeVersion,
    stage:latest?.stage || null, confidence:latest?.confidence || 'UNKNOWN', updatedAt:latest?.at || null,
    confidenceLevels:['UNKNOWN','ESTIMATED','FARMER_OBSERVED','EXPERT_CONFIRMED'],
    modelAvailable:p.diseaseModelCoverage==='PARTIALLY_SUPPORTED',
    estimationBlocked:true, history:observations, stages, methods:p.cultivationMethods, subtypes:p.subTypes
  };
}
module.exports = {lifecycle,profileFor};
