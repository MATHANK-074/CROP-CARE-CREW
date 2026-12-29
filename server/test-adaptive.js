const test = require('node:test');
const assert = require('node:assert/strict');
const {lifecycle,profileFor} = require('./services/cropLifecycle');
const crop = {name:'Tomato',status:'Growing',_id:'c',user:'u',plantingDate:'2000-01-01'};
const at='2026-12-21T12:00:00Z';
const stage={stage:'nursery',at,confidence:'FARMER_OBSERVED'};
test('D six profiles cannot advance on elapsed time',()=>{
  for(const name of ['tomato','turmeric','garlic','potato','carrot','onion']){
    const s=lifecycle({...crop,name});
    assert.equal(s.confidence,'UNKNOWN');assert(s.estimationBlocked);
  }
  assert.throws(()=>lifecycle({...crop,name:'rice'}));
});
test('D append observations and correct without erasing history',()=>{
  const history=[stage,{...stage,at:'2026-12-22',stage:'flowering',confidence:'EXPERT_CONFIRMED'}];
  assert.equal(lifecycle(crop,{},[stage]).stage,'nursery');
  const s=lifecycle(crop,{},history);
  assert.equal(s.confidence,'EXPERT_CONFIRMED'); assert.deepEqual(s.history,history);
  for(const status of ['Harvested','Failed','Abandoned','Inactive','Completed']) assert(!lifecycle({...crop,status}).active);
});
test('D onion subtypes and methods cannot mix',()=>{
  const onion={...crop,name:'Onion'};
  assert.equal(lifecycle(onion).stages.length,0);
  assert.throws(()=>lifecycle(onion,{subtype:'large_common_bulb_onion'},[{...stage,stage:'small_harvest'}]));
  assert.equal(lifecycle(onion,{subtype:'small_aggregatum_onion',method:'transplanting'},[{...stage,stage:'small_harvest'}]).stage,'small_harvest');
  assert.throws(()=>lifecycle(onion,{method:'clove_planting'}));
});
const {basePlan,blockedBy}=require('./services/cultivationPlanner');
const input={state:lifecycle(crop),profile:profileFor(crop),farm:{farmId:'f'},businessDate:'2026-12-21'};
test('E plans are deterministic with no prescriptions',()=>{
  for(const name of ['tomato','turmeric','garlic','potato','onion','carrot']){
    const c={...crop,name}, args={...input,state:lifecycle(c),profile:profileFor(c)};
    const p=basePlan(args);assert.deepEqual(p,basePlan(args));assert.equal(p.candidates.length,0);
    assert(p.assessments.every(x=>x.origin==='assessment' && x.title.ta && x.reason.en));
  }
  for (const r of require('./knowledge/cropTaskKnowledge/rules.json')){
    assert.equal(blockedBy({...r,enabled:true},input.state),'NOT_APPROVED');
    assert.equal(blockedBy({...r,productionApproved:true},input.state),'NOT_APPROVED');
  }
  assert.equal(basePlan({...input,state:lifecycle({...crop,status:'Failed'})}).assessments.length,0);
});
const {condition,evaluateRule,revision}=require('./services/adaptivePlanning');
const field='field.waterlogging', predicate={field,operator:'equals',value:true};
const ctx={event:'FIELD_INSPECTED',state:{...input.state,stage:'flowering',plantingMethod:'transplanting',variety:'fixture'},
  task:{source:'system_generated',status:'pending'},version:2,evidence:{[field]:{at,status:'VALID',value:true}},at};
const fixture={enabled:true,productionApproved:true,expertReviewStatus:'APPROVED',evidenceStatus:'SOURCE_VERIFIED',
  ruleId:'fixture',ruleVersion:'test',sourceIds:['synthetic'],cropId:'tomato',subtype:null,methods:['transplanting'],
  stages:['flowering'],varieties:['fixture'],triggerEvents:['FIELD_INSPECTED','RECOVERY_CONFIRMED'],requiredEvidence:[field],
  freshness:{maxAgeHours:1},preconditions:[predicate],contraindications:[],proposedActions:['REASSESS_TASK']};
