import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  title: { type: String, required: true, trim: true },
  company: { type: String, required: true, trim: true },
  description: { type: String, default: '' },
  startAt: { type: Date, required: true },
  endAt: { type: Date, required: true },
  branches: [{ type: String, trim: true }],
  status: { type: String, enum: ['open', 'closed'], default: 'open', index: true },
}, { timestamps: true });

schema.index({ startAt: 1, status: 1 });
export default mongoose.model('PlacementDrive', schema);
