import mongoose from 'mongoose';

const botConfigSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, default: 'primary' },
    appState: { type: [mongoose.Schema.Types.Mixed], default: [] },
    botName: { type: String, default: 'Mint Bot' },
    botNickname: { type: String, default: '[ ! ] Mint Bot' },
    welcomeMessage: {
      type: String,
      default:
        'Thank you for adding me to this group chat! Type {prefix}help to browse commands and economy games.',
    },
    prefix: { type: String, default: '!' },
    noPrefix: { type: Boolean, default: false },
    adminUids: { type: [String], default: [] },
    autoStart: { type: Boolean, default: true },
    online: { type: Boolean, default: true },
    forceLogin: { type: Boolean, default: true },
    updatePresence: { type: Boolean, default: true },
    listenEvents: { type: Boolean, default: true },
    selfListen: { type: Boolean, default: false },
    selfListenEvent: { type: Boolean, default: false },
    autoMarkDelivery: { type: Boolean, default: true },
    autoMarkRead: { type: Boolean, default: true },
    listenTyping: { type: Boolean, default: false },
    autoReconnect: { type: Boolean, default: true },
    emitReady: { type: Boolean, default: false },
    randomUserAgent: { type: Boolean, default: false },
    botUid: { type: String, default: '' },
    lastStartedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export default mongoose.models.BotConfig || mongoose.model('BotConfig', botConfigSchema);
