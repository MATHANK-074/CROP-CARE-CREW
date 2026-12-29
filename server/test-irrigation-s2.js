const {test} = require('node:test');
const assert = require('node:assert/strict');
const {businessStart, historyState, assessment} = require('./utils/irrigationSafety');
const {ensureDailyTasksForUser, generateDailyTasksForCrop} = require('./services/dailyGeneration');
const {generateRecommendations} = require('./utils/taskRecommendationGenerator');
const Task = require('./models/Task');
const Activity = require('./models/Activity');
const Crop = require('./models/Crop');
const now = new Date('2026-12-21T18:30:00Z');
const crop = {_id:'111111111111111111111111',user:'222222222222222222222222',name:'Tomato',status:'Growing'};
test('India midnight and tracker setter agree',()=>{
  assert.equal(+businessStart(now),+now);
  assert.equal(+businessStart(+now-1),+now-86400000);
  assert.equal(+new Task({dailyGeneration:{date:now}}).dailyGeneration.date,+now);
});
test('unknown history and moisture give bilingual inspection only',()=>{
  const task=assessment(crop,[{title:'Check water',activityType:'maintenance'}],now,now);
  assert.equal(task.generationFactors.irrigationHistoryState,'UNKNOWN');
  assert.equal(task.category,'soil_management');
  assert.match(task.description,/மண்/);
  assert.equal(task.priority,'medium');
  assert.equal(new Task(task).validateSync(),undefined);
});
test('invalid dates and future records never become elapsed time',()=>{
  for (const date of ['bad','2026-02-31',new Date(NaN),null,new Date(+now+1)]) {
    assert.equal(historyState({...crop,irrigationHistory:[{date}]},[],now),'INVALID');
  }
});
test('typed activity or crop event today suppresses assessment, long interval never urgent',()=>{
  assert.equal(assessment(crop,[{activityType:'watering',date:now}],now,now),null);
  assert.equal(assessment({...crop,irrigationHistory:[{date:now}]},[],now,now),null);
  const task=assessment({...crop,lastIrrigation:'2020-01-01'},[],now,now);
  assert.equal(task.generationFactors.irrigationHistoryState,'RECORDED');
  assert.equal(task.priority,'medium');
});
test('owner and crop scoped history; no watering from growth stage or heat',async t=>{
  t.mock.method(Activity,'find',q=>{
    assert.equal(q.user,crop.user);assert.equal(q.crop,crop._id);
    return {sort:async()=>[]};
  });
  const tasks=await generateDailyTasksForCrop(crop,now,1,5,now);
  assert.equal(tasks.filter(x=>x.generationFactors?.irrigationHistoryState).length,1);
  t.mock.method(Task,'find',q=>({select:async()=>[]}));
  for(const user of [crop.user,'another']){
    const recs=await generateRecommendations({...crop,user,plantingDate:new Date()},{temp:46,daily:[]});
    assert.ok(recs.length);
    assert.ok(recs.every(r=>r.user===user && r.category!=='irrigation' && !/water|irrigat/i.test(r.description)));
  }
});
test('parallel requests share generation, repeat reads only pending owner tasks',async t=>{
  let tracker, inserts=0;
  t.mock.method(Task,'getTodaysGeneration',async()=>tracker);
  t.mock.method(Crop,'find',async q=>{assert.equal(q.user,crop.user);return [crop]});
  t.mock.method(Activity,'find',()=>({sort:async()=>[]}));
  t.mock.method(Task,'insertMany',async rows=>{inserts++;return rows.map(r=>new Task(r))});
  t.mock.method(Task.prototype,'save',async function(){tracker=this});
  t.mock.method(Task,'find',q=>{
    assert.equal(q.user,crop.user);
    if(inserts && q.status) assert.equal(q.status,'pending');
    return {populate:()=>({sort:async()=>[]})};
  });
  await Promise.all([ensureDailyTasksForUser(crop.user),ensureDailyTasksForUser(crop.user)]);
  assert.equal((await ensureDailyTasksForUser(crop.user)).generated,false);
  assert.equal(inserts,1);
});
