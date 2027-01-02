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

const VALID_ID_REGEX = /^\d{5,25}$/;
const ALLOWED_FOLDERS = new Set(['INBOX', 'PENDING', 'OTHER', 'ARCHIVED', 'SPAM']);

export function parseFbAjaxResponse(raw) {
  if (raw === null || raw === undefined) {
    return { ok: true, data: null };
  }
  if (typeof raw === 'object') {
    if (raw.error || raw.errors?.length) {
      const msg =
        raw.errorDescription ||
        raw.errorSummary ||
        (typeof raw.error === 'string' ? raw.error : `Facebook error ${raw.error || ''}`.trim()) ||
        (Array.isArray(raw.errors) ? raw.errors[0]?.message : '');
      return { ok: false, error: msg || 'Action rejected by Facebook.', data: raw };
    }
    return { ok: true, data: raw };
  }
  const text = String(raw).trim();
  if (!text) return { ok: true, data: null };
  const cleaned = text.replace(/^for\s*\(\s*;\s*;\s*\)\s*;\s*/, '');
  try {
    const parsed = JSON.parse(cleaned);
    if (parsed && (parsed.error || (Array.isArray(parsed.errors) && parsed.errors.length > 0))) {
      const msg =
        parsed.errorDescription ||
        parsed.errorSummary ||
        (typeof parsed.error === 'string' ? parsed.error : `Facebook error ${parsed.error || ''}`.trim()) ||
        parsed.errors?.[0]?.message;
      return { ok: false, error: msg || 'Action rejected by Facebook.', data: parsed };
    }
    return { ok: true, data: parsed };
  } catch {
    return { ok: true, data: cleaned };
  }
}

export async function getThreadListSafe(api, folder = 'INBOX', limit = 15) {
  if (!api || typeof api.getThreadList !== 'function') {
    return { ok: false, error: 'ws3-fca API instance does not support getThreadList.' };
  }
  const tag = ALLOWED_FOLDERS.has(String(folder || '').toUpperCase())
    ? String(folder).toUpperCase()
    : 'INBOX';
  const safeLimit = Math.max(1, Math.min(50, Math.floor(Number(limit) || 15)));
  try {
    const res = await api.getThreadList(safeLimit, null, [tag]);
    const list = Array.isArray(res) ? res.filter(Boolean) : [];
    return { ok: true, folder: tag, threads: list };
  } catch (err) {
    logger.warn('messenger', `getThreadList(${tag}) failed: ${err?.message || err}`);
    return { ok: false, folder: tag, error: err?.message || `Failed to load ${tag} threads.` };
  }
}

export async function handleMessageRequestSafe(api, threadID, accept = true) {
  const id = String(threadID || '').trim();
  if (!VALID_ID_REGEX.test(id)) {
    return { ok: false, error: 'Invalid numeric thread ID.' };
  }
  if (!api) return { ok: false, error: 'Bot API is not connected.' };

  if (typeof api.handleMessageRequest === 'function') {
    try {
      await api.handleMessageRequest(id, Boolean(accept));
      return { ok: true, threadID: id, accepted: Boolean(accept) };
    } catch (err) {
      return { ok: false, error: err?.message || 'Could not update message request.' };
    }
  }

  if (typeof api.httpPost !== 'function') {
    return { ok: false, error: 'ws3-fca API instance does not support message request actions.' };
  }

  const form = accept ? { 'inbox[0]': id } : { 'other[0]': id };
  try {
    const raw = await api.httpPost('https://www.facebook.com/ajax/mercury/move_thread.php', form);
    const parsed = parseFbAjaxResponse(raw);
    if (!parsed.ok) return { ok: false, error: parsed.error };
    return { ok: true, threadID: id, accepted: Boolean(accept) };
  } catch (err) {
    logger.warn('messenger', `handleMessageRequest(${id}, ${accept}) failed: ${err?.message || err}`);
    return { ok: false, error: err?.message || 'Could not update message request.' };
  }
}

export async function deleteThreadSafe(api, threadID) {
  const id = String(threadID || '').trim();
  if (!VALID_ID_REGEX.test(id)) {
    return { ok: false, error: 'Invalid numeric thread ID.' };
  }
  if (!api) return { ok: false, error: 'Bot API is not connected.' };

  if (typeof api.deleteThread === 'function') {
    try {
      await api.deleteThread(id);
      return { ok: true, threadID: id };
    } catch (err) {
      return { ok: false, error: err?.message || 'Could not delete thread.' };
    }
  }

  if (typeof api.httpPost !== 'function') {
    return { ok: false, error: 'ws3-fca API instance does not support deleting threads.' };
  }

  try {
    const raw = await api.httpPost('https://www.facebook.com/ajax/mercury/delete_thread.php', {
      'ids[0]': id,
    });
    const parsed = parseFbAjaxResponse(raw);
    if (!parsed.ok) return { ok: false, error: parsed.error };
    return { ok: true, threadID: id };
  } catch (err) {
    logger.warn('messenger', `deleteThread(${id}) failed: ${err?.message || err}`);
    return { ok: false, error: err?.message || 'Could not delete thread.' };
  }
}

export async function getFriendRequestsSafe(api) {
  if (!api?.friend || typeof api.friend.requests !== 'function') {
    return { ok: false, error: 'ws3-fca API instance does not support friend.requests().' };
  }
  try {
    const res = await api.friend.requests();
    return { ok: true, requests: Array.isArray(res) ? res.filter(Boolean) : [] };
  } catch (err) {
    logger.warn('messenger', `friend.requests() failed: ${err?.message || err}`);
    return { ok: false, error: err?.message || 'Could not load friend requests.' };
  }
}

