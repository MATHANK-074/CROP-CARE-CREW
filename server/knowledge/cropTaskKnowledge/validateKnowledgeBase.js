const fs = require('fs');
const path = require('path');
const assert = require('node:assert/strict');
const { schemas, crops, kinds } = require('./schemas');
const root = path.resolve(__dirname, '../../..');
const research = path.join(root, 'docs/farm-intelligence/crop-research');
// Repository tooling only. Resolve the existing Ajv installation without adding a server dependency.
const Ajv = require(require.resolve('ajv', { paths: [__dirname, path.join(root,'app')] }));
const ajv = new Ajv({ allErrors: true });
const checks = Object.fromEntries(Object.entries(schemas).map(([id,s]) => [id,ajv.compile(s)]));
const files = ['cultivation_rule','adaptive_rule','recovery_rule','task_conflict'];
const read = (dir, name) => JSON.parse(fs.readFileSync(path.join(dir,name + '.json'),'utf8'));
const unique = (values,label) => assert.equal(new Set(values).size,values.length,'Duplicate ' + label);
const same = (a,b) => assert.deepEqual([...a].sort(),[...b].sort());

function load() {
  const local = name => read(__dirname,name);
  const expected = ['manifest','cropRegistry','sourceRegistry','shared/eventTypes','shared/safetyRules','rules',
    ...crops.map(c=>'crops/'+c+'/cropProfile')];
  const physical = fs.readdirSync(__dirname,{recursive:true}).filter(p=>p.endsWith('.json'))
    .map(p=>p.split(path.sep).join('/').slice(0,-5));
  same(physical,expected); // Reject unaccounted rule files rather than silently undercounting.
  return {
    manifest: local('manifest'), registry: local('cropRegistry').crops, sources:local('sourceRegistry').sources,
    vocabulary:local('shared/eventTypes'), safety:local('shared/safetyRules').safetyPrinciples,
    profiles:crops.map(c=>local('crops/'+c+'/cropProfile')), rules:local('rules'),
    evidence:read(research,'source_registry'), coverage:read(research,'model_disease_mapping'),
    candidates:files.map(f=>read(research,f+'_candidates'))
  };
}

function check(name,value) {
  const validate = checks[name];
  assert(validate(value),name+' '+ajv.errorsText(validate.errors));
}

function validateModels(mapping) {
  const models = path.join(root,'models');
  const registry = read(models,'model_registry').models;
  const coverage = read(models,'model_class_coverage').models;
  const rows = read(models,'reports/ALL_MODEL_CLASSES').classes;
  const router = fs.readFileSync(path.join(models,'router/crop_router.py'),'utf8');
  same(Object.keys(mapping),crops);
  for (const crop of crops) {
    const m = mapping[crop];
    check('coverage',m);
    const ids = Object.keys(coverage).filter(id=>coverage[id].supported_crops.some(c=>c.toLowerCase()===crop));
    const labels = rows.filter(row=>row.enabled && row.crop.toLowerCase()===crop);
    same(ids,[...new Set(labels.map(row=>row.model_id))]);
    same(m.models.map(x=>x.modelId),ids);
    assert.equal(m.status,ids.length?'PARTIALLY_SUPPORTED':'UNSUPPORTED');
    assert.equal(m.validationStatus,ids.length?'METADATA_ONLY':'UNSUPPORTED');
    assert.deepEqual(m.preferredRoutes,crop==='tomato'?['M05','M04']:[]);
    for (const model of m.models) {
      const id=model.modelId;
      assert.equal(model.supportedCrop,crop);
      assert.equal(model.mappingStatus,coverage[id].mapping_status);
      assert.equal(model.localDirectory,registry.find(r=>r.model_id===id).local_path);
      assert(fs.existsSync(path.join(root,model.localDirectory)));
      unique(model.labels.map(l=>l.index),'class index');
      assert.deepEqual(model.labels,labels.filter(l=>l.model_id===id)
        .map(l=>({index:l.class_index,label:l.original_label,healthy:l.is_healthy})));
    }
  }
  assert.match(router,/"tomato":\s*\["M05",\s*"M04"\]/);
}

