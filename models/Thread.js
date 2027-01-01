import mongoose from 'mongoose';

const threadSchema = new mongoose.Schema(
  {
    threadID: { type: String, required: true, unique: true, index: true },
    name: { type: String, default: 'Group Chat' },
    isGroup: { type: Boolean, default: true },
    prefixOverride: { type: String, default: '' },
    autoNicknameSet: { type: Boolean, default: false },
    welcomeSent: { type: Boolean, default: false },
    resendEnabled: { type: Boolean, default: true },
    antiLeaveEnabled: { type: Boolean, default: false },
    antiLeaveIgnored: { type: [String], default: [] },
    antiNickEnabled: { type: Boolean, default: false },
    lockedNicknames: { type: mongoose.Schema.Types.Mixed, default: {} },
    aiContinuous: { type: Boolean, default: false },
    messageCount: { type: Number, default: 0 },
    lastActive: { type: Date, default: Date.now },
    banned: { type: Boolean, default: false, index: true },
    banReason: { type: String, default: '' },
    bannedAt: { type: Date, default: null },
    bannedBy: { type: String, default: '' },
  },
  { timestamps: true }
);

export default mongoose.models.Thread || mongoose.model('Thread', threadSchema);
