import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  getConfig,
  getOrCreateUser,
  getOrCreateThread,
  saveUser,
  saveThread,
  recordCommandLog,
} from '../utils/db.js';
import { tryConsumeCooldown, refundCooldown } from '../utils/cooldown.js';
import {
  sendReply,
  rememberThreadType,
  getUserName,
  getThreadInfoSafe,
  getUserRole,
  roleLabel,
  react,
} from '../utils/messenger.js';
import { SYMBOLS } from '../utils/symbols.js';
import { logger } from '../utils/logger.js';
import { handleZukiMention, isZukiMentioned } from '../cmds/zuki.js';

const commands = new Map();
const aliases = new Map();
const replyHandlers = new Map();
const seenMessageIds = new Set();

function markMessageSeen(messageID) {
  if (!messageID) return true;
  if (seenMessageIds.has(messageID)) return false;
  seenMessageIds.add(messageID);
  if (seenMessageIds.size > 2000) {
    const oldest = seenMessageIds.values().next().value;
    seenMessageIds.delete(oldest);
  }
  return true;
}

const REQUIRED_META = ['name', 'usage', 'role', 'category', 'cooldown', 'description'];

export async function loadCommands(cmdsDir = path.resolve(process.cwd(), 'cmds')) {
  commands.clear();
  aliases.clear();

  if (!fs.existsSync(cmdsDir)) {
    fs.mkdirSync(cmdsDir, { recursive: true });
    logger.warn('commands', 'cmds directory did not exist and was created.');
    return getCommandList();
  }

  const files = fs
    .readdirSync(cmdsDir)
    .filter((file) => file.endsWith('.js'))
    .sort();

  for (const file of files) {
    const filePath = path.join(cmdsDir, file);
    try {
      const mod = await import(`${pathToFileURL(filePath).href}?t=${Date.now()}`);
      const cmd = mod.default || mod.command;
      if (!cmd || typeof cmd.execute !== 'function') {
        logger.warn('commands', `Skipped ${file}: missing default export or execute() function.`);
        continue;
      }

      const meta = cmd.meta || {};
      const missing = REQUIRED_META.filter(
        (key) => meta[key] === undefined || meta[key] === null || meta[key] === ''
      );
      if (missing.length > 0) {
        logger.warn('commands', `Skipped ${file}: missing metadata fields (${missing.join(', ')}).`);
        continue;
      }

      const normalizedName = String(meta.name).toLowerCase().trim();
      const normalized = {
        meta: {
          name: normalizedName,
          aliases: Array.isArray(meta.aliases)
            ? meta.aliases.map((a) => String(a).toLowerCase().trim()).filter(Boolean)
            : [],
          usage: String(meta.usage),
          role: Number(meta.role) || 0,
          category: String(meta.category),
          cooldown: Math.max(0, Number(meta.cooldown) || 0),
          description: String(meta.description),
        },
        file,
        execute: cmd.execute,
        onReply: typeof cmd.onReply === 'function' ? cmd.onReply : null,
      };

      commands.set(normalizedName, normalized);
      for (const alias of normalized.meta.aliases) {
        aliases.set(alias, normalizedName);
      }
    } catch (err) {
      logger.error('commands', `Failed to load ${file}: ${err.message}`);
    }
  }

  logger.success('commands', `Loaded ${commands.size} commands from /cmds.`);
  return getCommandList();
}

export function getCommand(nameOrAlias) {
  const key = String(nameOrAlias || '').toLowerCase().trim();
  if (!key) return null;
  if (commands.has(key)) return commands.get(key);
  const resolved = aliases.get(key);
  return resolved ? commands.get(resolved) : null;
}

export function getCommandList() {
  return [...commands.values()]
    .map((entry) => ({
      ...entry.meta,
      file: entry.file,
    }))
    .sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name));
}

export function registerReply(messageID, data) {
  if (!messageID) return;
  replyHandlers.set(messageID, {
    ...data,
    createdAt: Date.now(),
  });
  // Auto expire after 5 minutes
  setTimeout(() => {
    const entry = replyHandlers.get(messageID);
    if (entry && Date.now() - entry.createdAt >= 295000) {
      replyHandlers.delete(messageID);
    }
  }, 300000).unref?.();
}

export function removeReply(messageID) {
  if (messageID) replyHandlers.delete(messageID);
}

