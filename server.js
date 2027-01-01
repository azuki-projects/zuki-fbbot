import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import express from 'express';
import {
  connectDatabase,
  getConfig,
  getDatabaseStatus,
  getRecentCommandLogs,
  getStats,
  listThreads,
  listUsers,
  saveConfig,
  saveThread,
  saveUser,
  getOrCreateUser,
  setThreadBan,
  setUserBan,
  addQuizzes,
  deleteQuiz,
  getQuizStats,
  listQuizzes,
} from './utils/db.js';
import { QUIZ_JSON_SKELETON } from './data/quizzes.js';
import { handleMcpJsonRpc, MCP_SERVER_INFO, MCP_TOOLS } from './mcp/quizTools.js';
import {
  downloadTrackToTemp,
  fetchTrackAudioResponse,
  formatTrackDuration,
  searchSongs,
} from './utils/music.js';
import {
  AI_PERSONALITY_PRESETS,
  GROQ_DEFAULT_MODELS,
  GROQ_TTS_VOICES,
  fetchGroqModels,
  generateZukiReply,
  generateZukiSpeech,
  maskApiKey,
  normalizeVoiceId,
  resolveGroqApiKey,
} from './utils/zuki.js';
import { sendReply } from './utils/messenger.js';
import { logger, logBus } from './utils/logger.js';
import {
  cleanString,
  hasNoSqlKeys,
  isValidUid,
  parseAdminUids,
  parseAppState,
  summarizeAppState,
} from './utils/validator.js';
import { getCommandList, loadCommands } from './handlers/commandHandler.js';
import { getBotApi, getBotStatus, restartBot, startBot, stopBot } from './handlers/botManager.js';

let BOT_VERSION = '1.0.0';
try {
  const pkg = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'package.json'), 'utf8'));
  if (pkg && typeof pkg.version === 'string' && pkg.version.trim()) {
    BOT_VERSION = pkg.version.trim();
  }
} catch {
  // Fallback to default version
}

const PORT = Number(process.env.PORT) || 3000;
const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const TOKEN_TTL_MS = 12 * 60 * 60 * 1000;
const activeTokens = new Map();
const sseTickets = new Map();

// Clean security headers (iframe-friendly for preview)
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; script-src 'self'; style-src 'self' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: https://*.mzstatic.com https://*.audius.co https://*.apple.com; media-src 'self' blob:; connect-src 'self'; base-uri 'self'; form-action 'self'"
  );
  next();
});

app.use(express.json({ limit: '2mb' }));

// Reject bodies with NoSQL operator keys on non-appstate routes
app.use('/api', (req, res, next) => {
  if (req.body && typeof req.body === 'object' && req.path !== '/config') {
    if (hasNoSqlKeys(req.body)) {
      return res.status(400).json({ error: 'Invalid input keys.' });
    }
  }
  next();
});

// Auth helpers
function hashPasscode(passcode, salt = crypto.randomBytes(16).toString('hex')) {
  const derived = crypto.scryptSync(String(passcode), salt, 64).toString('hex');
  return { hash: derived, salt };
}

function safeEqualHex(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function createSessionToken() {
  const payload = crypto.randomBytes(24).toString('hex');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('hex');
  const token = `${payload}.${sig}`;
  activeTokens.set(token, Date.now() + TOKEN_TTL_MS);
  return token;
}

function verifySessionToken(token) {
  if (!token || typeof token !== 'string') return false;
  const exp = activeTokens.get(token);
  if (!exp || exp < Date.now()) {
    activeTokens.delete(token);
    return false;
  }
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(parts[0]).digest('hex');
  return safeEqualHex(parts[1], expectedSig);
}

function extractBearer(req) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return '';
  return header.slice(7).trim();
}

function requireAuth(req, res, next) {
  const token = extractBearer(req);
  if (!verifySessionToken(token)) {
    return res.status(401).json({ error: 'Authentication required.' });
  }
  next();
}

