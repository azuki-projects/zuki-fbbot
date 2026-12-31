import { getOrCreateThread, getOrCreateUser, saveThread, saveUser } from '../utils/db.js';
import { getThreadInfoSafe, getUserName, getUserRole, isBotSentMessage, sendReply } from '../utils/messenger.js';
import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold, toSmallCaps } from '../utils/fonts.js';
import { logger } from '../utils/logger.js';

const MAX_CACHED_MESSAGES = 3000;
const TTL_MS = 30 * 60 * 1000;
const messageCache = new Map();

const IGNORE_SUBS = new Set(['ignore', 'optout', 'opt-out', 'dont', 'skip', 'mute', 'exclude']);
const ALLOW_SUBS = new Set(['allow', 'optin', 'opt-in', 'unignore', 'include', 'unmute']);

export function forgetMessageForResend(messageID) {
  if (!messageID) return;
  messageCache.delete(String(messageID));
}

export function cacheMessageForResend(event, botUid) {
  if (!event || !event.messageID || !event.threadID || !event.senderID) return;
  const msgId = String(event.messageID);
  if (botUid && String(event.senderID) === String(botUid)) return;
  if (isBotSentMessage(msgId)) return;
  if (typeof event.body !== 'string') return;
  if (Array.isArray(event.attachments) && event.attachments.length > 0) return; // Text only
  const text = event.body.trim();
  if (!text) return; // Text only

  messageCache.set(msgId, {
    body: text,
    senderID: String(event.senderID),
    threadID: String(event.threadID),
    ts: Date.now(),
  });

  if (messageCache.size > MAX_CACHED_MESSAGES) {
    const oldestKey = messageCache.keys().next().value;
    messageCache.delete(oldestKey);
  }
}

export async function handleMessageUnsend({ api, event, botUid }) {
  if (!event || event.type !== 'message_unsend' || !event.messageID || !event.threadID) return;
  const msgId = String(event.messageID);

  // Never resend the bot's own unsent messages
  if (isBotSentMessage(msgId)) {
    messageCache.delete(msgId);
    return;
  }
  if (botUid && event.senderID && String(event.senderID) === String(botUid)) {
    messageCache.delete(msgId);
    return;
  }

  const cached = messageCache.get(msgId);
  if (!cached) return;
  messageCache.delete(msgId);

  if (Date.now() - cached.ts > TTL_MS) return;
  if (botUid && String(cached.senderID) === String(botUid)) return;

  const threadID = String(event.threadID);
  const thread = await getOrCreateThread(threadID, { isGroup: true });
  if (thread.banned) return;
  if (thread.resendEnabled === false) return;

  const sender = await getOrCreateUser(cached.senderID);
  if (sender?.resendOptOut) return;

  let name = sender?.name || '';
  if (!name || name === 'Messenger User') {
    const fetched = await getUserName(api, cached.senderID);
    if (fetched && fetched !== 'Messenger User') {
      name = fetched;
      await saveUser(cached.senderID, { name: fetched });
    } else {
      name = cached.senderID;
    }
  }

  const out = `${name} unsents this\n\n${cached.body}`;
  await sendReply(api, out, threadID);
  logger.info('resend', `Resent unsent text from ${name} in ${threadID}.`);
}

async function resolveAdminRole(api, event, user, config, userRole) {
  if (userRole >= 1) return userRole;
  if (event.isGroup) {
    const info = await getThreadInfoSafe(api, event.threadID);
    return getUserRole(user.uid, config, info);
  }
  return userRole;
}

async function resolveDisplayName(api, uid) {
  const existing = await getOrCreateUser(uid);
  if (existing?.name && existing.name !== 'Messenger User') return existing.name;
  const fetched = await getUserName(api, uid);
  if (fetched && fetched !== 'Messenger User') {
    await saveUser(uid, { name: fetched });
    return fetched;
  }
  return String(uid);
}

