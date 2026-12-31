import mongoose from 'mongoose';

const inventoryItemSchema = new mongoose.Schema(
  {
    itemId: { type: String, required: true },
    qty: { type: Number, default: 1, min: 0 },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    uid: { type: String, required: true, unique: true, index: true },
    name: { type: String, default: 'Messenger User' },
    balance: { type: Number, default: 500, min: 0 },
    bank: { type: Number, default: 0, min: 0 },
    level: { type: Number, default: 1, min: 1 },
    xp: { type: Number, default: 0, min: 0 },
    streak: { type: Number, default: 0, min: 0 },
    job: { type: String, default: 'Freelancer' },
    lastDaily: { type: Date, default: null },
    lastWork: { type: Date, default: null },
    lastRob: { type: Date, default: null },
    wins: { type: Number, default: 0, min: 0 },
    losses: { type: Number, default: 0, min: 0 },
    totalWon: { type: Number, default: 0, min: 0 },
    totalLost: { type: Number, default: 0, min: 0 },
    commandsUsed: { type: Number, default: 0, min: 0 },
    inventory: { type: [inventoryItemSchema], default: [] },
    shieldUntil: { type: Date, default: null },
    multiplierUntil: { type: Date, default: null },
    banned: { type: Boolean, default: false, index: true },
    banReason: { type: String, default: '' },
    bannedAt: { type: Date, default: null },
    bannedBy: { type: String, default: '' },
    resendOptOut: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export default mongoose.models.User || mongoose.model('User', userSchema);
