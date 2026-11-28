import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  recipient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  type: { type: String, required: true, trim: true },
  message: { type: String, required: true, trim: true },
  readAt: { type: Date, default: null },
  reference: { type: mongoose.Schema.Types.ObjectId, default: null },
  emailStatus: { type: String, enum: ['not_configured', 'sent', 'failed'], default: 'not_configured' },
  emailSentAt: { type: Date, default: null },
}, { timestamps: true });

schema.index({ recipient: 1, createdAt: -1 });
export default mongoose.model('Notification', schema);
