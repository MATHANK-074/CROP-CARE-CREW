// Draft-07 schemas shared by the repository validation CLI.
const str = {type:'string',pattern:'\\S'};
const text = {type:'string',pattern:'[A-Za-z]'};
const tamil = {type:'string',pattern:'[஀-௿]'};
const nullable = {anyOf:[str,{type:'null'}]};
const flag = {const:false};
const list = (items,minItems=0) => ({type:'array',items,minItems,uniqueItems:true});
const one = (...values) => ({enum:values});
const obj = (properties,required=Object.keys(properties)) =>
  ({type:'object',properties,required,additionalProperties:false});
const crops = ['turmeric','tomato','potato','carrot','garlic','onion'];
const subtypes = ['small_aggregatum_onion','large_common_bulb_onion'];
const kinds = ['cultivation','adaptive','recovery','conflict'];
const events = ['CROP_REGISTERED','CROP_STAGE_UPDATED','DISEASE_DETECTED','DISEASE_OBSERVED',
  'SOIL_REPORT_UPDATED','WEATHER_UPDATED','SENSOR_READING_UPDATED','TASK_COMPLETED','TASK_SKIPPED',
  'CROP_HARVESTED','FIELD_INSPECTED','HARVEST_ESTIMATE_UPDATED',
  'DISEASE_CONFIRMED','PEST_REPORTED','CROP_OBSERVATION_RECORDED','RECOVERY_CONFIRMED'];
const fields = ['crop.stage','crop.method','crop.subtype','field.waterlogging','field.moisture',
  'weather.rainfall','soil.report','history.irrigation','task.state','field.recovery',
  'crop.plantingDate','crop.transplantDate','crop.harvestEstimate','condition.observation'];
const operators = ['equals','notEquals','greaterThan','greaterThanOrEqual','lessThan','lessThanOrEqual','in','exists','all','any','not'];
const actions = ['ADD_TASK','REASSESS_TASK','REPRIORITIZE_TASK','POSTPONE_TASK','CANCEL_OBSOLETE_TASK',
  'ADD_FOLLOWUP','RESUME_TASK','REQUEST_MANUAL_OBSERVATION','REQUEST_EXPERT_REVIEW'];
const sourceIds=list(str);
const approval = {evidenceStatus:one('UNVERIFIED','CONDITIONALLY_APPLICABLE','INSUFFICIENT_EVIDENCE','CONFLICTING_EVIDENCE','SOURCE_VERIFIED'),
  expertReviewStatus:{const:'PENDING'},productionApproved:flag,enabled:flag};
const sourceFields={id:str,org:str,crop:one(...crops),documentTitle:nullable,url:{type:'string',format:'uri',pattern:'^https://'},
  section:nullable,publicationDate:nullable,lastUpdated:nullable,accessDate:nullable,evidenceLocator:nullable,
  subtype:nullable,region:nullable,method:nullable,conditions:nullable,limitations:str,
  status:one('SOURCE_VERIFIED','UNVERIFIED','CONDITIONALLY_APPLICABLE')};
const source=obj({...sourceFields,titleScope:str,attemptedOn:str},Object.keys(sourceFields));
const model=obj({modelId:one('M03','M04','M05'),localDirectory:str,supportedCrop:one(...crops),organ:{type:'null'},
  mappingStatus:{const:'VERIFIED'},labels:list(obj({index:{type:'integer',minimum:0},label:str,healthy:{type:'boolean'}}),1)});
const coverage=obj({status:one('UNSUPPORTED','PARTIALLY_SUPPORTED'),models:list(model),
  preferredRoutes:list(str),routing:str,validationStatus:one('UNSUPPORTED','METADATA_ONLY'),limitations:str});
const note=obj({summary:str,sourceIds,status:one('PARTIAL','UNKNOWN','CONFLICTING')});
const stage=obj({id:str,indicator:nullable,sourceIds:list(str,1),subtype:nullable,method:str});
const condition=obj({id:str,kind:one('DISEASE','PEST'),name:str,indicator:nullable,sourceIds:list(str,1)});
const field=one(...fields);
const measurement=obj({field,unit:one('mm','%','degC','kg/ha','days','qualitative'),status:one('UNKNOWN','INVALID','STALE','CURRENT'),value:{type:['number','null']}});
const topics=['routine','irrigationAssessment','nutrientAssessment','environmentalStress','adaptivePlanning','recoveryMonitoring','harvest','postHarvest'];
const profile=obj({cropId:one(...crops),scientificName:str,commonName:text,tamilName:tamil,
  supportedVarieties:list(str,1),varietyStatus:{const:'PARTIAL'},cultivationMethods:list(str,1),
  subTypes:list(one(...subtypes)),diseaseModelCoverage:coverage.properties.status,sourceIds:list(str,1),
  lifecycle:list(stage,1),conditions:list(condition),environment:list(measurement),
  observationChannels:{const:['MANUAL','EXPERT_CONFIRMED']},predictionIsDiagnosis:flag,
  contexts:list(obj({subtype:nullable,method:str,sourceIds:list(str,1),scope:str})),
  topics:obj(Object.fromEntries(topics.map(k=>[k,note]))),ruleIds:list(str)});
const predicate={oneOf:[
  obj({field,operator:one('exists'),value:{type:'boolean'}}),
  obj({field,operator:one('equals','notEquals'),value:str}),
  obj({field,operator:one('in'),value:list(str,1)}),
  obj({field,operator:one(...operators.slice(2,6)),value:{type:'number'},unit:measurement.properties.unit}),
  obj({operator:one('all','any'),conditions:list({$ref:'#/definitions/predicate'},1)}),
  obj({operator:one('not'),condition:{$ref:'#/definitions/predicate'}})
]};
const rule=obj({ruleId:str,candidateRuleId:str,ruleVersion:{type:'string',pattern:'^[0-9]+\\.[0-9]+\\.[0-9]+$'},
  researchTrigger:str,kind:one(...kinds),cropId:one(...crops,'all'),subtype:nullable,varieties:list(str),methods:list(str),
  stages:list(str),conditionIds:list(str),scope:str,triggerEvents:list(one(...events),1),
  requiredEvidence:list(field,1),freshness:obj({maxAgeHours:{type:'null'},unknown:{const:'BLOCK'},invalid:{const:'BLOCK'},stale:{const:'BLOCK'}}),
  preconditions:list({$ref:'#/definitions/predicate'},1),contraindications:list({$ref:'#/definitions/predicate'}),
  proposedActions:list(one(...actions),1),recurrence:{const:'UNRESOLVED'},completionCriteria:str,
  followUp:str,description:obj({en:text,ta:tamil}),sourceIds,...approval});
rule.definitions={predicate};
const schemas={source,coverage,profile,rule,stage,condition,measurement,approval:obj(approval),
  vocabulary:obj({events:{const:events},fields:{const:fields},operators:{const:operators},actionTypes:{const:actions}})};
module.exports={schemas,crops,kinds,topics,events,fields,operators,actions};
