import mongoose from 'mongoose';
import BotConfig from '../models/BotConfig.js';
import User from '../models/User.js';
import Thread from '../models/Thread.js';
import CommandLog from '../models/CommandLog.js';
import { DEFAULT_CONFIG, ECONOMY_DEFAULTS } from '../data/config.js';
import { logger } from './logger.js';

let connected = false;
let lastError = '';

// Fallback volatile store used only when DBURI is missing or unreachable
const memory = {
  config: { ...DEFAULT_CONFIG },
  users: new Map(),
  threads: new Map(),
  commandLogs: [],
};

export async function connectDatabase() {
  const uri = (process.env.DBURI || '').trim();
  if (!uri) {
    connected = false;
    lastError = 'DBURI environment variable is not set.';
    logger.warn('database', 'DBURI is not set. Running in temporary memory mode until MongoDB URI is configured.');
    return { connected: false, mode: 'memory', error: lastError };
  }

  try {
    mongoose.set('strictQuery', true);
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 8000,
    });
    connected = true;
    lastError = '';
    logger.success('database', 'Connected to MongoDB via DBURI.');

    mongoose.connection.on('disconnected', () => {
      connected = false;
      logger.warn('database', 'MongoDB disconnected.');
    });
    mongoose.connection.on('reconnected', () => {
      connected = true;
      lastError = '';
      logger.success('database', 'MongoDB reconnected.');
    });

    // Ensure primary bot config exists on startup
    await getConfig();
    return { connected: true, mode: 'mongodb', error: '' };
  } catch (err) {
    connected = false;
    lastError = err?.message || 'Failed to connect to MongoDB.';
    logger.error('database', `MongoDB connection failed: ${lastError}`);
    return { connected: false, mode: 'memory', error: lastError };
  }
}

export function getDatabaseStatus() {
  return {
    connected: connected && mongoose.connection.readyState === 1,
    hasUri: Boolean((process.env.DBURI || '').trim()),
    mode: connected && mongoose.connection.readyState === 1 ? 'mongodb' : 'memory',
    error: lastError,
  };
}

function isMongoReady() {
  return connected && mongoose.connection.readyState === 1;
}

export async function getConfig() {
  if (isMongoReady()) {
    let doc = await BotConfig.findOne({ key: 'primary' }).lean();
    if (!doc) {
      doc = (await BotConfig.create(DEFAULT_CONFIG)).toObject();
    }
    return { ...DEFAULT_CONFIG, ...doc };
  }
  return { ...memory.config };
}

export async function saveConfig(patch) {
  const allowed = {};
  const fields = [
    'appState',
    'botName',
    'botNickname',
    'welcomeMessage',
    'prefix',
    'noPrefix',
    'adminUids',
    'autoStart',
    'online',
    'forceLogin',
    'updatePresence',
    'listenEvents',
    'selfListen',
    'selfListenEvent',
    'autoMarkDelivery',
    'autoMarkRead',
    'listenTyping',
    'autoReconnect',
    'emitReady',
    'randomUserAgent',
    'botUid',
    'lastStartedAt',
  ];
  for (const field of fields) {
    if (patch[field] !== undefined) {
      allowed[field] = patch[field];
    }
  }

  if (isMongoReady()) {
    const doc = await BotConfig.findOneAndUpdate(
      { key: 'primary' },
      { $set: allowed, $setOnInsert: { key: 'primary' } },
      { new: true, upsert: true }
    ).lean();
    return { ...DEFAULT_CONFIG, ...doc };
  }

  memory.config = { ...memory.config, ...allowed };
  return { ...memory.config };
}

