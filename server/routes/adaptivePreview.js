// Mounted under the authenticated tasks router only with the explicit preview flag.
const router=require('express').Router();
const Crop=require('../models/Crop');
const Farm=require('../models/FarmPlot');
const Task=require('../models/Task');
const Store=require('../models/AdaptiveRevision');
const {profileFor}=require('../services/cropLifecycle');
const {day,readState,append,evidenceFor,requireThat}=require('../services/adaptivePreview');

const endpoint=fn=>async(req,res)=>{
  try{
    const user=String(req.user._id);
    const now=new Date().toISOString();
    const farms=await Farm.find({userId:user,cultivationStatus:'active'}).lean();
    const result=await fn(req,{user,now,farms});
    res.set('Cache-Control','private, no-store').json({...result,businessDate:day(now)});
  }catch(err){
    res.status(err.status||500).json({error:err.status===409?'VERSION_CONFLICT':'PREVIEW_UNAVAILABLE'});
  }
};

router.get('/',endpoint(async(req,{user,farms})=>{
  const crops=await Crop.find({user,status:{$in:['Growing','Planning']}}).lean();
  const tasks=[];
  for(const crop of crops.filter(profileFor)){
    const row=await Store.findOne({user,crop:crop._id}).sort({version:-1}).lean();
    if(row?.assessment && farms.some(f=>f.farmId===row.farmId) &&
       row.assessment.user===user && row.assessment.farmId===row.farmId &&
       row.assessment.crop===String(crop._id)) tasks.push({...row.assessment,version:row.version});
  }
  return {tasks};
}));

async function details(req,{user,now,farms}){
  const id=req.params.crop;
  requireThat(/^[a-f0-9]{24}$/i.test(id));
  const crop=await Crop.findOne({_id:id,user}).lean();
  requireThat(crop && profileFor(crop),404);
  const history=()=>Store.find({user,crop:id}).sort({version:1}).lean();
  let rows=await history();
  const bound=rows[0]?.farmId;
  const farm=farms.find(f=>f.farmId===(bound||req.body?.farmId));
  requireThat(!bound || (farm && rows.every(r=>r.farmId===bound)),404);
  if(req.method==='POST'){
    requireThat(farm && req.body?.farmId===farm.farmId,404);
    const tasks=await Task.find({user,crop:id,source:'user_created'}).select('_id crop source').lean();
    const evidence=await evidenceFor({crop,farm,now});
    await append(Store,{user,crop,farm,rows,body:req.body,now,evidence,tasks});
    rows=await history();
  }
  return {...readState(crop,rows),farms:farms.map(({name,farmId})=>({name,farmId}))};
}
router.get('/:crop',endpoint(details));
router.post('/:crop/events',endpoint(details));
module.exports=router;
