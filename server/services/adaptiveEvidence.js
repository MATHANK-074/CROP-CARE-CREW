const {buildSoilContext}=require('./soilInterpretationService');
const {historyState}=require('../utils/irrigationSafety');
const { fetchRawOpenMeteo } = require('../routes/weather');
const mapping=require('../../docs/farm-intelligence/crop-research/model_disease_mapping.json');
const unknown=()=>({status:'UNKNOWN'});
function freshness(at,now,maxAgeMs) {
  if(!at) return 'UNKNOWN';
  const age=Date.parse(now)-Date.parse(at);
  if(!Number.isFinite(age)||age<0) return 'INVALID';
  if(!(maxAgeMs>0)) return 'UNKNOWN';
  return age>maxAgeMs?'STALE':'VALID';
}

function prediction(cropId, input) {
  const info=mapping[cropId];
  const rejected=input && ((input.status && input.status!=='SUCCESS') ||
    (input.crop && String(input.crop).toLowerCase()!==cropId));
  const model=!rejected && info?.models.find(m=>m.modelId===(input?.modelId??input?.model_id));
  const label=model?.labels?.find(l=>l.index===(input.index??input.class_index) && l.label===(input.label??input.disease));
  const supported=!!label && model.organ!=null && model.organ===input.organ;
  return {status:'UNKNOWN',classification:label&&!label.healthy?'SUSPECTED':'UNCONFIRMED',
    confirmed:false,matched:!!label,supportedOrgan:supported,reviewRequired:true,
    modelId:model?.modelId,index:label?.index,label:label?.label,preferredRoutes:info?.preferredRoutes||[]};
}

function moisture(farm,binding,reading,now){
  // The existing device-only collection cannot establish this binding by itself.
  if(!binding || !reading || !binding.deviceId || binding.deviceId!==reading.deviceId ||
     binding.farmId!==farm.farmId || String(binding.userId)!==String(farm.userId)) return unknown();
  const value=reading.soilMoisture;
  if(value==null) return unknown();
  if(binding.unit!=='%' || !Number.isFinite(value)||value<0||value>100 || !binding.calibrationVerified)
    return {status:'INVALID'};
  return {status:freshness(reading.timestamp,now,binding.maxAgeMs),at:reading.timestamp,value,unit:'%'};
}

async function weather(farm,now,provider){
  const {latitude:lat,longitude:lon}=farm;
  if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180) return {};
  try{
    const fetchData = provider || ((latArg, lonArg, opts) => fetchRawOpenMeteo(latArg, lonArg, opts));
    const w=await fetchData(lat,lon,{raw:true,signal:AbortSignal.timeout(4000)});
    const time=w.current?.time;
    const stamp=time && Number.isFinite(w.utc_offset_seconds)?Date.parse(time+'Z')-w.utc_offset_seconds*1000:NaN;
    const at=Number.isFinite(stamp)?new Date(stamp).toISOString():null;
    const temperature=w.current?.temperature_2m;
    const observed=Number.isFinite(temperature)&&w.current_units?.temperature_2m==='°C'?
      {at,value:temperature,unit:'degC',status:freshness(at,now,w.current.interval*1000),kind:'PROVIDER_CURRENT'}:unknown();
    const forecast=w.daily?.time?.map((date,i)=>({date,mm:w.daily?.precipitation_sum?.[i]}))
      .filter(x=>Number.isFinite(x.mm)&&x.mm>=0);
    return {observed,forecast:w.daily_units?.precipitation_sum==='mm'&&forecast?.length?
      {status:'UNKNOWN',kind:'FORECAST',retrievedAt:now,timezone:w.timezone,values:forecast}:unknown()};
  }catch{return {};}
}

async function context({farm,crop,state,report,binding,reading,activities=[],now,provider,modelResult}){
  const scoped=report && report.farmId===farm.farmId && String(report.userId)===String(farm.userId);
  const soil=buildSoilContext(farm.farmId,scoped?report:null);
  const w=await weather(farm,now,provider);
  const history=historyState(crop,activities,new Date(now));
  const reportInfo=scoped?{id:report.soilReportId,source:soil.measurementSource,at:soil.dataFreshness,
    status:freshness(soil.dataFreshness,now,null),missing:soil.missingParameters}:unknown();
  if(scoped && ['n','p','k'].some(k=>{
    const m=soil.availableMeasurements[k];
    return m && (m.unit!=='kg/ha'||!Number.isFinite(m.value)||m.value<0);
  })) reportInfo.status='INVALID';
  return {'soil.report':reportInfo,'field.moisture':moisture(farm,binding,reading,now),
    'weather.current':w.observed||unknown(),'weather.forecast':w.forecast||unknown(),
    'weather.rainfall':unknown(),'history.irrigation':{value:history,status:history==='INVALID'?'INVALID':'UNKNOWN'},
    'condition.observation':{...prediction(state.cropId,modelResult),history:(crop.pestDiseaseHistory||[]).slice(-3)
      .map(x=>({id:String(x._id),at:x.date,kind:x.type,confirmed:false}))}};
}
module.exports={context,moisture,prediction,freshness};