function validate(data, compareManifest=true) {
  const { registry, sources, evidence, profiles, rules, coverage, candidates }=data;
  check('vocabulary',data.vocabulary);
  assert(data.safety.includes('UNAPPROVED_RULES_NEVER_EXECUTE'));
  same(registry.map(c=>c.cropId),crops);
  unique(evidence.map(s=>s.id),'source');
  same(sources.map(s=>s.sourceId),evidence.map(s=>s.id));
  const byId=new Map(evidence.map(s=>[s.id,s]));
  for (const s of evidence) {
    check('source',s);
    const pointer=sources.find(x=>x.sourceId===s.id);
    assert.deepEqual(pointer.applicableCrops,[s.crop]);
    assert.equal(pointer.organization,s.org);
    assert.equal(pointer.evidenceRecord,'docs/farm-intelligence/crop-research/source_registry.json#'+s.id);
    assert(['UNVERIFIED','SOURCE_VERIFIED','CONDITIONALLY_APPLICABLE'].includes(pointer.verificationStatus));
    if(s.status!=='SOURCE_VERIFIED') assert.equal(pointer.verificationStatus,s.status);
    if(s.crop==='onion') same(pointer.applicableSubtypes,s.subtype.split(' and '));
    if (s.status==='UNVERIFIED') {
      assert.equal(pointer.verificationStatus,'UNVERIFIED');
      assert(s.attemptedOn);
    } else {
      for(const key of ['documentTitle','section','accessDate','evidenceLocator','region','method','conditions','subtype']) assert(s[key],s.id+' '+key);
      assert(/^\d{4}-\d\d-\d\d$/.test(s.accessDate) && Number.isFinite(Date.parse(s.accessDate)));
    }
  }
  validateModels(coverage);
  const refs=(item,crop,allowUnverified=false)=>{
    for(const id of item.sourceIds) {
      const s=byId.get(id);
      assert(s && s.crop===crop,'Unknown or cross-crop source '+id);
      assert(allowUnverified || s.status!=='UNVERIFIED','Unverified source '+id);
      if (item.subtype) assert(sources.find(x=>x.sourceId===id).applicableSubtypes?.includes(item.subtype));
    }
  };
  profiles.forEach((p,i)=>{
    check('profile',p);
    assert.equal(p.cropId,crops[i]);
    const identity=registry.find(c=>c.cropId===p.cropId);
    assert.equal(identity.commonName,p.commonName);
    assert.equal(identity.tamilName,p.tamilName);
    assert.equal(p.diseaseModelCoverage,coverage[p.cropId].status);
    same(p.subTypes,p.cropId==='onion'?['small_aggregatum_onion','large_common_bulb_onion']:[]);
    same(p.sourceIds,evidence.filter(x=>x.crop===p.cropId).map(x=>x.id));
    same(p.ruleIds,rules.filter(x=>[p.cropId,'all'].includes(x.cropId)).map(x=>x.ruleId));
    unique(p.lifecycle.map(x=>x.id),'stage');
    unique(p.conditions.map(x=>x.id),'condition');
    for(const x of [...p.lifecycle,...p.contexts]){
      assert(p.cultivationMethods.includes(x.method));
      assert(p.subTypes.length?p.subTypes.includes(x.subtype):x.subtype===null);
      refs(x,p.cropId);
    }
    if(p.cropId==='turmeric') same(p.contexts.flatMap(x=>x.sourceIds),['TNAU-TUR-01','TNAU-TUR-03']);
    if(p.cropId==='onion') {
      for(const subtype of p.subTypes) {
        assert(p.lifecycle.some(x=>x.subtype===subtype));
        assert(p.contexts.some(x=>x.subtype===subtype && x.sourceIds.includes('TNAU-ONI-03')));
      }
    }
    for(const x of p.conditions) refs(x,p.cropId);
    for(const x of Object.values(p.topics)){
      assert.equal(x.status==='UNKNOWN',x.sourceIds.length===0);
      refs(x,p.cropId);
    }
    const units={'field.moisture':'%','weather.rainfall':'mm','field.waterlogging':'qualitative'};
    same(p.environment.map(x=>x.field),Object.keys(units));
    for(const x of p.environment){
      assert.equal(x.unit,units[x.field]);
      assert(x.value===null && x.status!=='CURRENT','No live readings in static profiles');
    }
  });

  unique(rules.map(x=>x.ruleId),'rule');
  unique(candidates.flat().map(x=>x.candidateRuleId),'candidate');
  same(rules.map(x=>x.candidateRuleId),candidates.flat().map(x=>x.candidateRuleId));
  unique(rules.map(x=>JSON.stringify([x.kind,x.cropId,x.subtype,x.stages,x.requiredEvidence,x.proposedActions])),'rule intent');
  for(const rule of rules){
    check('rule',rule);
    const i=candidates.findIndex(group=>group.some(c=>c.candidateRuleId===rule.candidateRuleId));
    const c=candidates[i].find(c=>c.candidateRuleId===rule.candidateRuleId);
    assert.equal(rule.kind,kinds[i]);
    assert.equal(rule.researchTrigger,c.trigger??c.categoryA+'_vs_'+c.categoryB);
    assert.equal(rule.scope,[c.applicability,c.methodRestriction].filter(Boolean).join('. '));
    for(const key of ['cropId','sourceIds','ruleVersion','enabled','productionApproved','expertReviewStatus','evidenceStatus']) assert.deepEqual(rule[key],c[key]);
    assert.equal(rule.subtype,c.subtype??null);
    refs(rule,rule.cropId,rule.evidenceStatus==='UNVERIFIED');
    if (!rule.sourceIds.length) assert(rule.kind==='recovery' && rule.evidenceStatus==='UNVERIFIED');
    assert(rule.proposedActions.every(a=>['REQUEST_MANUAL_OBSERVATION','REQUEST_EXPERT_REVIEW'].includes(a)));
    same(rule.preconditions.map(x=>x.field),rule.requiredEvidence);
    assert(rule.preconditions.every(x=>x.operator==='exists' && x.value===true));
    assert.deepEqual(rule.contraindications,[{field:'task.state',operator:'in',value:['completed','farmer_created']}]);
    if(rule.cropId==='all'){
      assert(rule.kind==='recovery' && !rule.methods.length && !rule.stages.length && !rule.conditionIds.length && !rule.varieties.length);
      continue;
    }
    const profile=profiles.find(p=>p.cropId===rule.cropId);
    assert(rule.methods.length && rule.methods.every(m=>profile.cultivationMethods.includes(m)));
    assert(rule.varieties.every(v=>profile.supportedVarieties.includes(v)));
    assert(rule.conditionIds.every(id=>profile.conditions.some(x=>x.id===id)));
    assert(rule.stages.every(id=>profile.lifecycle.some(s=>s.id===id && s.subtype===rule.subtype && rule.methods.includes(s.method))));
    if(rule.cropId==='onion'){
      assert.equal(rule.subtype,'small_aggregatum_onion');
      assert.deepEqual(rule.methods,['transplanting']);
      assert(rule.scope.includes(c.methodRestriction));
    }
    if(rule.candidateRuleId==='TOM-IRR-001') same(rule.varieties,['COTH 1','COTH 2']);
  }
  const counts={supportedCrops:profiles.map(p=>p.cropId),cropProfileCount:profiles.length,
    sourceCount:sources.length,researchSourceCount:evidence.length,
    researchCandidateCounts:Object.fromEntries(files.map((f,i)=>[f,candidates[i].length])),
    ...Object.fromEntries(kinds.map(kind=>[kind+'RuleCount',rules.filter(x=>x.kind===kind).length])),
    materializedRuleCount:rules.length,enabledRuleCount:rules.filter(x=>x.enabled).length,
    productionApprovedCount:rules.filter(x=>x.productionApproved).length};
  if(compareManifest) for(const [key,value] of Object.entries(counts)) assert.deepEqual(data.manifest[key],value,key);
  return counts;
}

if(require.main===module) console.log(validate(load()));
module.exports={load,validate};