test('F synthetic rule proposes only, production revisions deterministic',()=>{
  assert.deepEqual(evaluateRule(fixture,ctx).actions,['REASSESS_TASK']);
  assert.deepEqual(revision(ctx),revision(ctx));assert.deepEqual(revision(ctx).changes,[]);
  for(const status of ['UNKNOWN','INVALID','CONFLICTING','STALE']){
    assert(!evaluateRule(fixture,{...ctx,evidence:{[field]:{at,status,value:true}}}).actions);
  }
  assert.equal(condition({operator:'not',condition:predicate},{},at,1),undefined);
  assert.equal(condition({...predicate,operator:'execute'},ctx.evidence,at,1),undefined);
  assert(!evaluateRule({...fixture,contraindications:[predicate]},ctx).actions);
});
test('F recovery needs explicit evidence; never override manual or done',()=>{
  for(const task of [{source:'user_created',status:'pending'},{source:'system_generated',status:'done'}])
    assert.equal(evaluateRule(fixture,{...ctx,task}).reason,'PROTECTED_TASK');
  const rule={...fixture,proposedActions:['RESUME_TASK']};
  assert.equal(evaluateRule(rule,ctx).reason,'RECOVERY_UNCONFIRMED');
  assert.deepEqual(evaluateRule(rule,{...ctx,event:'RECOVERY_CONFIRMED',evidence:{...ctx.evidence,'field.recovery':{at,status:'VALID',value:'EXPERT_CONFIRMED'}}}).actions,['RESUME_TASK']);
});
const {context,moisture,prediction}=require('./services/adaptiveEvidence');
const farm={cultivationStatus:'active',farmId:'f',userId:'u',latitude:11,longitude:77};
test('G weather by farm, stale values and no lab moisture substitution',async()=>{
  const result=await context({...input,crop,farm,now:at,report:{...farm,sourceType:'LABORATORY_TEST',measurementDate:'2020-01-01',parameters:{moisture:{unit:'%',value:0}}},
    provider:async(lat,lon)=>({current:{time:'2026-12-21T16:00',temperature_2m:40,interval:900},
    current_units:{temperature_2m:'°C'},utc_offset_seconds:19800,daily:{time:['2026-12-22'],precipitation_sum:[2]},daily_units:{precipitation_sum:'mm'}})});
  assert.equal(result['weather.current'].status,'STALE');
  assert.equal(result['weather.forecast'].kind,'FORECAST');
  assert.equal(result['field.moisture'].status,'UNKNOWN');
  assert.equal(result['soil.report'].status,'UNKNOWN');
  assert.equal((await context({...input,crop,now:at}))['weather.current'].status,'UNKNOWN');
});
test('G scoped sensor evidence only',()=>{
  const binding={...farm,deviceId:'a',unit:'%',calibrationVerified:true,maxAgeMs:60000};
  const reading={deviceId:'a',timestamp:at,soilMoisture:0};
  assert.equal(moisture(farm,binding,reading,at).status,'VALID');
  assert.equal(moisture(farm,{...binding,userId:'x'},reading,at).status,'UNKNOWN');
  assert.equal(moisture(farm,{...binding,unit:'ppm'},reading,at).status,'INVALID');
  assert.equal(moisture(farm,null,reading,at).status,'UNKNOWN');
});
test('G labels require expert review even if matched',()=>{
  const p={modelId:'M04',index:74,label:'Tomato__bacterial_spot'};
  assert.equal(prediction('tomato',p).classification,'SUSPECTED');
  for(const c of ['tomato','potato','turmeric','onion','carrot','garlic']){
    assert(!prediction(c,p).confirmed);assert(!prediction(c,p).supportedOrgan);
  }
});
const {append,propose,readState,day}=require('./services/adaptivePreview');
const {reconcile}=require('./services/irrigationReconciliation');
const reg={user:'u',crop,farm,rows:[],now:at,evidence:{},body:{eventId:'register01',version:0,event:'CROP_REGISTERED',method:'transplanting',farmId:'f'}};
const first=propose(reg);
const next=body=>({...reg,rows:[first],body:{farmId:'f',version:1,eventId:'observation01',...body}});
test('H ownership and privileged event gates',()=>{
  for(const overrides of [{user:'other'},{farm:{...farm,userId:'other'}},{farm:{...farm,farmId:'elsewhere'}}])
    assert.throws(()=>propose({...reg,...overrides}));
  assert.throws(()=>propose(next({event:'DISEASE_CONFIRMED'})));
  assert.throws(()=>propose(next({event:'TASK_SKIPPED',taskId:'other'})));
  assert.throws(()=>propose(next({event:'CROP_STAGE_UPDATED',stage:'nursery'})));
});
test('H duplicate and competing worker writes contend on one Mongo key',async()=>{
  const rows=new Map();
  const store={async create(row){
    await new Promise(resolve=>setImmediate(resolve));
    if(rows.has(row._id)) throw Object.assign(Error(),{code:11000});
    rows.set(row._id,row);
  },findOne(q){return {lean:async()=>rows.get(q._id)}}};
  await Promise.all([append(store,reg),append(store,reg)]);
  assert.equal(rows.size,1);
  await assert.rejects(append(store,{...reg,body:{...reg.body,eventId:'different01'}}),e=>e.status===409);
  assert.equal(propose({...reg,rows:[first]}),null);
});
test('H assessment completion has no watering side effect or duplicate',()=>{
  const done=propose(next({event:'TASK_COMPLETED',taskId:first.assessment.id}));
  assert.equal(done.assessment.status,'done');assert.equal(done.assessment.origin,'assessment');
  assert.equal(done.assessment.category,'crop_observation');assert(!done.activity);
  assert.equal(first.assessment.status,'pending');
  const note=propose({...next({event:'DISEASE_OBSERVED',note:'Spots',version:2,eventId:'symptoms01'}),rows:[first,done]});
  assert.equal(note.observation.confirmed,false);assert.equal(note.assessment.status,'done');
  const updated=propose(next({event:'CROP_STAGE_UPDATED',stage:'flowering',confidence:'EXPERT_CONFIRMED'}));
  assert.equal(readState(crop,[first,updated]).state.confidence,'FARMER_OBSERVED');
  assert.equal(day('2026-12-21T18:30:00Z'),'2026-12-22');
});
test('H legacy review defaults to dry run and protects history',async()=>{
  const task={_id:'t',crop:'c',user:'u',title:'URGENT - Water Tomato',status:'pending',priority:'high',source:'system_generated',
    category:'irrigation',generationType:'individual_task',description:'No recent watering recorded (5 days since last irrigation)'};
  const args={crop,task,activities:[],tracker:{generationType:'daily_generation_tracker',user:'u',dailyGeneration:{taskIds:['t']}}};
  const review=await reconcile(args);assert(review.dryRun && review.proposal);
  for(const overrides of [{task:{...task,status:'done'}},{task:{...task,source:'user_created'}},{activities:[{}]},{crop:{...crop,irrigationHistory:[{}]}}])
    assert.equal((await reconcile({...args,...overrides})).proposal,null);
  await assert.rejects(reconcile({...args,authorization:{}}));
});
test('I preview refresh removes completed tasks and respects crop and month',async t=>{
  const visible = (tasks, {today, crop: c, period}) =>
    tasks.filter(tk=>(!today || (tk.status==='pending' && tk.businessDate<=today)) &&
      (!c || tk.crop===c) && (!period || tk.businessDate.startsWith(period)))
      .sort((a,b)=>Number(b.status==='pending')-Number(a.status==='pending') ||
        a.businessDate.localeCompare(b.businessDate) || a.id.localeCompare(b.id));
  const requestPreview = async (url, token, body, signal) => {
    const res=await fetch(url,{signal,cache:'no-store',method:body?'POST':'GET',
      headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
      body:body?JSON.stringify(body):undefined});
    if(!res.ok) throw new Error(String(res.status));
    return res.json();
  };
  const list=[first.assessment,{...first.assessment,id:'future',businessDate:'2027-01-01'}];
  assert.equal(visible(list,{today:first.businessDate}).length,1);
  assert.equal(visible(list,{period:'2027-01'}).length,1);
  assert.equal(visible(list,{crop:'other'}).length,0);
  t.mock.method(global,'fetch',async(url,opts)=>{
    assert.equal(opts.headers.Authorization,'Bearer test');
    if(opts.method==='POST')list[0]={...list[0],status:'done'};
    return {ok:true,json:async()=>({tasks:list})};
  });
  await requestPreview('/fixture','test',{event:'TASK_COMPLETED'});
  const refreshed=await requestPreview('/fixture','test');
  assert.equal(visible(refreshed.tasks,{today:first.businessDate}).length,0);
});
test('I authenticated preview router and legacy routes coexist',()=>{
  process.env.ADAPTIVE_CROP_PREVIEW='true';
  const router=require('./routes/tasks');
  const auth=router.stack.findIndex(s=>s.handle===require('./middleware/auth'));
  assert(auth>=0 && router.stack.findIndex(s=>s.handle===require('./routes/adaptivePreview'))>auth);
  for(const [path,method] of [['/daily','get'],['/today','get'],['/:id/status','put'],['/:id/complete','patch']])
    assert(router.stack.some(s=>s.route?.path===path && s.route.methods[method]));
  delete process.env.ADAPTIVE_CROP_PREVIEW;
});
test('J V2 user-submitted prediction cannot confirm a disease or cause a treatment',()=>{
  const modelResult={status:'SUCCESS',model_id:'M04',crop:'tomato',class_index:74,disease:'Tomato__bacterial_spot'};
  const row=propose(next({event:'DISEASE_DETECTED',modelResult}));
  assert.equal(row.observation.confirmed,false);
  assert.equal(row.observation.label,modelResult.disease);
  assert.deepEqual(row.change.changes,[]);
  assert(!prediction('tomato',{...modelResult,crop:'potato'}).matched);
  assert(!prediction('tomato',{...modelResult,status:'UNSUPPORTED_CROP'}).matched);
});
test('J validate snapshot with existing mongoose without connecting',()=>{
  const Revision=require('./models/AdaptiveRevision');
  const row=new Revision({...first,crop:'0123456789abcdef01234567',user:'0123456789abcdef01234568'});
  assert.equal(row.validateSync(),undefined);
  assert.equal(row.assessment.status,'pending');
});
