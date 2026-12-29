// Run with node --test server/test-fertilizer-s1.js. No live services.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { calculateSTCR, normalizeYield, loadSTCRRules } = require('./services/stcrEngine');
const { evaluateFertilizerRecommendation: advise } = require('./services/fertilizerDecisionEngine');
const { recommendFertilizer } = require('./services/tnFertilizerEngine');
const rules = loadSTCRRules();
const base = {
  crop: 'maize', region: 'Tamil Nadu', productionSystem: 'rainfed', soilSeries: 'Irugur',
  yieldTarget: 45, targetYieldUnit: 'q/ha', soilUnit: 'kg/ha', soilSource: 'LABORATORY_TEST',
  soilN: 10, soilP: 5, soilK: 20, organicN: 1, organicP: 2, organicK: 3,
  organicSource: 'FYM', organicUnit: 'kg/ha', soilMethods: ['alkaline KMnO4-N','Olsen-P','NH4OAc-K'],
  district: 'Dindigul', farmArea: {value: 1, unit: 'ha'}
};
function denied(r, status) {
  assert.equal(r.status, status);
  assert.equal(r.success, false);
  assert.equal(r.planAvailable, false);
  for (const k of ['nutrientRequirement','productQuantitiesTotalFarmKg','nutrientRequirementKgHa','explainability','fertilizerRecommendation']) {
    assert.ok(r[k] == null, k);
  }
  assert.equal(r.fertilizerProducts?.length ?? 0, 0);
}

for (const rule of rules) test(rule.id + ' cannot issue a dose', () => {
  const p = {...base, crop: rule.crop, soilSeries: rule.soilSeries, productionSystem: rule.productionSystem,
    productionApproved: true, validated: true, coefficients: rules[0].coefficients};
  const status = rule.id === 'TNAU-MAIZE-RAINFED-IRUGUR-v1' ? 'EXPERT_REVIEW_REQUIRED' : 'UNVERIFIED_EQUATION';
  denied(calculateSTCR(p), status);
  for (const preference of ['chemical','integrated']) denied(advise({...p, preference}), status);
});

test('exact context only, no default soil, crop, system or region', () => {
  assert.equal(rules.length, 5);
  for (const change of [{soilSeries:'Iru'}, {soilSeries:'Irugur Red'}, {region:undefined},
    {region:'Kerala'}, {productionSystem:'irrigated'}, {productionSystem:undefined}, {soilSeries:null}]) {
    denied(calculateSTCR({...base,...change}), 'UNSUPPORTED_SOIL_CONTEXT');
  }
  denied(calculateSTCR({...base,crop:'onion'}),'UNSUPPORTED_CROP');
});

test('missing, malformed, out-of-range and unmeasured inputs', () => {
  for (const k of ['soilN','soilP','soilK']) {
    denied(calculateSTCR({...base,[k]:null}),'INSUFFICIENT_SOIL_DATA');
    for (const v of [false,[],{},' ',NaN,Infinity,-1,'12kg']) denied(calculateSTCR({...base,[k]:v}),'INVALID_INPUT');
  }
  for (const v of [0,39.99,50.01,undefined,Infinity,'45']) denied(calculateSTCR({...base,yieldTarget:v}),'INVALID_INPUT');
  for (const target of [40,50]) denied(calculateSTCR({...base,yieldTarget:target}),'EXPERT_REVIEW_REQUIRED');
  denied(calculateSTCR({...base,soilSource:'REAL_ESP32'}),'INSUFFICIENT_SOIL_DATA');
  denied(calculateSTCR({...base,soilUnit:'mg/kg'}),'INVALID_INPUT');
  denied(calculateSTCR({...base,targetYieldUnit:undefined}),'INVALID_INPUT');
});

test('tomato request stays in q/ha. Conversion arithmetic only, no assumed tomato equation', () => {
  assert.equal(normalizeYield(50,'q/ha','t/ha'),5);
  assert.equal(normalizeYield(5,'t/ha','q/ha'),50);
  assert.equal(normalizeYield(5,'kg','q/ha'),null);
  const result = advise({...base,crop:'tomato',productionSystem:'irrigated',yieldTarget:50});
  denied(result,'UNVERIFIED_EQUATION');
  assert.equal(result.targetYieldUnit,'q/ha');
  assert.equal(result.yieldTarget,50);
});

