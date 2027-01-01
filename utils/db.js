import mongoose from 'mongoose';
import BotConfig from '../models/BotConfig.js';
import User from '../models/User.js';
import Thread from '../models/Thread.js';
import CommandLog from '../models/CommandLog.js';
import Quiz from '../models/Quiz.js';
import Garden from '../models/Garden.js';
import { DEFAULT_CONFIG, ECONOMY_DEFAULTS } from '../data/config.js';
import { DEFAULT_QUIZZES, QUIZ_DIFFICULTIES } from '../data/quizzes.js';
import { logger } from './logger.js';

let connected = false;
let lastError = '';

function normalizeQuestionText(text) {
  return String(text || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function makeMemoryQuiz(item, idx) {
  const now = new Date();
  return {
    _id: `mem_quiz_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 7)}`,
    question: String(item.question).trim(),
    normalizedQuestion: normalizeQuestionText(item.question),
    choices: item.choices.map((c) => String(c).trim()),
    answerIndex: Number(item.answerIndex),
    difficulty: QUIZ_DIFFICULTIES.includes(item.difficulty) ? item.difficulty : 'easy',
    category: String(item.category || 'General').trim() || 'General',
    type: 'multiple',
    createdAt: now,
    updatedAt: now,
  };
}

// Fallback volatile store used only when DBURI is missing or unreachable
const memory = {
  config: { ...DEFAULT_CONFIG },
  users: new Map(),
  threads: new Map(),
  commandLogs: [],
  quizzes: DEFAULT_QUIZZES.map((q, idx) => makeMemoryQuiz(q, idx)),
  gardens: new Map(),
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

    // Ensure primary bot config and default starter quizzes exist on startup
    await getConfig();
    const quizCount = await Quiz.countDocuments({});
    if (quizCount === 0) {
      await addQuizzes(DEFAULT_QUIZZES);
      logger.info('database', `Seeded ${DEFAULT_QUIZZES.length} starter quizzes into MongoDB.`);
    }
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
    'memberWelcomeEnabled',
    'memberWelcomeMessage',
    'memberLeaveEnabled',
    'memberLeaveMessage',
    'memberKickMessage',
    'prefix',
    'noPrefix',
    'adminUids',
    'autoStart',
    'desiredRunning',
    'aiEnabled',
    'aiName',
    'aiPersonality',
    'aiReplyLength',
    'aiContinuousMode',
    'aiModel',
    'aiVoice',
    'aiTemperature',
    'aiApiKey',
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
        antiLeaveEnabled: false,
        antiLeaveIgnored: [],
        antiNickEnabled: false,
        lockedNicknames: {},
        aiContinuous: false,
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
      antiLeaveEnabled: false,
      antiLeaveIgnored: [],
      antiNickEnabled: false,
      lockedNicknames: {},
      aiContinuous: false,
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

const ALLOWED_QUIZ_KEYS = new Set(['question', 'choices', 'answerIndex', 'difficulty', 'category']);

function validateQuizEntry(raw, index) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { error: `Item #${index + 1}: must be a JSON object.` };
  }

  const keys = Object.keys(raw);
  const extraKeys = keys.filter((k) => !ALLOWED_QUIZ_KEYS.has(k));
  if (extraKeys.length > 0) {
    return { error: `Item #${index + 1}: unexpected key(s): ${extraKeys.join(', ')}. Allowed: question, choices, answerIndex, difficulty, category.` };
  }
  const missingKeys = [...ALLOWED_QUIZ_KEYS].filter((k) => !(k in raw));
  if (missingKeys.length > 0) {
    return { error: `Item #${index + 1}: missing required key(s): ${missingKeys.join(', ')}.` };
  }

  if (typeof raw.question !== 'string') {
    return { error: `Item #${index + 1}: "question" must be a string.` };
  }
  const question = raw.question.trim();
  if (question.length < 3 || question.length > 400) {
    return { error: `Item #${index + 1}: "question" must be 3–400 characters.` };
  }

  if (!Array.isArray(raw.choices) || raw.choices.length !== 4) {
    return { error: `Item #${index + 1}: "choices" must be an array of strictly 4 strings (A, B, C, D).` };
  }
  const choices = [];
  const seenChoices = new Set();
  for (let cIdx = 0; cIdx < 4; cIdx += 1) {
    const val = raw.choices[cIdx];
    if (typeof val !== 'string') {
      return { error: `Item #${index + 1}: choices[${cIdx}] must be a string.` };
    }
    const trimmed = val.trim();
    if (!trimmed || trimmed.length > 180) {
      return { error: `Item #${index + 1}: choices[${cIdx}] must be 1–180 characters.` };
    }
    const norm = trimmed.toLowerCase();
    if (seenChoices.has(norm)) {
      return { error: `Item #${index + 1}: "choices" must be 4 unique strings (duplicate "${trimmed}").` };
    }
    seenChoices.add(norm);
    choices.push(trimmed);
  }

  if (
    typeof raw.answerIndex !== 'number' ||
    !Number.isInteger(raw.answerIndex) ||
    raw.answerIndex < 0 ||
    raw.answerIndex > 3
  ) {
    return { error: `Item #${index + 1}: "answerIndex" must be an integer 0, 1, 2, or 3 (A=0, B=1, C=2, D=3).` };
  }

  if (typeof raw.difficulty !== 'string' || !QUIZ_DIFFICULTIES.includes(raw.difficulty.trim().toLowerCase())) {
    return { error: `Item #${index + 1}: "difficulty" must be one of: ${QUIZ_DIFFICULTIES.join(', ')}.` };
  }
  const difficulty = raw.difficulty.trim().toLowerCase();

  if (typeof raw.category !== 'string') {
    return { error: `Item #${index + 1}: "category" must be a string.` };
  }
  const category = raw.category.trim();
  if (!category || category.length > 40) {
    return { error: `Item #${index + 1}: "category" must be 1–40 characters.` };
  }

  return {
    data: {
      question,
      normalizedQuestion: normalizeQuestionText(question),
      choices,
      answerIndex: raw.answerIndex,
      difficulty,
      category,
      type: 'multiple',
    },
  };
}

export async function addQuizzes(input) {
  const list = Array.isArray(input) ? input : [input];
  if (list.length === 0) {
    return { inserted: 0, skipped: 0, errors: ['No quizzes provided.'] };
  }
  if (list.length > 500) {
    return { inserted: 0, skipped: 0, errors: ['Maximum 500 quizzes per import.'] };
  }

  // Strict all-or-nothing validation before saving anything
  const validated = [];
  const errors = [];
  for (let i = 0; i < list.length; i += 1) {
    const checked = validateQuizEntry(list[i], i);
    if (checked.error) errors.push(checked.error);
    else validated.push(checked.data);
  }
  if (errors.length > 0) {
    return { inserted: 0, skipped: 0, errors, stats: await getQuizStats() };
  }

  let inserted = 0;
  let skipped = 0;

  if (isMongoReady()) {
    for (let i = 0; i < validated.length; i += 1) {
      try {
        await Quiz.create(validated[i]);
        inserted += 1;
      } catch (err) {
        if (err?.code === 11000) skipped += 1;
        else errors.push(`Item #${i + 1}: ${err?.message || 'Database error.'}`);
      }
    }
    return { inserted, skipped, errors, stats: await getQuizStats() };
  }

  const existingKeys = new Set(memory.quizzes.map((q) => q.normalizedQuestion));
  for (let i = 0; i < validated.length; i += 1) {
    if (existingKeys.has(validated[i].normalizedQuestion)) {
      skipped += 1;
      continue;
    }
    existingKeys.add(validated[i].normalizedQuestion);
    memory.quizzes.unshift(makeMemoryQuiz(validated[i], i));
    inserted += 1;
  }

  return { inserted, skipped, errors, stats: await getQuizStats() };
}

export async function listQuizzes({ difficulty = '', search = '', limit = 300 } = {}) {
  const safeLimit = Math.min(Math.max(Number(limit) || 300, 1), 1000);
  const diff = QUIZ_DIFFICULTIES.includes(String(difficulty || '').toLowerCase())
    ? String(difficulty).toLowerCase()
    : '';
  const q = String(search || '').trim().toLowerCase();

  let docs = [];
  if (isMongoReady()) {
    const filter = diff ? { difficulty: diff } : {};
    docs = await Quiz.find(filter).sort({ createdAt: -1 }).limit(safeLimit).lean();
  } else {
    docs = memory.quizzes
      .filter((item) => (!diff || item.difficulty === diff))
      .map((item) => structuredClone(item));
  }

  if (q) {
    docs = docs.filter(
      (item) =>
        item.question.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.choices.some((c) => c.toLowerCase().includes(q))
    );
  }
  return docs.slice(0, safeLimit);
}

export async function deleteQuiz(id) {
  const cleanId = String(id || '').trim();
  if (!cleanId) return false;
  if (isMongoReady()) {
    const res = await Quiz.deleteOne({ _id: cleanId });
    return res.deletedCount > 0;
  }
  const idx = memory.quizzes.findIndex((q) => String(q._id) === cleanId);
  if (idx < 0) return false;
  memory.quizzes.splice(idx, 1);
  return true;
}

export async function getQuizStats() {
  const stats = { total: 0, easy: 0, medium: 0, hard: 0, extreme: 0 };
  if (isMongoReady()) {
    const rows = await Quiz.aggregate([
      { $group: { _id: '$difficulty', count: { $sum: 1 } } },
    ]);
    for (const row of rows) {
      if (QUIZ_DIFFICULTIES.includes(row._id)) stats[row._id] = row.count;
      stats.total += row.count;
    }
    return stats;
  }

  for (const item of memory.quizzes) {
    if (QUIZ_DIFFICULTIES.includes(item.difficulty)) stats[item.difficulty] += 1;
    stats.total += 1;
  }
  return stats;
}

export async function pickRandomQuiz({ difficulty = '', excludeIds = [] } = {}) {
  const diff = QUIZ_DIFFICULTIES.includes(String(difficulty || '').toLowerCase())
    ? String(difficulty).toLowerCase()
    : '';
  const excluded = new Set((excludeIds || []).map((id) => String(id)));

  const all = await listQuizzes({ difficulty: diff, limit: 1000 });
  if (all.length === 0) return null;
  const fresh = all.filter((q) => !excluded.has(String(q._id)));
  const pool = fresh.length > 0 ? fresh : all;
  return pool[Math.floor(Math.random() * pool.length)];
}

function makeDefaultGarden(uid) {
  return {
    uid: String(uid).trim(),
    maxPlots: 6,
    nextFruitId: 1,
    seeds: { carrot: 3 },
    gear: { wateringcan: 1, sprinkler: 0 },
    plots: [],
    crate: [],
    stats: {
      totalSold: 0,
      totalHarvested: 0,
      heaviestKg: 0,
      heaviestName: '',
      petHatches: 0,
    },
    pet: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}

export async function getOrCreateGarden(uid) {
  const cleanUid = String(uid).trim();
  if (isMongoReady()) {
    let doc = await Garden.findOne({ uid: cleanUid });
    if (!doc) {
      doc = await Garden.create(makeDefaultGarden(cleanUid));
    }
    return doc.toObject();
  }

  let existing = memory.gardens.get(cleanUid);
  if (!existing) {
    existing = makeDefaultGarden(cleanUid);
    memory.gardens.set(cleanUid, existing);
  }
  return structuredClone(existing);
}

export async function saveGarden(uid, updates) {
  const cleanUid = String(uid).trim();
  if (isMongoReady()) {
    const doc = await Garden.findOneAndUpdate(
      { uid: cleanUid },
      { $set: updates, $setOnInsert: { uid: cleanUid } },
      { new: true, upsert: true }
    ).lean();
    return doc;
  }

  const current = memory.gardens.get(cleanUid) || makeDefaultGarden(cleanUid);
  const next = { ...current, ...updates, uid: cleanUid, updatedAt: new Date() };
  memory.gardens.set(cleanUid, next);
  return structuredClone(next);
}

export async function listGardens({ limit = 50 } = {}) {
  const safeLimit = Math.min(Math.max(Number(limit) || 50, 1), 200);
  if (isMongoReady()) {
    return Garden.find({}).limit(safeLimit).lean();
  }
  return [...memory.gardens.values()].slice(0, safeLimit).map((g) => structuredClone(g));
}