export default {
  meta: {
    name: 'resend',
    aliases: ['antiunsend'],
    usage: 'resend [on | off | status | me [on|off] | ignore | allow] (or reply to a user)',
    role: 0,
    category: 'Group',
    cooldown: 3,
    description: 'Automatically resends unsent text messages. Supports opting yourself out or replying to manage a user.',
  },
  async execute({ api, event, args, config, user, thread, userRole, botUid, reply }) {
    const sub = (args[0] || 'status').toLowerCase();
    const arg1 = (args[1] || '').toLowerCase();
    const isEnabled = thread.resendEnabled !== false;
    const replyTargetUid =
      event.type === 'message_reply' && event.messageReply?.senderID
        ? String(event.messageReply.senderID)
        : '';
    const mentionIds = Object.keys(event.mentions || {});
    const targetUid = replyTargetUid || (mentionIds[0] ? String(mentionIds[0]) : '');

    // Self opt-out / opt-in: resend me [on|off]
    if (sub === 'me' || sub === 'self' || sub === 'mine') {
      let nextOptOut = !user.resendOptOut;
      if (['off', 'disable', 'ignore', 'no', 'stop', 'skip', 'dont'].includes(arg1)) nextOptOut = true;
      else if (['on', 'enable', 'allow', 'yes', 'start'].includes(arg1)) nextOptOut = false;

      await saveUser(user.uid, { resendOptOut: nextOptOut });
      return reply(
        nextOptOut
          ? `${SYMBOLS.check} Resend will ${toSansBold('NOT')} resend your unsent messages.`
          : `${SYMBOLS.check} Resend will ${toSansBold('NOW')} resend your unsent messages again.`
      );
    }

    // Opt-out / opt-in for self OR replied/mentioned user
    const isIgnoreAction = IGNORE_SUBS.has(sub);
    const isAllowAction = ALLOW_SUBS.has(sub);
    const isReplyToggleOff = Boolean(targetUid) && (sub === 'off' || sub === 'disable');
    const isReplyToggleOn = Boolean(targetUid) && (sub === 'on' || sub === 'enable');

    if (isIgnoreAction || isAllowAction || isReplyToggleOff || isReplyToggleOn) {
      const nextOptOut = isIgnoreAction || isReplyToggleOff;
      const effectiveTargetUid = targetUid || String(user.uid);

      if (botUid && effectiveTargetUid === String(botUid)) {
        return reply(`${SYMBOLS.info} Bot messages are already excluded from resend.`);
      }

      const isSelf = effectiveTargetUid === String(user.uid);
      if (!isSelf) {
        const effectiveRole = await resolveAdminRole(api, event, user, config, userRole);
        if (effectiveRole < 1) {
          return reply(`${SYMBOLS.cross} Only Group Admins or Bot Admins can change another user's resend setting.`);
        }
      }

      await saveUser(effectiveTargetUid, { resendOptOut: nextOptOut });
      if (isSelf) {
        return reply(
          nextOptOut
            ? `${SYMBOLS.check} Resend will ${toSansBold('NOT')} resend your unsent messages.`
            : `${SYMBOLS.check} Resend will ${toSansBold('NOW')} resend your unsent messages again.`
        );
      }

      const targetName = await resolveDisplayName(api, effectiveTargetUid);
      return reply(
        nextOptOut
          ? `${SYMBOLS.check} ${targetName}'s unsent messages will ${toSansBold('NOT')} be resent.`
          : `${SYMBOLS.check} ${targetName}'s unsent messages will ${toSansBold('NOW')} be resent again.`
      );
    }

    // Group-wide on/off toggle (Admins only)
    if (sub === 'on' || sub === 'enable' || sub === 'off' || sub === 'disable') {
      const effectiveRole = await resolveAdminRole(api, event, user, config, userRole);
      if (effectiveRole < 1) {
        return reply(`${SYMBOLS.cross} Only Group Admins or Bot Admins can change resend settings.`);
      }
      const nextEnabled = sub === 'on' || sub === 'enable';
      await saveThread(thread.threadID, { resendEnabled: nextEnabled });
      return reply(
        nextEnabled
          ? `${SYMBOLS.check} Resend (anti-unsend text) is now ${toSansBold('ENABLED')} for this chat.`
          : `${SYMBOLS.warn} Resend (anti-unsend text) is now ${toSansBold('DISABLED')} for this chat.`
      );
    }

    return reply(
      buildCard({
        title: `${SYMBOLS.info} ${toSansBold('RESEND STATUS')}`,
        body: [
          `${toSmallCaps('chat')}: ${isEnabled ? `${SYMBOLS.check} Enabled` : `${SYMBOLS.cross} Disabled`}`,
          `${toSmallCaps('you')}: ${user.resendOptOut ? `${SYMBOLS.cross} Ignored (opt-out)` : `${SYMBOLS.check} Active`}`,
          `${toSmallCaps('mode')}: Text-only (bot ignored)`,
          `${toSmallCaps('cached')}: ${messageCache.size} recent messages`,
        ],
        footer: `resend me off ${SYMBOLS.smallDot} resend ignore (reply) ${SYMBOLS.smallDot} resend on/off`,
      })
    );
  },
};
