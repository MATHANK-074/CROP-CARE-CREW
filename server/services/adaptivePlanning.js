const {events,fields,operators,actionTypes}=require('../knowledge/cropTaskKnowledge/shared/eventTypes.json');
const rules=require('../knowledge/cropTaskKnowledge/rules.json');
const {blockedBy}=require('./cultivationPlanner');

function current(item, at, hours) {
  const age=Date.parse(at)-Date.parse(item?.at);
  return item?.status==='VALID' && item.value!=null && Number.isFinite(age) && age>=0 &&
    Number.isFinite(hours) && hours>0 && age<=hours*3600000;
}

// Undefined propagates even through negation. Missing inputs never establish a negative.
function condition(node, evidence, at, hours, depth=0) {
  if (!node || depth>12 || !operators.includes(node.operator)) return undefined;
  const op=node.operator;
  if (op==='not') {
    const result=condition(node.condition,evidence,at,hours,depth+1);
    return result===undefined?undefined:!result;
  }
  if (op==='all'||op==='any') {
    if (!Array.isArray(node.conditions)||!node.conditions.length) return undefined;
    const results=node.conditions.map(x=>condition(x,evidence,at,hours,depth+1));
    if(results.includes(undefined)) return undefined;
    return op==='all'?results.every(Boolean):results.some(Boolean);
  }
  if(!fields.includes(node.field)) return undefined;
  const item=evidence[node.field];
  if(!current(item,at,hours)) return undefined;
  const a=item.value,b=node.value;
  if(op==='exists') return typeof b==='boolean'?b:undefined;
  if(op==='in') return Array.isArray(b) && b.length && b.every(v=>typeof v===typeof a)?b.includes(a):undefined;
  if(typeof a!==typeof b || !['number','string','boolean'].includes(typeof a)) return undefined;
  if(op==='equals') return a===b;
  if(op==='notEquals') return a!==b;
  if(!Number.isFinite(a)||!Number.isFinite(b)||!item.unit||item.unit!==node.unit) return undefined;
  return {greaterThan:a>b,greaterThanOrEqual:a>=b,lessThan:a<b,lessThanOrEqual:a<=b}[op];
}

function evaluateRule(rule,{event,state,task,evidence,at}) {
  const reason=blockedBy(rule,state);
  if(reason) return {reason};
  if (!events.includes(event)||!rule.triggerEvents.includes(event)) return {reason:'EVENT_MISMATCH'};
  if(task && (task.source!=='system_generated'||task.status!=='pending')) return {reason:'PROTECTED_TASK'};
  const hours=rule.freshness?.maxAgeHours;
  if(!rule.requiredEvidence.length || !rule.requiredEvidence.every(k=>fields.includes(k)&&current(evidence[k],at,hours)) ||
     !rule.preconditions.length || !rule.preconditions.every(n=>condition(n,evidence,at,hours)===true) ||
     !rule.contraindications.every(n=>condition(n,evidence,at,hours)===false)) return {reason:'EVIDENCE_BLOCKED'};
  if(!rule.proposedActions.every(a=>actionTypes.includes(a))) return {reason:'ACTION_BLOCKED'};
  if(rule.proposedActions.includes('RESUME_TASK') && (event!=='RECOVERY_CONFIRMED' ||
    !current(evidence['field.recovery'],at,hours) || evidence['field.recovery'].value!=='EXPERT_CONFIRMED')) return {reason:'RECOVERY_UNCONFIRMED'};
  return {reason:'REVIEW_PROPOSAL',actions:rule.proposedActions};
}

function revision(ctx) {
  const {event,state,at,version,evidence,task}=ctx;
  if(!events.includes(event)) throw new Error('Unknown event');
  const evaluations=rules.filter(r=>r.kind!=='cultivation' && [state.cropId,'all'].includes(r.cropId) &&
    r.triggerEvents.includes(event)).map(r=>({ruleId:r.ruleId,ruleVersion:r.ruleVersion,...evaluateRule(r,ctx)}));
  const changes=evaluations.flatMap(r=>(r.actions||[]).map(action=>({action,ruleId:r.ruleId})));
  return {kind:'WORKING',event,previousVersion:version,version:version+1,at,evidence,evaluations,changes,
    affectedTasks:changes.length&&task?[String(task._id)]:[],
    reason:changes.length?'REVIEW_REQUIRED':'NO_APPROVED_CHANGE',
    explanation:changes.length?{en:'Review proposed changes.',ta:'மாற்றங்களை ஆய்வு செய்யவும்.'}:
      {en:'No approved cultivation change. Record observations only.',ta:'அங்கீகரிக்கப்பட்ட மாற்றம் இல்லை. கவனித்ததை மட்டும் பதிவு செய்யவும்.'}};
}
module.exports={condition,evaluateRule,revision};
