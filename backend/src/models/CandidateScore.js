import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  job: { type: mongoose.Schema.Types.ObjectId, ref: 'Job', required: true, index: true },
  application: { type: mongoose.Schema.Types.ObjectId, ref: 'Application', required: true, index: true },
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  rank: { type: Number, required: true },
  score: { type: Number, required: true, min: 0, max: 100 },
  criteria: { type: mongoose.Schema.Types.Mixed, required: true },
  weighted: { type: mongoose.Schema.Types.Mixed, required: true },
  weights: { type: mongoose.Schema.Types.Mixed, required: true },
  explanation: { type: String, required: true },
  match: { type: mongoose.Schema.Types.Mixed, default: null },
}, { timestamps: true });

schema.index({ job: 1, createdAt: -1 });
schema.index({ application: 1, createdAt: -1 });
export default mongoose.model('CandidateScore', schema);
