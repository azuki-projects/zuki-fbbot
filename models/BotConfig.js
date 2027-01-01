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
    memberWelcomeEnabled: { type: Boolean, default: true },
    memberWelcomeMessage: {
      type: String,
      default: 'Welcome to {group}, {names}! Use {prefix}help to see commands and games.',
    },
    memberLeaveEnabled: { type: Boolean, default: true },
    memberLeaveMessage: { type: String, default: '{name} left {group}.' },
    memberKickMessage: { type: String, default: '{name} was removed from {group} by {actor}.' },
    prefix: { type: String, default: '!' },
    noPrefix: { type: Boolean, default: false },
    adminUids: { type: [String], default: [] },
    autoStart: { type: Boolean, default: true },
    desiredRunning: { type: Boolean, default: false },
    aiEnabled: { type: Boolean, default: true },
    aiName: { type: String, default: 'Zuki' },
    aiPersonality: {
      type: String,
      default:
        'Warm, witty, down-to-earth friend in a group chat. Speaks naturally like a real person using everyday phrasing, remembers who said what, picks up on the topic and mood, and never sounds robotic or overly formal.',
    },
    aiReplyLength: { type: String, default: 'short' },
    aiContinuousMode: { type: String, default: 'reply' },
    aiModel: { type: String, default: 'llama-3.3-70b-versatile' },
    aiVoice: { type: String, default: 'hannah' },
    aiTemperature: { type: Number, default: 0.85 },
    aiApiKey: { type: String, default: '' },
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