function makeDefaultUser(uid, name = 'Messenger User') {
  return {
    uid: String(uid),
    name: String(name || 'Messenger User'),
    balance: ECONOMY_DEFAULTS.startingBalance,
    bank: 0,
    level: ECONOMY_DEFAULTS.startingLevel,
    xp: 0,
    streak: 0,
    job: 'Freelancer',
    lastDaily: null,
    lastWork: null,
    lastRob: null,
    wins: 0,
    losses: 0,
    totalWon: 0,
    totalLost: 0,
    commandsUsed: 0,
    inventory: [],
    shieldUntil: null,
    multiplierUntil: null,
    banned: false,
    banReason: '',
    bannedAt: null,
    bannedBy: '',
    resendOptOut: false,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}

export async function getOrCreateUser(uid, name = '') {
  const cleanUid = String(uid).trim();
  if (isMongoReady()) {
    let user = await User.findOne({ uid: cleanUid });
    if (!user) {
      user = await User.create(makeDefaultUser(cleanUid, name || 'Messenger User'));
    } else if (name && (!user.name || user.name === 'Messenger User')) {
      user.name = name;
      await user.save();
    }
    return user.toObject();
  }

  let existing = memory.users.get(cleanUid);
  if (!existing) {
    existing = makeDefaultUser(cleanUid, name || 'Messenger User');
    memory.users.set(cleanUid, existing);
  } else if (name && (!existing.name || existing.name === 'Messenger User')) {
    existing.name = name;
    existing.updatedAt = new Date();
  }
  return structuredClone(existing);
}

export async function saveUser(uid, updates) {
  const cleanUid = String(uid).trim();
  if (isMongoReady()) {
    const doc = await User.findOneAndUpdate(
      { uid: cleanUid },
      { $set: updates, $setOnInsert: { uid: cleanUid } },
      { new: true, upsert: true }
    ).lean();
    return doc;
  }

  const current = memory.users.get(cleanUid) || makeDefaultUser(cleanUid);
  const next = { ...current, ...updates, uid: cleanUid, updatedAt: new Date() };
  memory.users.set(cleanUid, next);
  return structuredClone(next);
}

export async function adjustUserBalance(uid, delta) {
  const user = await getOrCreateUser(uid);
  const nextBalance = Math.max(0, Math.floor((user.balance || 0) + Number(delta || 0)));
  return saveUser(uid, { balance: nextBalance });
}

export async function listUsers({ limit = 50, sortBy = 'wealth', bannedOnly = false } = {}) {
  const safeLimit = Math.min(Math.max(Number(limit) || 50, 1), 200);
  if (isMongoReady()) {
    const filter = bannedOnly ? { banned: true } : {};
    const docs = await User.find(filter).lean();
    return sortUsers(docs, sortBy).slice(0, safeLimit);
  }
  let arr = [...memory.users.values()].map((u) => structuredClone(u));
  if (bannedOnly) arr = arr.filter((u) => u.banned);
  return sortUsers(arr, sortBy).slice(0, safeLimit);
}

function sortUsers(users, sortBy) {
  const list = users.slice();
  if (sortBy === 'level') {
    list.sort((a, b) => (b.level || 1) - (a.level || 1) || (b.xp || 0) - (a.xp || 0));
  } else if (sortBy === 'wins') {
    list.sort((a, b) => (b.wins || 0) - (a.wins || 0) || (b.totalWon || 0) - (a.totalWon || 0));
  } else if (sortBy === 'commands') {
    list.sort((a, b) => (b.commandsUsed || 0) - (a.commandsUsed || 0));
  } else {
    list.sort((a, b) => (b.balance || 0) + (b.bank || 0) - ((a.balance || 0) + (a.bank || 0)));
  }
  return list;
}

export async function setUserBan(uid, banned, reason = '', bannedBy = 'dashboard') {
  const cleanUid = String(uid).trim();
  const patch = banned
    ? {
        banned: true,
        banReason: String(reason || 'Banned by administrator').slice(0, 240),
        bannedAt: new Date(),
        bannedBy: String(bannedBy || 'dashboard'),
      }
    : {
        banned: false,
        banReason: '',
        bannedAt: null,
        bannedBy: '',
      };
  return saveUser(cleanUid, patch);
}

export async function getOrCreateThread(threadID, defaults = {}) {
  const cleanId = String(threadID).trim();
  if (isMongoReady()) {
    let doc = await Thread.findOne({ threadID: cleanId });
    if (!doc) {
      doc = await Thread.create({
        threadID: cleanId,
        name: defaults.name || 'Group Chat',
        isGroup: defaults.isGroup !== undefined ? Boolean(defaults.isGroup) : true,
        prefixOverride: '',
        resendEnabled: true,
        autoNicknameSet: false,
        welcomeSent: false,
        messageCount: 0,
        lastActive: new Date(),
        banned: false,
        banReason: '',
        bannedAt: null,
        bannedBy: '',
      });
    } else if (defaults.name && (!doc.name || doc.name === 'Group Chat')) {
      doc.name = defaults.name;
      await doc.save();
    }
    return doc.toObject();
  }

  let existing = memory.threads.get(cleanId);
  if (!existing) {
    existing = {
      threadID: cleanId,
      name: defaults.name || 'Group Chat',
      isGroup: defaults.isGroup !== undefined ? Boolean(defaults.isGroup) : true,
      prefixOverride: '',
      resendEnabled: true,
      autoNicknameSet: false,
      welcomeSent: false,
      messageCount: 0,
      lastActive: new Date(),
      banned: false,
      banReason: '',
      bannedAt: null,
      bannedBy: '',
    };
    memory.threads.set(cleanId, existing);
  }
  return structuredClone(existing);
}

export async function saveThread(threadID, updates) {
  const cleanId = String(threadID).trim();
  if (isMongoReady()) {
    const doc = await Thread.findOneAndUpdate(
      { threadID: cleanId },
      { $set: updates, $setOnInsert: { threadID: cleanId } },
      { new: true, upsert: true }
    ).lean();
    return doc;
  }
  const current = memory.threads.get(cleanId) || { threadID: cleanId, name: 'Group Chat', isGroup: true };
  const next = { ...current, ...updates, threadID: cleanId };
  memory.threads.set(cleanId, next);
  return structuredClone(next);
}

export async function setThreadBan(threadID, banned, reason = '', bannedBy = 'dashboard') {
  const cleanId = String(threadID).trim();
  const patch = banned
    ? {
        banned: true,
        banReason: String(reason || 'Group chat banned by administrator').slice(0, 240),
        bannedAt: new Date(),
        bannedBy: String(bannedBy || 'dashboard'),
      }
    : {
        banned: false,
        banReason: '',
        bannedAt: null,
        bannedBy: '',
      };
  return saveThread(cleanId, patch);
}

export async function listThreads({ bannedOnly = false, limit = 100 } = {}) {
  const safeLimit = Math.min(Math.max(Number(limit) || 100, 1), 200);
  if (isMongoReady()) {
    const filter = bannedOnly ? { banned: true } : {};
    return Thread.find(filter).sort({ lastActive: -1 }).limit(safeLimit).lean();
  }
  let arr = [...memory.threads.values()].map((t) => structuredClone(t));
  if (bannedOnly) arr = arr.filter((t) => t.banned);
  arr.sort((a, b) => new Date(b.lastActive || 0) - new Date(a.lastActive || 0));
  return arr.slice(0, safeLimit);
}

export async function recordCommandLog(entry) {
  const payload = {
    command: String(entry.command || '').slice(0, 60),
    senderID: String(entry.senderID || '').slice(0, 40),
    senderName: String(entry.senderName || '').slice(0, 80),
    threadID: String(entry.threadID || '').slice(0, 40),
    args: Array.isArray(entry.args) ? entry.args.map((a) => String(a).slice(0, 80)).slice(0, 12) : [],
    status: ['ok', 'error', 'denied', 'cooldown', 'banned'].includes(entry.status) ? entry.status : 'ok',
    detail: String(entry.detail || '').slice(0, 200),
    createdAt: new Date(),
  };

  if (isMongoReady()) {
    try {
      await CommandLog.create(payload);
    } catch (err) {
      logger.warn('database', `Could not write command log: ${err.message}`);
    }
    return;
  }

  memory.commandLogs.unshift(payload);
  if (memory.commandLogs.length > 200) memory.commandLogs.pop();
}

export async function getStats() {
  if (isMongoReady()) {
    const [totalUsers, bannedUsers, totalThreads, bannedThreads, totalCommands] = await Promise.all([
      User.countDocuments({}),
      User.countDocuments({ banned: true }),
      Thread.countDocuments({}),
      Thread.countDocuments({ banned: true }),
      CommandLog.countDocuments({}),
    ]);
    return { totalUsers, bannedUsers, totalThreads, bannedThreads, totalCommands };
  }

  const users = [...memory.users.values()];
  const threads = [...memory.threads.values()];
  return {
    totalUsers: users.length,
    bannedUsers: users.filter((u) => u.banned).length,
    totalThreads: threads.length,
    bannedThreads: threads.filter((t) => t.banned).length,
    totalCommands: memory.commandLogs.length,
  };
}

export async function getRecentCommandLogs(limit = 30) {
  const safeLimit = Math.min(Math.max(Number(limit) || 30, 1), 100);
  if (isMongoReady()) {
    return CommandLog.find({}).sort({ createdAt: -1 }).limit(safeLimit).lean();
  }
  return memory.commandLogs.slice(0, safeLimit);
}