// Salted scrypt hash for dashboard admin passcode (no env var required)
const ADMIN_PASSCODE_SALT = '5a1781607c0709f5419e43713f389ccc';
const ADMIN_PASSCODE_HASH =
  'c6b1d7c930e666533c491d6fc2e917aefb6bf9da41d042831c236d812fadcdf343fc0e42db5f980f1f3a1c6d65ed89cfbafc1ae9a7c66fbcad8ac826f7f56ccf';

function sanitizeAiConfig(config) {
  const dbKey = typeof config.aiApiKey === 'string' ? config.aiApiKey.trim() : '';
  const resolvedKey = resolveGroqApiKey(config);
  return {
    aiEnabled: config.aiEnabled !== false,
    aiName: config.aiName || 'Zuki',
    aiPersonality: config.aiPersonality || AI_PERSONALITY_PRESETS.friendly,
    aiReplyLength: ['short', 'balanced', 'long'].includes(config.aiReplyLength) ? config.aiReplyLength : 'short',
    aiContinuousMode: config.aiContinuousMode === 'continuous' ? 'continuous' : 'reply',
    aiModel: config.aiModel || 'llama-3.3-70b-versatile',
    aiVoice: normalizeVoiceId(config.aiVoice || 'hannah'),
    aiTemperature: Number.isFinite(Number(config.aiTemperature)) ? Number(config.aiTemperature) : 0.85,
    hasAiApiKey: Boolean(resolvedKey),
    aiApiKeyHint: maskApiKey(resolvedKey),
    aiApiKeySource: dbKey ? 'database' : process.env.GROQ_API_KEY ? 'env' : 'none',
  };
}

function sanitizeConfigForClient(config) {
  const summary = summarizeAppState(config.appState);
  return {
    botName: config.botName || 'Mint Bot',
    botNickname: config.botNickname || '[ ! ] Mint Bot',
    welcomeMessage: config.welcomeMessage || '',
    memberWelcomeEnabled: config.memberWelcomeEnabled !== false,
    memberWelcomeMessage:
      config.memberWelcomeMessage || 'Welcome to {group}, {names}! Use {prefix}help to see commands and games.',
    memberLeaveEnabled: config.memberLeaveEnabled !== false,
    memberLeaveMessage: config.memberLeaveMessage || '{name} left {group}.',
    memberKickMessage: config.memberKickMessage || '{name} was removed from {group} by {actor}.',
    prefix: config.prefix ?? '!',
    noPrefix: Boolean(config.noPrefix),
    adminUids: Array.isArray(config.adminUids) ? config.adminUids : [],
    autoStart: Boolean(config.autoStart),
    desiredRunning: Boolean(config.desiredRunning),
    ...sanitizeAiConfig(config),
    online: Boolean(config.online),
    forceLogin: Boolean(config.forceLogin),
    updatePresence: Boolean(config.updatePresence),
    listenEvents: Boolean(config.listenEvents),
    selfListen: Boolean(config.selfListen),
    selfListenEvent: Boolean(config.selfListenEvent),
    autoMarkDelivery: Boolean(config.autoMarkDelivery),
    autoMarkRead: Boolean(config.autoMarkRead),
    listenTyping: Boolean(config.listenTyping),
    autoReconnect: Boolean(config.autoReconnect),
    emitReady: Boolean(config.emitReady),
    randomUserAgent: Boolean(config.randomUserAgent),
    botUid: config.botUid || summary.cUser || '',
    lastStartedAt: config.lastStartedAt || null,
    appStateSummary: summary,
  };
}

// Public auth endpoints
app.get('/api/auth/state', (req, res) => {
  const token = extractBearer(req);
  const authenticated = verifySessionToken(token);
  res.json({
    mode: 'login',
    authenticated,
    dbMode: getDatabaseStatus().mode,
    botVersion: BOT_VERSION,
  });
});

