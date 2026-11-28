import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
  fileId: { type: mongoose.Schema.Types.ObjectId, required: true, unique: true },
  originalName: { type: String, required: true },
  contentType: { type: String, enum: ['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'], required: true },
  size: { type: Number, required: true, min: 1, max: 5 * 1024 * 1024 },
  sha256: { type: String, required: true },
  parsedAt: { type: Date, default: Date.now },
  textLength: { type: Number, required: true },
}, { timestamps: true });

export default mongoose.model('Resume', schema);