export async function getFriendListSafe(api, userID = undefined) {
  if (!api?.friend || typeof api.friend.list !== 'function') {
    return { ok: false, error: 'ws3-fca API instance does not support friend.list().' };
  }
  try {
    const target = userID && VALID_ID_REGEX.test(String(userID)) ? String(userID) : undefined;
    const res = await api.friend.list(target);
    return { ok: true, friends: Array.isArray(res) ? res.filter(Boolean) : [] };
  } catch (err) {
    logger.warn('messenger', `friend.list() failed: ${err?.message || err}`);
    return { ok: false, error: err?.message || 'Could not load friend list.' };
  }
}

export async function getFriendSuggestionsSafe(api, limit = 15) {
  if (!api?.friend?.suggest || typeof api.friend.suggest.list !== 'function') {
    return { ok: false, error: 'ws3-fca API instance does not support friend.suggest.list().' };
  }
  try {
    const safeLimit = Math.max(1, Math.min(30, Math.floor(Number(limit) || 15)));
    const res = await api.friend.suggest.list(safeLimit);
    return { ok: true, suggestions: Array.isArray(res) ? res.filter(Boolean) : [] };
  } catch (err) {
    logger.warn('messenger', `friend.suggest.list() failed: ${err?.message || err}`);
    return { ok: false, error: err?.message || 'Could not load friend suggestions.' };
  }
}

export async function acceptFriendRequestSafe(api, identifier) {
  const clean = String(identifier || '').trim();
  if (!clean) return { ok: false, error: 'Provide a friend request number, UID, or name.' };
  if (!api?.friend || typeof api.friend.accept !== 'function') {
    return { ok: false, error: 'ws3-fca API instance does not support friend.accept().' };
  }
  try {
    const res = await api.friend.accept(clean);
    return { ok: true, result: res };
  } catch (err) {
    logger.warn('messenger', `friend.accept(${clean}) failed: ${err?.message || err}`);
    return { ok: false, error: err?.message || 'Could not accept friend request.' };
  }
}

export async function declineFriendRequestSafe(api, userID) {
  const id = String(userID || '').trim();
  if (!VALID_ID_REGEX.test(id)) {
    return { ok: false, error: 'Invalid numeric user ID.' };
  }
  if (!api) return { ok: false, error: 'Bot API is not connected.' };

  if (typeof api.handleFriendRequest === 'function') {
    try {
      await api.handleFriendRequest(id, false);
      return { ok: true, userID: id };
    } catch (err) {
      return { ok: false, error: err?.message || 'Could not decline friend request.' };
    }
  }

  if (typeof api.httpPost !== 'function') {
    return { ok: false, error: 'ws3-fca API instance does not support declining friend requests.' };
  }

  try {
    const selfUid = typeof api.getCurrentUserID === 'function' ? String(api.getCurrentUserID() || '') : '';
    const form = {
      type: 'friend_confirm',
      action: 'reject',
      id,
      ...(selfUid ? { viewer_id: selfUid } : {}),
    };
    const raw = await api.httpPost('https://www.facebook.com/ajax/reqs.php', form);
    const parsed = parseFbAjaxResponse(raw);
    if (!parsed.ok) return { ok: false, error: parsed.error };
    return { ok: true, userID: id };
  } catch (err) {
    logger.warn('messenger', `declineFriendRequest(${id}) failed: ${err?.message || err}`);
    return { ok: false, error: err?.message || 'Could not decline friend request.' };
  }
}

export async function sendFriendRequestSafe(api, userID) {
  const id = String(userID || '').trim();
  if (!VALID_ID_REGEX.test(id)) {
    return { ok: false, error: 'Invalid numeric user ID.' };
  }
  if (!api?.friend?.suggest || typeof api.friend.suggest.request !== 'function') {
    return { ok: false, error: 'ws3-fca API instance does not support sending friend requests.' };
  }
  try {
    const res = await api.friend.suggest.request(id);
    return { ok: true, userID: id, result: res };
  } catch (err) {
    logger.warn('messenger', `friend.suggest.request(${id}) failed: ${err?.message || err}`);
    return { ok: false, error: err?.message || 'Could not send friend request.' };
  }
}

export async function unfriendSafe(api, userID) {
  const id = String(userID || '').trim();
  if (!VALID_ID_REGEX.test(id)) {
    return { ok: false, error: 'Invalid numeric user ID.' };
  }
  if (!api) return { ok: false, error: 'Bot API is not connected.' };

  if (typeof api.unfriend === 'function') {
    try {
      await api.unfriend(id);
      return { ok: true, userID: id };
    } catch (err) {
      return { ok: false, error: err?.message || 'Could not remove friend.' };
    }
  }

  if (typeof api.httpPost !== 'function') {
    return { ok: false, error: 'ws3-fca API instance does not support unfriending.' };
  }

  try {
    const raw = await api.httpPost('https://www.facebook.com/ajax/profile/removefriendconfirm.php', {
      uid: id,
      unref: 'bd_friends_tab',
      confirm: '1',
    });
    const parsed = parseFbAjaxResponse(raw);
    if (!parsed.ok) return { ok: false, error: parsed.error };
    return { ok: true, userID: id };
  } catch (err) {
    logger.warn('messenger', `unfriend(${id}) failed: ${err?.message || err}`);
    return { ok: false, error: err?.message || 'Could not remove friend.' };
  }
}
