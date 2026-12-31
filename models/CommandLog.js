import mongoose from 'mongoose';

const commandLogSchema = new mongoose.Schema(
  {
    command: { type: String, required: true, index: true },
    senderID: { type: String, required: true },
    senderName: { type: String, default: '' },
    threadID: { type: String, required: true },
    args: { type: [String], default: [] },
    status: { type: String, enum: ['ok', 'error', 'denied', 'cooldown', 'banned'], default: 'ok' },
    detail: { type: String, default: '' },
  },
  { timestamps: true }
);

export default mongoose.models.CommandLog || mongoose.model('CommandLog', commandLogSchema);
