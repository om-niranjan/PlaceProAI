import mongoose from 'mongoose';
const schema=new mongoose.Schema({job:{type:mongoose.Schema.Types.ObjectId,ref:'Job',required:true,index:true},student:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true,index:true},status:{type:String,enum:['applied','screening','eligible','shortlisted','interview','selected','rejected'],default:'applied'},match:mongoose.Schema.Types.Mixed,eligibility:mongoose.Schema.Types.Mixed,interviewAt:Date},{timestamps:true});
schema.index({job:1,student:1},{unique:true});
schema.index({createdAt:-1});
export default mongoose.model('Application',schema);