app.post('/api/auth/login', (req, res) => {
  try {
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (!passcode) {
      return res.status(400).json({ error: 'Passcode is required.' });
    }

    const { hash } = hashPasscode(passcode, ADMIN_PASSCODE_SALT);
    if (!safeEqualHex(hash, ADMIN_PASSCODE_HASH)) {
      return res.status(401).json({ error: 'Incorrect passcode.' });
    }

    res.json({ ok: true, token: createSessionToken() });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/auth/logout', (req, res) => {
  const token = extractBearer(req);
  if (token) activeTokens.delete(token);
  res.json({ ok: true });
});

app.post('/api/auth/sse-ticket', requireAuth, (req, res) => {
  const ticket = crypto.randomBytes(20).toString('hex');
  sseTickets.set(ticket, Date.now() + 30000);
  res.json({ ticket });
});

// Protected SSE live log stream
app.get('/api/logs/stream', (req, res) => {
  const ticket = typeof req.query.ticket === 'string' ? req.query.ticket : '';
  const exp = sseTickets.get(ticket);
  sseTickets.delete(ticket);
  if (!exp || exp < Date.now()) {
    return res.status(401).json({ error: 'Invalid or expired stream ticket.' });
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  const onLog = (entry) => {
    res.write(`event: log\ndata: ${JSON.stringify(entry)}\n\n`);
  };
  const onClear = () => {
    res.write(`event: clear\ndata: {}\n\n`);
  };

  logBus.on('log', onLog);
  logBus.on('clear', onClear);

  const keepAlive = setInterval(() => {
    res.write(': ping\n\n');
  }, 20000);

  req.on('close', () => {
    clearInterval(keepAlive);
    logBus.off('log', onLog);
    logBus.off('clear', onClear);
  });
});

// Protected management endpoints
app.get('/api/overview', requireAuth, async (req, res) => {
  try {
    const [config, stats, recentCommands] = await Promise.all([
      getConfig(),
      getStats(),
      getRecentCommandLogs(15),
    ]);
    res.json({
      bot: getBotStatus(),
      database: getDatabaseStatus(),
      config: sanitizeConfigForClient(config),
      stats,
      recentCommands,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/config', requireAuth, async (req, res) => {
  try {
    const config = await getConfig();
    res.json({ config: sanitizeConfigForClient(config) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/config', requireAuth, async (req, res) => {
  try {
    const body = req.body || {};
    const patch = {};

    if (typeof body.botName === 'string') {
      patch.botName = cleanString(body.botName, 40) || 'Mint Bot';
    }
    if (typeof body.botNickname === 'string') {
      patch.botNickname = cleanString(body.botNickname, 64) || '[ ! ] Mint Bot';
    }
    if (typeof body.welcomeMessage === 'string') {
      patch.welcomeMessage = cleanString(body.welcomeMessage, 500);
    }
    if (typeof body.memberWelcomeMessage === 'string') {
      patch.memberWelcomeMessage = cleanString(body.memberWelcomeMessage, 500);
    }
    if (typeof body.memberLeaveMessage === 'string') {
      patch.memberLeaveMessage = cleanString(body.memberLeaveMessage, 500);
    }
    if (typeof body.memberKickMessage === 'string') {
      patch.memberKickMessage = cleanString(body.memberKickMessage, 500);
    }
    if (typeof body.prefix === 'string') {
      patch.prefix = cleanString(body.prefix, 6);
    }
    const booleanOptions = [
      'noPrefix',
      'memberWelcomeEnabled',
      'memberLeaveEnabled',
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
    ];
    for (const key of booleanOptions) {
      if (typeof body[key] === 'boolean') {
        patch[key] = body[key];
      }
    }
    if (body.adminUids !== undefined) {
      patch.adminUids = parseAdminUids(body.adminUids);
    }

    if (body.appState !== undefined && body.appState !== '' && body.appState !== null) {
      const sanitizedState = parseAppState(body.appState);
      patch.appState = sanitizedState;
      const summary = summarizeAppState(sanitizedState);
      if (summary.cUser) patch.botUid = summary.cUser;
    }

    const updated = await saveConfig(patch);
    logger.success('config', 'Bot configuration saved.');
    res.json({ ok: true, config: sanitizeConfigForClient(updated) });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.delete('/api/config/appstate', requireAuth, async (req, res) => {
  try {
    await stopBot();
    const updated = await saveConfig({ appState: [], botUid: '', desiredRunning: false });
    logger.warn('config', 'Saved AppState cleared.');
    res.json({ ok: true, config: sanitizeConfigForClient(updated) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/bot/start', requireAuth, async (req, res) => {
  const result = await startBot();
  if (result.ok) {
    await saveConfig({ desiredRunning: true });
    logger.info('startup', 'Saved bot state as RUNNING in database.');
  }
  res.status(result.ok ? 200 : 400).json(result);
});

app.post('/api/bot/stop', requireAuth, async (req, res) => {
  const result = await stopBot();
  await saveConfig({ desiredRunning: false });
  logger.info('startup', 'Saved bot state as STOPPED in database (will not auto-start on redeploy).');
  res.json(result);
});

app.post('/api/bot/restart', requireAuth, async (req, res) => {
  const result = await restartBot();
  if (result.ok) {
    await saveConfig({ desiredRunning: true });
    logger.info('startup', 'Saved bot state as RUNNING in database.');
  }
  res.status(result.ok ? 200 : 400).json(result);
});

app.get('/api/commands', requireAuth, (req, res) => {
  res.json({ commands: getCommandList() });
});

app.post('/api/commands/reload', requireAuth, async (req, res) => {
  const commands = await loadCommands();
  res.json({ ok: true, count: commands.length, commands });
});

app.get('/api/bans', requireAuth, async (req, res) => {
  try {
    const [users, threads] = await Promise.all([
      listUsers({ bannedOnly: true, limit: 200 }),
      listThreads({ bannedOnly: true, limit: 200 }),
    ]);
    res.json({ users, threads });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/bans', requireAuth, async (req, res) => {
  try {
    const type = req.body?.type === 'group' ? 'group' : 'user';
    const targetId = cleanString(String(req.body?.targetId || ''), 30);
    const reason = cleanString(req.body?.reason || '', 240) || 'Banned from management dashboard';

    if (!isValidUid(targetId)) {
      return res.status(400).json({ error: 'Provide a valid numeric Facebook UID or Thread ID.' });
    }

    if (type === 'group') {
      const record = await setThreadBan(targetId, true, reason, 'dashboard');
      logger.warn('ban', `Banned group chat ${targetId}: ${reason}`);
      return res.json({ ok: true, record });
    }

    const record = await setUserBan(targetId, true, reason, 'dashboard');
    logger.warn('ban', `Banned user ${targetId}: ${reason}`);
    res.json({ ok: true, record });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/bans/:type/:id', requireAuth, async (req, res) => {
  try {
    const type = req.params.type === 'group' ? 'group' : 'user';
    const targetId = cleanString(req.params.id, 30);
    if (!isValidUid(targetId)) {
      return res.status(400).json({ error: 'Invalid ID.' });
    }
    if (type === 'group') {
      const record = await setThreadBan(targetId, false);
      logger.success('ban', `Unbanned group chat ${targetId}.`);
      return res.json({ ok: true, record });
    }
    const record = await setUserBan(targetId, false);
    logger.success('ban', `Unbanned user ${targetId}.`);
    res.json({ ok: true, record });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/users', requireAuth, async (req, res) => {
  try {
    const sortBy = ['wealth', 'level', 'wins', 'commands'].includes(req.query.sort)
      ? req.query.sort
      : 'wealth';
    const users = await listUsers({ limit: 100, sortBy });
    res.json({ users });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/users/:uid/balance', requireAuth, async (req, res) => {
  try {
    const uid = cleanString(req.params.uid, 30);
    if (!isValidUid(uid)) return res.status(400).json({ error: 'Invalid UID.' });
    const amount = Math.floor(Number(req.body?.balance));
    const bank = req.body?.bank !== undefined ? Math.floor(Number(req.body.bank)) : undefined;
    if (!Number.isFinite(amount) || amount < 0) {
      return res.status(400).json({ error: 'Balance must be a non-negative number.' });
    }
    const current = await getOrCreateUser(uid);
    const updates = { balance: amount };
    if (bank !== undefined && Number.isFinite(bank) && bank >= 0) updates.bank = bank;
    const updated = await saveUser(uid, updates);
    logger.info('economy', `Updated balance for ${current.name} (${uid}) to ${amount}.`);
    res.json({ ok: true, user: updated });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/threads', requireAuth, async (req, res) => {
  try {
    const threads = await listThreads({ limit: 100 });
    res.json({ threads });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/threads/:threadID/prefix', requireAuth, async (req, res) => {
  try {
    const threadID = cleanString(req.params.threadID, 30);
    if (!isValidUid(threadID)) return res.status(400).json({ error: 'Invalid Thread ID.' });
    const prefixOverride = cleanString(req.body?.prefixOverride || '', 6);
    const updated = await saveThread(threadID, { prefixOverride });
    logger.info('thread', `Prefix override for ${threadID} set to "${prefixOverride || 'default'}".`);
    res.json({ ok: true, thread: updated });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/threads/:threadID/protections', requireAuth, async (req, res) => {
  try {
    const threadID = cleanString(req.params.threadID, 30);
    if (!isValidUid(threadID)) return res.status(400).json({ error: 'Invalid Thread ID.' });
    const patch = {};
    if (typeof req.body?.antiLeaveEnabled === 'boolean') {
      patch.antiLeaveEnabled = req.body.antiLeaveEnabled;
    }
    if (typeof req.body?.aiContinuous === 'boolean') {
      patch.aiContinuous = req.body.aiContinuous;
    }
    if (req.body?.antiNickEnabled === false) {
      patch.antiNickEnabled = false;
      patch.lockedNicknames = {};
    }
    if (Object.keys(patch).length === 0) {
      return res.status(400).json({ error: 'No valid protection update provided.' });
    }
    const updated = await saveThread(threadID, patch);
    logger.info('thread', `Updated protections for ${threadID}: ${JSON.stringify(patch)}`);
    res.json({ ok: true, thread: updated });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Zuki AI (Groq) routes
app.get('/api/ai/config', requireAuth, async (req, res) => {
  try {
    const config = await getConfig();
    res.json({
      ai: sanitizeAiConfig(config),
      models: GROQ_DEFAULT_MODELS,
      voices: GROQ_TTS_VOICES,
      presets: AI_PERSONALITY_PRESETS,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/ai/config', requireAuth, async (req, res) => {
  try {
    const body = req.body || {};
    const patch = {};
    if (typeof body.aiEnabled === 'boolean') patch.aiEnabled = body.aiEnabled;
    if (typeof body.aiName === 'string') patch.aiName = cleanString(body.aiName, 32) || 'Zuki';
    if (typeof body.aiPersonality === 'string') {
      patch.aiPersonality = cleanString(body.aiPersonality, 1500) || AI_PERSONALITY_PRESETS.friendly;
    }
    if (['short', 'balanced', 'long'].includes(String(body.aiReplyLength || '').toLowerCase())) {
      patch.aiReplyLength = String(body.aiReplyLength).toLowerCase();
    }
    if (['reply', 'continuous'].includes(String(body.aiContinuousMode || '').toLowerCase())) {
      patch.aiContinuousMode = String(body.aiContinuousMode).toLowerCase();
    }
    if (typeof body.aiModel === 'string' && body.aiModel.trim()) {
      const cleanModel = body.aiModel.trim().slice(0, 120);
      if (/^[a-zA-Z0-9._:/-]+$/.test(cleanModel)) {
        patch.aiModel = cleanModel;
      }
    }
    if (typeof body.aiVoice === 'string' && body.aiVoice.trim()) {
      patch.aiVoice = normalizeVoiceId(body.aiVoice);
    }
    if (body.aiTemperature !== undefined) {
      const t = Number(body.aiTemperature);
      if (Number.isFinite(t)) patch.aiTemperature = Math.min(Math.max(t, 0), 1.5);
    }
    if (typeof body.aiApiKey === 'string' && body.aiApiKey.trim()) {
      const cleanKey = body.aiApiKey.trim().slice(0, 240);
      if (cleanKey.length < 10) {
        return res.status(400).json({ error: 'Groq API key looks too short.' });
      }
      patch.aiApiKey = cleanKey;
    }

    const updated = await saveConfig(patch);
    logger.success('ai', `Zuki AI settings saved (model: ${updated.aiModel}).`);
    res.json({ ok: true, ai: sanitizeAiConfig(updated) });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.delete('/api/ai/key', requireAuth, async (req, res) => {
  try {
    const updated = await saveConfig({ aiApiKey: '' });
    logger.warn('ai', 'Saved Groq API key cleared from database.');
    res.json({ ok: true, ai: sanitizeAiConfig(updated) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/ai/models', requireAuth, async (req, res) => {
  try {
    const config = await getConfig();
    const typedKey = typeof req.body?.apiKey === 'string' ? req.body.apiKey.trim() : '';
    const apiKey = typedKey || resolveGroqApiKey(config);
    const models = await fetchGroqModels(apiKey);
    res.json({ ok: true, models });
  } catch (err) {
    res.status(400).json({ error: err?.message || 'Could not load Groq models.' });
  }
});

app.post('/api/ai/test', requireAuth, async (req, res) => {
  try {
    const config = await getConfig();
    const body = req.body || {};
    const testConfig = {
      ...config,
      aiName: typeof body.aiName === 'string' && body.aiName.trim() ? cleanString(body.aiName, 32) : config.aiName,
      aiPersonality:
        typeof body.aiPersonality === 'string' && body.aiPersonality.trim()
          ? cleanString(body.aiPersonality, 1500)
          : config.aiPersonality,
      aiReplyLength: ['short', 'balanced', 'long'].includes(String(body.aiReplyLength || '').toLowerCase())
        ? String(body.aiReplyLength).toLowerCase()
        : config.aiReplyLength,
      aiModel:
        typeof body.aiModel === 'string' && body.aiModel.trim() && /^[a-zA-Z0-9._:/-]+$/.test(body.aiModel.trim())
          ? body.aiModel.trim().slice(0, 120)
          : config.aiModel,
      aiTemperature:
        body.aiTemperature !== undefined && Number.isFinite(Number(body.aiTemperature))
          ? Math.min(Math.max(Number(body.aiTemperature), 0), 1.5)
          : config.aiTemperature,
    };
    const prompt = cleanString(String(body.prompt || 'Hey, what are we talking about today?'), 400);
    const speakerName = cleanString(String(body.speakerName || 'Alex'), 40) || 'Alex';
    const apiKeyOverride = typeof body.apiKey === 'string' ? body.apiKey.trim() : '';

    const result = await generateZukiReply({
      config: testConfig,
      threadID: 'dashboard_test',
      speakerName,
      userMessage: prompt,
      isGroup: true,
      saveToMemory: false,
      apiKeyOverride,
    });
    res.json({ ok: true, ...result });
  } catch (err) {
    res.status(400).json({ error: err?.message || 'Groq test failed.' });
  }
});

app.post('/api/ai/voice-test', requireAuth, async (req, res) => {
  try {
    const config = await getConfig();
    const body = req.body || {};
    const typedKey = typeof body.apiKey === 'string' ? body.apiKey.trim() : '';
    const apiKey = typedKey || resolveGroqApiKey(config);
    const voice = normalizeVoiceId(body.voice || config.aiVoice || 'hannah');
    const text = cleanString(
      String(body.text || `Hey! This is ${config.aiName || 'Zuki'} testing voice playback.`),
      220
    );
    const speech = await generateZukiSpeech({ apiKey, text, voice });
    res.setHeader('Content-Type', 'audio/wav');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Zuki-Voice', speech.voice);
    res.send(speech.buffer);
  } catch (err) {
    res.status(400).json({ error: err?.message || 'Groq voice test failed.' });
  }
});

app.get('/api/quizzes', requireAuth, async (req, res) => {
  try {
    const difficulty = cleanString(String(req.query.difficulty || ''), 20).toLowerCase();
    const search = cleanString(String(req.query.search || ''), 80);
    const [quizzes, stats] = await Promise.all([
      listQuizzes({ difficulty, search, limit: 300 }),
      getQuizStats(),
    ]);
    res.json({ quizzes, stats, skeleton: QUIZ_JSON_SKELETON });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/quizzes/import', requireAuth, async (req, res) => {
  try {
    let parsed = req.body?.quizzes;
    if (parsed === undefined && typeof req.body?.rawJson === 'string') {
      const raw = req.body.rawJson.trim();
      if (!raw) {
        return res.status(400).json({ error: 'Paste JSON or upload a .json file first.' });
      }
      try {
        parsed = JSON.parse(raw);
      } catch (parseErr) {
        return res.status(400).json({ error: `Invalid JSON syntax: ${parseErr.message}` });
      }
    } else if (parsed === undefined && req.body && (req.body.question || Array.isArray(req.body))) {
      parsed = req.body;
    }

    if (!parsed || typeof parsed !== 'object') {
      return res.status(400).json({ error: 'Provide a quiz JSON object or an array of quiz objects.' });
    }

    const result = await addQuizzes(parsed);
    if (result.errors.length > 0) {
      return res.status(400).json({ ok: false, ...result, error: result.errors[0] });
    }
    if (result.inserted > 0) {
      logger.success('quiz', `Saved ${result.inserted} quiz(zes) (${result.skipped} duplicate skipped).`);
    }
    res.json({ ok: true, ...result });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/quizzes/:id', requireAuth, async (req, res) => {
  try {
    const id = cleanString(String(req.params.id || ''), 64);
    if (!id) return res.status(400).json({ error: 'Invalid quiz ID.' });
    const removed = await deleteQuiz(id);
    if (!removed) return res.status(404).json({ error: 'Quiz not found.' });
    logger.info('quiz', `Deleted quiz ${id}.`);
    res.json({ ok: true, stats: await getQuizStats() });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// MCP JSON-RPC 2.0 endpoint for AI quiz management (no API key required)
app.get('/mcp', (req, res) => {
  res.json({
    server: MCP_SERVER_INFO,
    transport: 'streamable-http',
    endpoint: '/mcp',
    tools: MCP_TOOLS.map((t) => ({ name: t.name, description: t.description })),
  });
});

app.post('/mcp', async (req, res) => {
  try {
    if (Array.isArray(req.body)) {
      const responses = [];
      for (const item of req.body) {
        const result = await handleMcpJsonRpc(item);
        if (result !== null) responses.push(result);
      }
      return res.json(responses);
    }
    const response = await handleMcpJsonRpc(req.body);
    if (response === null) {
      return res.status(202).end();
    }
    res.json(response);
  } catch (err) {
    res.status(500).json({
      jsonrpc: '2.0',
      id: null,
      error: { code: -32603, message: err?.message || 'Internal MCP error.' },
    });
  }
});

app.post('/api/song/search', requireAuth, async (req, res) => {
  try {
    const query = cleanString(String(req.body?.query || ''), 120);
    const source = ['audius', 'itunes', 'auto'].includes(String(req.body?.source || '').toLowerCase())
      ? String(req.body.source).toLowerCase()
      : 'audius';
    if (!query) {
      return res.status(400).json({ error: 'Enter a song title or artist name.' });
    }
    const results = await searchSongs(query, { source, limit: 10 });
    res.json({ ok: true, results });
  } catch (err) {
    res.status(500).json({ error: err?.message || 'Song search failed.' });
  }
});

app.post('/api/song/stream', requireAuth, async (req, res) => {
  try {
    const track = req.body?.track;
    if (!track || typeof track !== 'object') {
      return res.status(400).json({ error: 'Missing track payload.' });
    }
    const upstream = await fetchTrackAudioResponse(track);
    const contentType = upstream.headers.get('content-type') || track.contentType || 'audio/mpeg';
    res.setHeader('Content-Type', contentType.includes('m4') ? 'audio/mp4' : 'audio/mpeg');
    res.setHeader('Cache-Control', 'no-store');
    await pipeline(Readable.fromWeb(upstream.body), res);
  } catch (err) {
    if (!res.headersSent) {
      res.status(400).json({ error: err?.message || 'Could not stream audio preview.' });
    }
  }
});

app.post('/api/song/send-test', requireAuth, async (req, res) => {
  try {
    const threadID = cleanString(String(req.body?.threadID || ''), 30);
    const track = req.body?.track;
    if (!isValidUid(threadID)) {
      return res.status(400).json({ error: 'Provide a valid numeric Facebook Thread ID.' });
    }
    if (!track || typeof track !== 'object' || !track.streamUrl) {
      return res.status(400).json({ error: 'Select a track to send.' });
    }
    const botApi = getBotApi();
    if (!botApi) {
      return res.status(400).json({ error: 'Start the bot first before sending a test song to a GC.' });
    }
    const downloaded = await downloadTrackToTemp(track);
    let sent = false;
    try {
      const audioStream = fs.createReadStream(downloaded.filePath);
      audioStream.on('error', () => {});
      await sendReply(
        botApi,
        {
          body: '',
          attachment: audioStream,
        },
        threadID
      );
      sent = true;
    } finally {
      await downloaded.cleanup();
    }
    if (sent) {
      const infoText = `🎵 ${cleanString(track.title || 'Song', 120)}\n⏱ ${formatTrackDuration(track.durationSec)}`;
      await sendReply(botApi, { body: infoText }, threadID);
    }
    logger.success('song', `Sent test song "${track.title}" to thread ${threadID}.`);
    res.json({ ok: true, sizeBytes: downloaded.sizeBytes });
  } catch (err) {
    res.status(400).json({ error: err?.message || 'Failed to send test song.' });
  }
});

app.get('/api/logs', requireAuth, (req, res) => {
  res.json({ logs: logger.getAll() });
});

app.delete('/api/logs', requireAuth, (req, res) => {
  logger.clear();
  res.json({ ok: true });
});

// Pure HTML static frontend
const publicDir = path.resolve(process.cwd(), 'public');
app.use(express.static(publicDir, { extensions: ['html'] }));

app.get('*', (req, res) => {
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ error: 'Endpoint not found.' });
  }
  res.sendFile(path.join(publicDir, 'index.html'));
});

async function bootstrap() {
  logger.info('server', 'Initializing Messenger Bot Console...');
  await connectDatabase();
  await loadCommands();

  const config = await getConfig();
  if (
    config.autoStart &&
    config.desiredRunning === true &&
    Array.isArray(config.appState) &&
    config.appState.length > 0
  ) {
    logger.info('startup', 'Saved AppState detected with bot state RUNNING. Connecting ws3-fca...');
    startBot().catch((err) => logger.error('startup', err?.message || String(err)));
  } else if (Array.isArray(config.appState) && config.appState.length > 0) {
    logger.info(
      'startup',
      `Skipping auto-start (autoStart=${Boolean(config.autoStart)}, desiredRunning=${Boolean(config.desiredRunning)}).`
    );
  }

  app.listen(PORT, '0.0.0.0', () => {
    logger.success('server', `Server listening on http://localhost:${PORT}`);
  });
}

process.on('SIGINT', async () => {
  await stopBot();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  await stopBot();
  process.exit(0);
});

bootstrap();
