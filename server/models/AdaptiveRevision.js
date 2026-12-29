const mongoose = require('mongoose');
const { Schema } = mongoose;

// Append-only preview snapshots. Mongo's built-in _id index serializes each crop/version.
// A preview assessment is embedded so it cannot be selected by legacy task or pump consumers.
const revision = new Schema({
  _id:String, user:{type:Schema.Types.ObjectId,required:true}, crop:{type:Schema.Types.ObjectId,required:true},
  farmId:{type:String,required:true}, version:{type:Number,required:true},
  eventId:{type:String,required:true}, requestKey:String, event:String, at:Date, businessDate:String,
  registration:Schema.Types.Mixed, observation:Schema.Types.Mixed, change:Schema.Types.Mixed,
  base:Schema.Types.Mixed, assessment:Schema.Types.Mixed
},{versionKey:false,strict:'throw'});
revision.index({user:1,crop:1,version:-1});
revision.index({user:1,crop:1,eventId:1},{unique:true});
module.exports=mongoose.models.AdaptiveRevision || mongoose.model('AdaptiveRevision',revision);
