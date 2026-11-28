import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  title: { type: String, required: true, trim: true, maxlength: 160 },
  message: { type: String, required: true, trim: true, maxlength: 5000 },
  audience: { type: String, enum: ['all', 'student', 'recruiter'], default: 'all', index: true },
  publishedAt: { type: Date, default: Date.now, index: true },
}, { timestamps: true });

export default mongoose.model('Announcement', schema);
