import { createRequire } from 'node:module';
import { getConfig, saveConfig } from '../utils/db.js';
import { logger } from '../utils/logger.js';
import { summarizeAppState } from '../utils/validator.js';
import { loadCommands, handleMessage, getCommandList } from './commandHandler.js';
import { handleEvent } from './eventHandler.js';
import { cacheMessageForResend, handleMessageUnsend } from '../cmds/resend.js';

const require = createRequire(import.meta.url);
const { login } = require('ws3-fca');

const state = {
  status: 'stopped', // 'stopped' | 'starting' | 'running' | 'error'
  lastError: '',
  startedAt: null,
  botUid: '',
  api: null,
  emitter: null,
  commandsExecuted: 0,
  commandErrors: 0,
  messagesReceived: 0,
  eventsReceived: 0,
};

function loginWithWs3(appState, options) {
  return new Promise((resolve, reject) => {
    let settled = false;
    const timeout = setTimeout(() => {
      if (!settled) {
        settled = true;
        reject(new Error('Login timed out after 30 seconds. Check your appstate cookies and network.'));
      }
    }, 30000);

    try {
      login({ appState }, options, (err, api) => {
        clearTimeout(timeout);
        if (settled) return;
        settled = true;
        if (err) reject(err);
        else resolve(api);
      });
    } catch (err) {
      clearTimeout(timeout);
      if (!settled) {
        settled = true;
        reject(err);
      }
    }
  });
}

export async function startBot() {
  if (state.status === 'running' || state.status === 'starting') {
    return { ok: false, message: `Bot is already ${state.status}.`, status: getBotStatus() };
  }

  const config = await getConfig();
  if (!Array.isArray(config.appState) || config.appState.length === 0) {
    state.status = 'error';
    state.lastError = 'No AppState saved yet. Paste your Facebook AppState JSON in Settings first.';
    logger.warn('bot', state.lastError);
    return { ok: false, message: state.lastError, status: getBotStatus() };
  }

  state.status = 'starting';
  state.lastError = '';
  logger.info('bot', 'Starting ws3-fca session...');

  try {
    await loadCommands();

    const api = await loginWithWs3(config.appState, {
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
    });

    const botUid = String(api.getCurrentUserID?.() || summarizeAppState(config.appState).cUser || '');
    state.api = api;
    state.botUid = botUid;
    state.startedAt = new Date().toISOString();
    state.status = 'running';

    await saveConfig({
      botUid,
      lastStartedAt: new Date(),
    });

    logger.success('bot', `Logged in with ws3-fca as UID ${botUid || 'unknown'}.`);

    const emitter = await api.listenMqtt(async (err, event) => {
      if (err) {
        logger.error('mqtt', err?.message || String(err));
        return;
      }
      if (!event) return;

      if (event.type === 'message' || event.type === 'message_reply') {
        state.messagesReceived += 1;
        cacheMessageForResend(event, botUid);
        await handleMessage({
          api,
          event,
          botUid,
          onCommandStat: (ok) => {
            if (ok) state.commandsExecuted += 1;
            else state.commandErrors += 1;
          },
        });
      } else if (event.type === 'message_unsend') {
        state.eventsReceived += 1;
        await handleMessageUnsend({ api, event, botUid });
      } else if (event.type === 'event') {
        state.eventsReceived += 1;
        await handleEvent({ api, event, botUid });
      }
    });

    state.emitter = emitter || null;
    if (emitter && typeof emitter.on === 'function') {
      emitter.on('error', (err) => {
        logger.error('mqtt', err?.message || String(err));
      });
      emitter.on('stop', () => {
        logger.info('mqtt', 'MQTT listener stopped.');
      });
    }

    return { ok: true, message: 'Bot started and listening on Messenger.', status: getBotStatus() };
  } catch (err) {
    state.api = null;
    state.emitter = null;
    state.status = 'error';
    state.lastError = err?.message || (typeof err === 'object' ? JSON.stringify(err) : String(err));
    logger.error('bot', `Failed to start bot: ${state.lastError}`);
    return { ok: false, message: state.lastError, status: getBotStatus() };
  }
}

export async function stopBot() {
  if (state.status === 'stopped') {
    return { ok: true, message: 'Bot is already stopped.', status: getBotStatus() };
  }

  logger.info('bot', 'Stopping bot listener...');

  try {
    if (state.emitter && typeof state.emitter.stop === 'function') {
      state.emitter.stop();
    }
  } catch (err) {
    logger.warn('bot', `Listener shutdown notice: ${err?.message || err}`);
  }

  state.emitter = null;
  state.api = null;
  state.status = 'stopped';
  state.startedAt = null;
  logger.success('bot', 'Bot stopped cleanly.');

  return { ok: true, message: 'Bot stopped.', status: getBotStatus() };
}

export async function restartBot() {
  await stopBot();
  return startBot();
}

export function getBotApi() {
  return state.api;
}

export function getBotStatus() {
  const uptimeMs = state.startedAt ? Date.now() - new Date(state.startedAt).getTime() : 0;
  return {
    status: state.status,
    botUid: state.botUid,
    startedAt: state.startedAt,
    uptimeMs,
    lastError: state.lastError,
    commandsLoaded: getCommandList().length,
    commandsExecuted: state.commandsExecuted,
    commandErrors: state.commandErrors,
    messagesReceived: state.messagesReceived,
    eventsReceived: state.eventsReceived,
  };
}
