// Operator-only library. No route or startup hook. A five-day label alone is not evidence.
function preview(task, tracker, crop, activities) {
  if(!task || !tracker || !crop || !Array.isArray(activities) ||
     task.status!=='pending' || task.source!=='system_generated' || task.category!=='irrigation' ||
     task.generationType!=='individual_task' || task.priority!=='high' || task.completedDate ||
     String(task.user)!==String(crop.user) || String(task.crop)!==String(crop._id) ||
     tracker.generationType!=='daily_generation_tracker' || String(tracker.user)!==String(task.user) ||
     !tracker.dailyGeneration.taskIds.some(id=>String(id)===String(task._id)) ||
     task.title!=='URGENT - Water '+crop.name ||
     !task.description?.includes('No recent watering recorded (5 days since last irrigation)') ||
     crop.lastIrrigation || crop.irrigationHistory?.length || activities.length) return null;
  return {id:String(task._id),action:'REVIEW_FOR_SKIP',reason:'Legacy daily fallback signature. Confirm missing history and absence of farmer edits before skipping.'};
}
async function reconcile({Task,tracker,crop,activities,task,authorization}){
  const proposal=preview(task,tracker,crop,activities);
  if(!proposal || !authorization) return {dryRun:true,proposal};
  if(authorization.confirmation!=='SKIP_REVIEWED_LEGACY_TASK' || authorization.id!==proposal.id ||
     authorization.owner!==String(task.user) || authorization.farmerConfirmed!==true || !task.updatedAt) throw Error('Explicit authorization required');
  const result=await Task.updateOne({_id:task._id,user:task.user,crop:crop._id,status:'pending',
    source:'system_generated',category:'irrigation',generationType:'individual_task',priority:'high',
    title:task.title,description:task.description,updatedAt:task.updatedAt,completedDate:null},{$set:{status:'skipped'}});
  return {dryRun:false,proposal,changed:result.modifiedCount===1};
}
module.exports={preview,reconcile};