test('synthetic catalog only: selected coefficients, normalized units and displayed trace', async () => {
  const verifiedTrace = (result) => {
    const t = result?.stcrResult;
    if (!result?.success || result.status !== 'VERIFIED_PLAN_AVAILABLE' || result.planAvailable !== true ||
        t?.status !== result.status || t.planAvailable !== true || !t.ruleId || !t.formulaVersion ||
        t.verificationStatus !== 'COEFFICIENTS_CONFIRMED' || !t.sourceReferences?.[0]?.url ||
        t.outputUnit !== 'kg/ha' || !['q/ha','t/ha'].includes(t.inputUnits?.T)) return null;
    if (!['T','SN','SP','SK','ON','OP','OK'].every(k => Number.isFinite(t.inputsUsed?.[k]) &&
        (k === 'T' || t.inputUnits[k] === 'kg/ha'))) return null;
    return ['N','P2O5','K2O'].every(k => t.formulaUsed?.[k] &&
      Number.isFinite(t.nutrientRequirement?.[k + '_kg_ha']) && t.nutrientRequirement[k + '_kg_ha'] >= 0) ? t : null;
  };
  const advisoryMessage = (result, language) => {
    const ta = language === 'ta';
    if (verifiedTrace(result)) return ta ? 'ஊட்டச்சத்து கணக்கீடு' : 'Nutrient calculation';
    return ta ? 'பொதுவான தகவல் மட்டும். உர அளவு பரிந்துரைக்கப்படவில்லை.' : 'General guidance only. No fertilizer dose recommended.';
  };
  // Isolate the fixture from all production imports and restore the module cache.
  const path = require.resolve('./services/stcrEngine');
  const data = require.resolve('./data/stcrRules.json');
  const saved = require.cache[path], original = require.cache[data].exports;
  const fixture = {...rules[0],id:'synthetic',formulaVersion:'test-only',crop:'fixture',validated:true,
    productionApproved:true,approvedDistricts:['Dindigul'],targetYieldUnit:'t/ha',targetRange:{min:4,max:5},
    inputUnits:{...rules[0].inputUnits,T:'t/ha'},source:{url:'https://example.invalid',section:'synthetic'},
    coefficients:{N:[10,1,2],P2O5:[5,2,3],K2O:[8,1,1]}};
  try {
    require.cache[data].exports = [rules[0],fixture];
    delete require.cache[path];
    const calc = require('./services/stcrEngine').calculateSTCR;
    const p = {...base,crop:'fixture',yieldTarget:50};
    const result = calc(p);
    assert.deepEqual(result.nutrientRequirement,{N_kg_ha:38,P2O5_kg_ha:9,K2O_kg_ha:17});
    assert.equal(result.formulaUsed.N,'10*T - 1*SN - 2*ON');
    assert.equal(result.inputsUsed.T,5);
    assert.equal(result.inputUnits.T,'t/ha');
    assert.equal(result.outputUnit,'kg/ha');
    assert.equal(result.fertilizerProducts,undefined);
    const response = {success:true,planAvailable:true,status:result.status,stcrResult:result};
    assert.equal(verifiedTrace(response),result);
    assert.equal(verifiedTrace({...response,status:'CALCULATED'}),null);
    assert.equal(verifiedTrace({...response,stcrResult:{...result,formulaUsed:null}}),null);
    assert.notEqual(advisoryMessage({},'ta'),advisoryMessage({},'en'));
    for (const change of [{organicN:null},{soilN:100},{soilMethods:[]},{district:'Other'}]) denied(calc({...p,...change}),'EXPERT_REVIEW_REQUIRED');
    fixture.source = null;
    denied(calc(p),'UNVERIFIED_EQUATION');
  } finally {
    require.cache[path] = saved;
    require.cache[data].exports = original;
  }
});

test('TN organic guidance preserved and example baseline rejected even with lab results', () => {
  const p = {cropId:'tomato',soilContext:{measurementSource:'LABORATORY_TEST',availableMeasurements:{n:{value:1},p:{value:2},k:{value:3}}}};
  for (const mode of ['CHEMICAL','INTEGRATED']) denied(recommendFertilizer({...p,mode}),'UNVERIFIED_EQUATION');
  denied(recommendFertilizer({soilContext:{}}),'INSUFFICIENT_SOIL_DATA');
  assert.equal(recommendFertilizer({...p,mode:'ORGANIC'}).status,'GENERAL_GUIDANCE_ONLY');
  assert.equal(advise({...base,preference:'organic'}).planAvailable,false);
});

function handlers(router, path) {
  return router.stack.find(s=>s.route?.path===path).route.stack.map(s=>s.handle);
}
function reply() {
  return {status(n){this.http=n;return this;}, json(body){this.body=body;}};
}
test('farm endpoint retains auth and farm ownership before recommendation', async t => {
  const [auth,handler] = handlers(require('./routes/tnFertilizer'),'/farms/:farmId/fertilizer-recommendation');
  assert.equal(auth,require('./middleware/auth'));
  const res=reply();
  await auth({headers:{}},res,()=>assert.fail('anonymous access'));
  assert.equal(res.http,401);
  t.mock.method(require('./models/FarmPlot'),'findOne',async query=>{
    assert.deepEqual(query,{farmId:'f',userId:'u'});
    return null;
  });
  await handler({params:{farmId:'f'},user:{id:'u'}},res);
  assert.equal(res.http,404);
});
test('both recommendation handlers return blocked status without saving', async t => {
  const save=t.mock.method(require('./models/FertilizerRecommendation').prototype,'save',async()=>assert.fail('write'));
  for (const [router,path] of [[require('./routes/fertilizer'),'/recommend'],[require('./routes/soil'),'/fertilizer-recommendation']]) {
    const res=reply();
    await handlers(router,path).at(-1)({headers:{},body:base},res);
    denied(res.body,'EXPERT_REVIEW_REQUIRED');
    assert.equal(res.body.id,undefined);
  }
  assert.equal(save.mock.callCount(),0);
});
