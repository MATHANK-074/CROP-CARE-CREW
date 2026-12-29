const {createHash}=require('node:crypto');
const {lifecycle,profileFor}=require('./cropLifecycle');
const {basePlan}=require('./cultivationPlanner');
const {revision}=require('./adaptivePlanning');
const {context}=require('./adaptiveEvidence');
const {businessStart}=require('../utils/irrigationSafety');
const {events}=require('../knowledge/cropTaskKnowledge/shared/eventTypes.json');

const day=at=>new Date(+businessStart(at)+43200000).toISOString().slice(0,10);
const key=(...pieces)=>createHash('sha256').update(JSON.stringify(pieces)).digest('hex');
function requireThat(ok,status=400){
  if(!ok) throw Object.assign(new Error('Invalid preview request'),{status});
}
const farmerEvents=['CROP_REGISTERED','CROP_STAGE_UPDATED','CROP_OBSERVATION_RECORDED','PEST_REPORTED',
  'DISEASE_OBSERVED','DISEASE_DETECTED','TASK_COMPLETED','TASK_SKIPPED','WEATHER_UPDATED','SOIL_REPORT_UPDATED','FIELD_INSPECTED'];
function readState(crop,rows){
  const last=rows.at(-1);
  const state=lifecycle(crop,last?.registration,rows.flatMap(x=>x.observation?[x.observation]:[]));
  return {state,version:last?.version||0,farmId:last?.farmId,assessment:last?.assessment,
    base:last?.base,change:last?.change,observations:rows.filter(x=>x.observation).map(x=>x.observation)};
}

function propose({user,crop,farm,rows,body,now,evidence,tasks=[]}){
  const id=String(crop._id);
  requireThat(user && String(crop.user)===user && String(farm.userId)===user &&
    farm.farmId===body.farmId && farm.cultivationStatus==='active' &&
    rows.every(r=>String(r.user)===user && String(r.crop)===id && r.farmId===farm.farmId),404);
  const {event,eventId}=body;
  requireThat(typeof eventId==='string' && /^[a-zA-Z0-9_-]{8,80}$/.test(eventId));
  requireThat(events.includes(event) && farmerEvents.includes(event));
  const requestKey=key(body);
  const prior=rows.find(x=>x.eventId===eventId);
  if(prior){requireThat(prior.requestKey===requestKey,409);return null;}
  const last=rows.at(-1);
  const version=last?.version||0;
  requireThat(body.version===version && (event==='CROP_REGISTERED')===!last,409);
  const registration=last?.registration || {method:body.method||null,subtype:body.subtype||null,referenceDate:body.referenceDate||null};
  const profile=profileFor(crop);
  requireThat(profile && profile.cultivationMethods.includes(registration.method) &&
    (profile.subTypes.length?profile.subTypes.includes(registration.subtype):registration.subtype===null));
  const businessDate=day(now);
  if(registration.referenceDate){
    const date=registration.referenceDate;
    requireThat(typeof date==='string' && /^\d{4}-\d\d-\d\d$/.test(date) && Number.isFinite(Date.parse(date)) &&
      new Date(date).toISOString().startsWith(date) && date<=businessDate);
  }
  const snapshot=readState(crop,rows);
  requireThat(snapshot.state.active,409);
  let observation;
  if(event==='DISEASE_DETECTED'){
    requireThat(body.modelResult && typeof body.modelResult==='object');
    const suspect=require('./adaptiveEvidence').prediction(profile.cropId,body.modelResult);
    evidence={...evidence,'condition.observation':{...suspect,at:now,source:'USER_SUBMITTED_MODEL_RESULT'}};
    observation={event,eventId,at:now,confirmed:false,reviewRequired:true,label:suspect.label||null};
  }
  if(event==='CROP_STAGE_UPDATED'){
    requireThat(snapshot.state.stages.some(s=>s.id===body.stage));
    observation={stage:body.stage,confidence:'FARMER_OBSERVED',at:now,eventId};
  }
  if(['CROP_OBSERVATION_RECORDED','PEST_REPORTED','DISEASE_OBSERVED'].includes(event)){
    requireThat(typeof body.note==='string' && body.note.trim() && body.note.length<=600);
    observation={note:body.note.trim(),at:now,eventId,event,confirmed:false};
  }
  const state=lifecycle(crop,registration,[...snapshot.state.history,...(observation?.stage?[observation]:[])]);
  let assessment=last?.assessment || null;
  const action=['TASK_COMPLETED','TASK_SKIPPED'].includes(event);
  if(action) requireThat(assessment && assessment.id===body.taskId && assessment.status==='pending' &&
    assessment.user===user && assessment.farmId===farm.farmId && assessment.crop===id,409);
  const base=basePlan({state,profile,farm,businessDate,evidence,tasks,version:version+1});
  if(observation && !observation.stage && event!=='DISEASE_DETECTED'){
    evidence={...evidence,'condition.observation':{status:'UNKNOWN',source:'MANUAL',at:now,eventId,confirmed:false}};
  }
  const change=revision({state,event,version,at:now,evidence,task:action?assessment:null});
  if(action || (observation?.stage && assessment?.status==='pending')){
    assessment={...assessment,status:event==='TASK_SKIPPED'?'skipped':'done',closedAt:now};
    change.affectedTasks=[assessment.id];
    change.changes.push({action:'FARMER_STATUS',status:assessment.status});
    change.reason='FARMER_RECORDED';
  }
  if(!assessment && base.assessments.length){
    const candidate=base.assessments[0];
    assessment={...candidate,id:key(user,farm.farmId,id,businessDate,candidate.category),
      crop:id,user,farmId:farm.farmId,cropName:crop.name,source:'system_generated',
      businessDate,createdAt:now,status:'pending',planVersion:base.version,knowledgeVersion:state.knowledgeVersion,
      ruleId:null,ruleVersion:null,evidenceRefs:[eventId],evidenceStatus:'UNKNOWN'};
  }
  if(observation && !observation.stage){
    change.reason='MANUAL_REVIEW_ONLY';
    change.explanation={en:'Observation saved. No diagnosis or treatment confirmed.',ta:'குறிப்பு பதிவானது. நோயோ சிகிச்சையோ உறுதி செய்யப்படவில்லை.'};
  }
  return {_id:id+':'+base.version,user,crop:id,farmId:farm.farmId,registration,eventId,requestKey,event,
    at:now,businessDate,version:base.version,base,change,observation,assessment};
}

// Insert-only CAS: two workers with the same previous version must target the same _id.
async function append(store,args){
  const row=propose(args);
  if(!row) return;
  try{await store.create(row);}
  catch(err){
    if(err.code!==11000) throw err;
    const prior=await store.findOne({_id:row._id,user:row.user,crop:row.crop,farmId:row.farmId,eventId:row.eventId}).lean();
    requireThat(prior?.requestKey===row.requestKey,409);
  }
}

async function evidenceFor({farm,crop,now}){
  const report=await require('../models/SoilReport').findOne({farmId:farm.farmId,userId:farm.userId}).sort({measurementDate:-1}).lean();
  const activities=await require('../models/Activity').find({user:crop.user,crop:crop._id,
    activityType:{$in:['watering','irrigation']}}).sort({date:-1}).limit(1).lean();
  return context({farm,crop,state:lifecycle(crop),report,activities,now});
}
module.exports={day,readState,propose,append,evidenceFor,requireThat};