export async function handleMessage({ api, event, botUid, onCommandStat }) {
  if (!event || !event.body || typeof event.body !== 'string') return;
  const senderID = String(event.senderID || '').trim();
  const threadID = String(event.threadID || '').trim();
  const messageID = event.messageID;
  const rawBody = event.body.trim();

  if (!senderID || !threadID || !rawBody) return;
  if (!markMessageSeen(messageID)) return;

  if (typeof event.isGroup === 'boolean') {
    rememberThreadType(threadID, event.isGroup);
  }
  const sendOpts = { isSingleUser: event.isGroup === false };

  const config = await getConfig();
  if (!config.selfListen && botUid && senderID === String(botUid)) return;

  const isBotAdmin = Array.isArray(config.adminUids) && config.adminUids.includes(senderID);

  // Handle interactive message replies (e.g., leaderboard, help, shop, blackjack, trivia)
  if (event.type === 'message_reply' && event.messageReply?.messageID) {
    const session = replyHandlers.get(event.messageReply.messageID);
    if (session) {
      const targetCmd = getCommand(session.commandName);
      if (targetCmd?.onReply) {
        // Atomic cooldown check BEFORE any async awaits so reply-spamming reacts with ⏳ and never replies
        const replyCdKey = `reply:${targetCmd.meta.name}`;
        const replyCdSeconds = Math.max(1, targetCmd.meta.cooldown || 2);
        const cdCheck = tryConsumeCooldown(replyCdKey, senderID, replyCdSeconds);
        if (!cdCheck.allowed) {
          react(api, SYMBOLS.cooldown, messageID);
          await recordCommandLog({
            command: `${targetCmd.meta.name}:reply`,
            senderID,
            senderName: '',
            threadID,
            args: rawBody.split(/\s+/).slice(0, 6),
            status: 'cooldown',
            detail: `${cdCheck.remaining}s remaining`,
          });
          return;
        }

        const thread = await getOrCreateThread(threadID, { isGroup: Boolean(event.isGroup) });
        const sender = await getOrCreateUser(senderID);
        if (sender.banned && !isBotAdmin) {
          refundCooldown(replyCdKey, senderID);
          return;
        }

        const effectiveReplyPrefix =
          thread.prefixOverride && thread.prefixOverride.trim()
            ? thread.prefixOverride.trim()
            : config.prefix || '';
        const displayPrefix = config.noPrefix ? '' : effectiveReplyPrefix || config.prefix || '!';

        try {
          const handled = await targetCmd.onReply({
            api,
            event,
            body: rawBody,
            session,
            config,
            user: sender,
            thread,
            displayPrefix,
            commands: getCommandList(),
            getCommand,
            userRole: getUserRole(senderID, config, null),
            reply: (msg) => sendReply(api, msg, threadID, messageID, sendOpts),
            registerReply,
            removeReply: () => removeReply(event.messageReply.messageID),
          });
          // If unrelated reply text, refund cooldown and continue normal command parsing
          if (handled === false) {
            refundCooldown(replyCdKey, senderID);
          } else {
            await saveThread(threadID, {
              messageCount: (thread.messageCount || 0) + 1,
              lastActive: new Date(),
            });
            return;
          }
        } catch (err) {
          logger.error('reply', `${session.commandName}: ${err.message}`);
          await sendReply(api, `Error handling reply: ${err.message}`, threadID, messageID, sendOpts);
          return;
        }
      }
    }
  }

  const thread = await getOrCreateThread(threadID, { isGroup: Boolean(event.isGroup) });
  await saveThread(threadID, {
    messageCount: (thread.messageCount || 0) + 1,
    lastActive: new Date(),
  });

  const effectivePrefix =
    thread.prefixOverride && thread.prefixOverride.trim()
      ? thread.prefixOverride.trim()
      : config.prefix || '';
  const noPrefix = Boolean(config.noPrefix) || !effectivePrefix;

  let commandText = '';
  let usedPrefix = '';

  let invoked = '';
  let parts = [];
  let cmd = null;

  if (effectivePrefix && rawBody.startsWith(effectivePrefix)) {
    commandText = rawBody.slice(effectivePrefix.length).trim();
    usedPrefix = effectivePrefix;
  } else if (noPrefix) {
    commandText = rawBody;
    usedPrefix = '';
  }

  if (commandText) {
    parts = commandText.split(/\s+/);
    invoked = parts.shift()?.toLowerCase() || '';
    cmd = invoked ? getCommand(invoked) : null;
  }

  if (!cmd) {
    // Only trigger Zuki on non-command messages when explicitly mentioned (bot tag or @aiName)
    const shouldTryZuki =
      config?.aiEnabled !== false &&
      isZukiMentioned(event, rawBody, botUid, config?.aiName || 'Zuki');

    if (shouldTryZuki) {
      if (effectivePrefix && rawBody.startsWith(effectivePrefix)) return;
      const mentionCd = tryConsumeCooldown('zuki:mention', senderID, 2);
      if (!mentionCd.allowed) return;
      let sender = await getOrCreateUser(senderID);
      if (sender.banned && !isBotAdmin) return;
      if (thread.banned && !isBotAdmin) return;
      if (!sender.name || sender.name === 'Messenger User') {
        const resolvedName = await getUserName(api, senderID);
        if (resolvedName && resolvedName !== 'Messenger User') {
          sender = await saveUser(senderID, { name: resolvedName });
        }
      }
      await handleZukiMention({
        api,
        event,
        rawBody,
        config,
        user: sender,
        botUid,
        registerReply,
        sendReplyFn: (msg) => sendReply(api, msg, threadID, messageID, sendOpts),
      });
    }
    return;
  }

  // Atomic cooldown check BEFORE any async DB/API awaits so rapid spam ALWAYS reacts with ⏳ and never double-replies
  const cd = tryConsumeCooldown(cmd.meta.name, senderID, cmd.meta.cooldown);
  if (!cd.allowed) {
    react(api, SYMBOLS.cooldown, messageID);
    await recordCommandLog({
      command: cmd.meta.name,
      senderID,
      senderName: '',
      threadID,
      args: parts,
      status: 'cooldown',
      detail: `${cd.remaining}s remaining`,
    });
    return;
  }

  // Fetch user profile lazily
  let sender = await getOrCreateUser(senderID);
  if (!sender.name || sender.name === 'Messenger User') {
    const resolvedName = await getUserName(api, senderID);
    if (resolvedName && resolvedName !== 'Messenger User') {
      sender = await saveUser(senderID, { name: resolvedName });
    }
  }

  // Enforce user ban
  if (sender.banned && !isBotAdmin) {
    await recordCommandLog({
      command: cmd.meta.name,
      senderID,
      senderName: sender.name,
      threadID,
      args: parts,
      status: 'banned',
      detail: sender.banReason || 'User banned',
    });
    await sendReply(
      api,
      `Access blocked. Your account is banned from using this bot.${sender.banReason ? `\nReason: ${sender.banReason}` : ''}`,
      threadID,
      messageID,
      sendOpts
    );
    return;
  }

  // Enforce group chat ban (admins can still run commands like unban inside banned threads)
  if (thread.banned && !isBotAdmin) {
    await recordCommandLog({
      command: cmd.meta.name,
      senderID,
      senderName: sender.name,
      threadID,
      args: parts,
      status: 'banned',
      detail: thread.banReason || 'Thread banned',
    });
    return;
  }

  // Enforce role permissions
  let threadInfo = null;
  if (cmd.meta.role === 1 && event.isGroup) {
    threadInfo = await getThreadInfoSafe(api, threadID);
  }
  const userRole = getUserRole(senderID, config, threadInfo);
  if (userRole < cmd.meta.role) {
    refundCooldown(cmd.meta.name, senderID);
    await recordCommandLog({
      command: cmd.meta.name,
      senderID,
      senderName: sender.name,
      threadID,
      args: parts,
      status: 'denied',
      detail: `Requires ${roleLabel(cmd.meta.role)}`,
    });
    await sendReply(
      api,
      `Permission denied. "${cmd.meta.name}" requires role: ${roleLabel(cmd.meta.role)}.`,
      threadID,
      messageID,
      sendOpts
    );
    return;
  }

  const reply = (msg) => sendReply(api, msg, threadID, messageID, sendOpts);

  try {
    await cmd.execute({
      api,
      event,
      args: parts,
      prefix: usedPrefix || (config.noPrefix ? '' : config.prefix || '!'),
      displayPrefix: config.noPrefix ? '' : effectivePrefix || config.prefix || '!',
      config,
      user: sender,
      thread,
      threadInfo,
      userRole,
      botUid,
      commands: getCommandList(),
      getCommand,
      reply,
      registerReply,
      removeReply,
    });

    await saveUser(senderID, { commandsUsed: (sender.commandsUsed || 0) + 1 });
    await recordCommandLog({
      command: cmd.meta.name,
      senderID,
      senderName: sender.name,
      threadID,
      args: parts,
      status: 'ok',
    });
    onCommandStat?.(true);
    logger.info('command', `${sender.name} (${senderID}) ran ${cmd.meta.name} ${parts.join(' ')}`.trim(), {
      command: cmd.meta.name,
      args: parts,
      prefix: usedPrefix || '',
      chatType: event.isGroup === false ? 'pm' : 'gc',
      threadID,
      senderID,
      senderName: sender.name,
      messageID,
      status: 'ok',
    });
  } catch (err) {
    await recordCommandLog({
      command: cmd.meta.name,
      senderID,
      senderName: sender.name,
      threadID,
      args: parts,
      status: 'error',
      detail: err?.message || String(err),
    });
    onCommandStat?.(false);
    logger.error('command', `Error in ${cmd.meta.name}: ${err?.message || err}`, {
      command: cmd.meta.name,
      args: parts,
      chatType: event.isGroup === false ? 'pm' : 'gc',
      threadID,
      senderID,
      senderName: sender.name,
      messageID,
      status: 'error',
      error: err?.message || String(err),
    });
    await reply(`Command "${cmd.meta.name}" failed: ${err?.message || 'Unexpected error.'}`);
  }
}
