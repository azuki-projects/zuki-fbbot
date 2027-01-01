import { logger } from './logger.js';

/**
 * Matches ws3-fca@3.5.2 verified API signatures:
 * - api.sendMessage(msg, threadID, replyToMessage, isSingleUser) -> Promise<{ threadID, messageID, timestamp }>
 * - api.sendMessageMqtt(msg, threadID, replyToMessage, callback) -> Promise<{ threadID, type }>
 * - api.nickname(nickname, threadID, participantID, callback, initiatorID) -> Promise<object>
 * - api.getUserInfo(id, usePayload = true) -> Promise<UserInfo>
 * - api.getThreadInfo(threadID) -> Promise<ThreadInfo> (group name is info.name)
 * - api.setMessageReaction(reaction, messageID) -> Promise<void>
 * - api.unsendMessage(messageID) -> Promise<object>
 */

const MAX_BOT_SENT_IDS = 3000;
const botSentMessageIds = new Set();

export function markBotSentMessage(messageID) {
  if (!messageID) return;
  const id = String(messageID);
  botSentMessageIds.add(id);
  if (botSentMessageIds.size > MAX_BOT_SENT_IDS) {
    const oldest = botSentMessageIds.values().next().value;
    botSentMessageIds.delete(oldest);
  }
}

export function isBotSentMessage(messageID) {
  if (!messageID) return false;
  return botSentMessageIds.has(String(messageID));
}

export async function unsendBotMessage(api, messageID) {
  if (!api || !messageID) throw new Error('Missing message ID to unsend.');
  if (typeof api.unsendMessage !== 'function') {
    throw new Error('ws3-fca API instance does not support unsendMessage.');
  }
  const cleanId = String(messageID);
  markBotSentMessage(cleanId);
  return api.unsendMessage(cleanId);
}

export async function sendReply(api, message, threadID, replyToMessageID = undefined) {
  if (!api || !threadID) return null;
  const payload = typeof message === 'string' ? { body: message } : message;
  const replyId = typeof replyToMessageID === 'string' && replyToMessageID ? replyToMessageID : undefined;

  // Use HTTP api.sendMessage first because it returns messageID (needed for interactive replies like blackjack/trivia)
  if (typeof api.sendMessage === 'function') {
    try {
      const res = await api.sendMessage(payload, String(threadID), replyId, false);
      if (res?.messageID) markBotSentMessage(res.messageID);
      return res;
    } catch (err) {
      logger.warn('messenger', `sendMessage fallback to MQTT: ${err?.message || err}`);
    }
  }

  if (typeof api.sendMessageMqtt === 'function') {
    return api.sendMessageMqtt(payload, String(threadID), replyId);
  }

  throw new Error('ws3-fca API instance has no available message sender.');
}

export async function setBotNickname(api, nickname, threadID, botUid) {
  if (!api || !threadID || !botUid) return false;
  const cleanNick = String(nickname || '').trim().slice(0, 64);
  if (!cleanNick) return false;

  try {
    if (typeof api.nickname === 'function') {
      await api.nickname(cleanNick, String(threadID), String(botUid));
      return true;
    }
    return false;
  } catch (err) {
    logger.warn('nickname', `Could not set nickname in thread ${threadID}: ${err?.message || err}`);
    return false;
  }
}

export async function setUserNickname(api, nickname, threadID, participantID) {
  if (!api || !threadID || !participantID) return false;
  const cleanNick = String(nickname ?? '').slice(0, 64);

  try {
    if (typeof api.nickname === 'function') {
      await api.nickname(cleanNick, String(threadID), String(participantID));
      return true;
    }
    return false;
  } catch (err) {
    logger.warn('nickname', `Could not restore nickname for ${participantID} in ${threadID}: ${err?.message || err}`);
    return false;
  }
}

export async function addUserToGroup(api, userID, threadID) {
  if (!api || !userID || !threadID) {
    return { ok: false, error: 'Missing user or thread ID.' };
  }
  if (typeof api.gcmember !== 'function') {
    return { ok: false, error: 'ws3-fca API instance does not support gcmember.' };
  }
  try {
    const res = await api.gcmember('add', String(userID), String(threadID));
    if (res && res.type === 'error_gc') {
      return { ok: false, error: res.error || 'Could not add user back to group.' };
    }
    return { ok: true, result: res };
  } catch (err) {
    return { ok: false, error: err?.message || 'Could not add user back to group.' };
  }
}

export async function removeUserFromGroup(api, userID, threadID) {
  if (!api || !userID || !threadID) {
    return { ok: false, error: 'Missing user or thread ID.' };
  }
  if (typeof api.gcmember !== 'function') {
    return { ok: false, error: 'ws3-fca API instance does not support gcmember.' };
  }
  try {
    const res = await api.gcmember('remove', String(userID), String(threadID));
    if (res && res.type === 'error_gc') {
      return { ok: false, error: res.error || 'Could not remove user from group.' };
    }
    return { ok: true, result: res };
  } catch (err) {
    return { ok: false, error: err?.message || 'Could not remove user from group.' };
  }
}

export async function getUserName(api, uid) {
  if (!api || !uid) return 'Messenger User';
  try {
    const cleanUid = String(uid);
    // Pass usePayload = true for fast lightweight GraphQL lookup in ws3-fca@3.5.2
    const info = await api.getUserInfo(cleanUid, true);
    if (info && typeof info.name === 'string' && info.name.trim()) {
      return info.name.trim();
    }
    return 'Messenger User';
  } catch {
    return 'Messenger User';
  }
}

export async function getThreadInfoSafe(api, threadID) {
  if (!api || !threadID) return null;
  try {
    return await api.getThreadInfo(String(threadID));
  } catch (err) {
    logger.warn('messenger', `getThreadInfo failed for ${threadID}: ${err?.message || err}`);
    return null;
  }
}

export function react(api, emoji, messageID) {
  if (!api || !messageID || !emoji || typeof api.setMessageReaction !== 'function') return;
  try {
    Promise.resolve(api.setMessageReaction(String(emoji), String(messageID))).catch(() => {});
  } catch {
    // Non-fatal
  }
}

export function getUserRole(uid, config, threadInfo = null) {
  const cleanUid = String(uid || '').trim();
  if (Array.isArray(config?.adminUids) && config.adminUids.includes(cleanUid)) {
    return 2; // Bot Admin
  }
  if (threadInfo && Array.isArray(threadInfo.adminIDs)) {
    const isGroupAdmin = threadInfo.adminIDs.some((a) =>
      typeof a === 'string' ? a === cleanUid : a?.id === cleanUid
    );
    if (isGroupAdmin) return 1; // Group Admin
  }
  return 0; // Everyone
}

export function roleLabel(role) {
  if (role === 2) return 'Bot Admin';
  if (role === 1) return 'Group Admin';
  return 'User';
}
