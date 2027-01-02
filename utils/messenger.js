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
const threadTypeCache = new Map();

export function rememberThreadType(threadID, isGroup) {
  if (!threadID || typeof isGroup !== 'boolean') return;
  const key = String(threadID);
  threadTypeCache.set(key, isGroup);
  if (threadTypeCache.size > MAX_BOT_SENT_IDS) {
    const oldest = threadTypeCache.keys().next().value;
    threadTypeCache.delete(oldest);
  }
}

export function getKnownThreadIsGroup(threadID) {
  if (!threadID) return undefined;
  const key = String(threadID);
  return threadTypeCache.has(key) ? threadTypeCache.get(key) : undefined;
}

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

function summarizeOutgoingPayload(payload) {
  if (!payload || typeof payload !== 'object') {
    const text = String(payload ?? '');
    return { body: text.slice(0, 300), bodyLength: text.length };
  }
  const rawAttachments = payload.attachment
    ? Array.isArray(payload.attachment)
      ? payload.attachment
      : [payload.attachment]
    : [];
  const attachments = rawAttachments.slice(0, 10).map((item) => ({
    type: item?.constructor?.name || typeof item,
    ...(typeof item?.path === 'string' ? { path: item.path } : {}),
  }));
  const mentions = Array.isArray(payload.mentions)
    ? payload.mentions.slice(0, 20).map((m) => ({
        id: m?.id ? String(m.id) : undefined,
        tag: m?.tag || undefined,
      }))
    : [];
  const body = typeof payload.body === 'string' ? payload.body : '';
  return {
    body: body.slice(0, 300),
    bodyLength: body.length,
    ...(attachments.length > 0 ? { attachmentsCount: rawAttachments.length, attachments } : {}),
    ...(mentions.length > 0 ? { mentionsCount: payload.mentions.length, mentions } : {}),
  };
}

function logSentMessage({ transport, tid, singleFlag, replyId, payload, res }) {
  const chatType = singleFlag ? 'pm' : 'gc';
  const summary = summarizeOutgoingPayload(payload);
  const msgId = res?.messageID ? String(res.messageID) : undefined;
  const preview = summary.body ? ` "${summary.body.slice(0, 60)}"` : '';
  logger.info(
    'sent',
    `${chatType.toUpperCase()} ${transport.toUpperCase()} -> ${tid}${msgId ? ` (${msgId})` : ''}${preview}`,
    {
      direction: 'sent',
      transport,
      chatType,
      isSingleUser: Boolean(singleFlag),
      threadID: tid,
      messageID: msgId,
      replyToMessageID: replyId,
      ...summary,
      timestamp: res?.timestamp || Date.now(),
    }
  );
}

export async function sendReply(api, message, threadID, replyToMessageID = undefined, options = {}) {
  if (!api || !threadID) return null;
  const tid = String(threadID);
  const payload = typeof message === 'string' ? { body: message } : message;
  const replyId = typeof replyToMessageID === 'string' && replyToMessageID ? replyToMessageID : undefined;
  const hasStreamAttachment = Boolean(payload && typeof payload === 'object' && payload.attachment);

  if (typeof options?.isSingleUser === 'boolean') {
    rememberThreadType(tid, !options.isSingleUser);
  }
  const knownIsGroup = getKnownThreadIsGroup(tid);
  const explicitSingle =
    typeof options?.isSingleUser === 'boolean'
      ? options.isSingleUser
      : typeof knownIsGroup === 'boolean'
        ? !knownIsGroup
        : undefined;
  const primarySingle = explicitSingle ?? false;

  // Use HTTP api.sendMessage first because it returns messageID (needed for interactive replies)
  if (typeof api.sendMessage === 'function') {
    let lastHttpError = null;
    try {
      const res = await api.sendMessage(payload, tid, replyId, primarySingle);
      if (res?.messageID) markBotSentMessage(res.messageID);
      logSentMessage({ transport: 'http', tid, singleFlag: primarySingle, replyId, payload, res });
      return res;
    } catch (err) {
      lastHttpError = err;
    }

    // Retry only when no readable stream attachment was consumed
    if (!hasStreamAttachment) {
      if (replyId) {
        try {
          const res = await api.sendMessage(payload, tid, undefined, primarySingle);
          if (res?.messageID) markBotSentMessage(res.messageID);
          logSentMessage({ transport: 'http', tid, singleFlag: primarySingle, replyId: undefined, payload, res });
          return res;
        } catch (err) {
          lastHttpError = err;
        }
      }
      if (explicitSingle === undefined) {
        try {
          const res = await api.sendMessage(payload, tid, replyId, !primarySingle);
          rememberThreadType(tid, Boolean(primarySingle));
          if (res?.messageID) markBotSentMessage(res.messageID);
          logSentMessage({ transport: 'http', tid, singleFlag: !primarySingle, replyId, payload, res });
          return res;
        } catch (err) {
          lastHttpError = err;
        }
        if (replyId) {
          try {
            const res = await api.sendMessage(payload, tid, undefined, !primarySingle);
            rememberThreadType(tid, Boolean(primarySingle));
            if (res?.messageID) markBotSentMessage(res.messageID);
            logSentMessage({ transport: 'http', tid, singleFlag: !primarySingle, replyId: undefined, payload, res });
            return res;
          } catch (err) {
            lastHttpError = err;
          }
        }
      }
    }

    logger.warn(
      'sent',
      `HTTP send fallback to MQTT for ${tid}: ${lastHttpError?.message || lastHttpError}`,
      {
        direction: 'sent',
        transport: 'http',
        status: 'fallback_to_mqtt',
        chatType: primarySingle ? 'pm' : 'gc',
        isSingleUser: primarySingle,
        threadID: tid,
        replyToMessageID: replyId,
        error: lastHttpError?.message || String(lastHttpError),
      }
    );
  }

  if (typeof api.sendMessageMqtt === 'function') {
    try {
      const res = await api.sendMessageMqtt(payload, tid, replyId);
      logSentMessage({ transport: 'mqtt', tid, singleFlag: primarySingle, replyId, payload, res });
      return res;
    } catch (err) {
      if (!hasStreamAttachment && replyId) {
        try {
          const res = await api.sendMessageMqtt(payload, tid);
          logSentMessage({ transport: 'mqtt', tid, singleFlag: primarySingle, replyId: undefined, payload, res });
          return res;
        } catch (retryErr) {
          logger.error('sent', `MQTT send failed for ${tid}: ${retryErr?.message || retryErr}`, {
            direction: 'sent',
            transport: 'mqtt',
            status: 'error',
            chatType: primarySingle ? 'pm' : 'gc',
            isSingleUser: primarySingle,
            threadID: tid,
            error: retryErr?.message || String(retryErr),
            ...summarizeOutgoingPayload(payload),
          });
          throw retryErr;
        }
      }
      logger.error('sent', `MQTT send failed for ${tid}: ${err?.message || err}`, {
        direction: 'sent',
        transport: 'mqtt',
        status: 'error',
        chatType: primarySingle ? 'pm' : 'gc',
        isSingleUser: primarySingle,
        threadID: tid,
        replyToMessageID: replyId,
        error: err?.message || String(err),
        ...summarizeOutgoingPayload(payload),
      });
      throw err;
    }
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

function formatThreadNodeSafe(mt) {
  if (!mt || !mt.thread_key) return null;
  const threadID = mt.thread_key.thread_fbid
    ? String(mt.thread_key.thread_fbid)
    : mt.thread_key.other_user_id
      ? String(mt.thread_key.other_user_id)
      : '';
  if (!threadID) return null;
  const edges = mt.all_participants?.edges || [];
  const userInfo = edges
    .map((d) => {
      const actor = d?.node?.messaging_actor;
      if (!actor?.id) return null;
      return {
        id: String(actor.id),
        name: actor.name || actor.short_name || '',
        firstName: actor.short_name || '',
        vanity: actor.username || '',
        thumbSrc: actor.big_image_src?.uri || '',
        isFriend: Boolean(actor.is_viewer_friend),
      };
    })
    .filter(Boolean);
  const lastNode = mt.last_message?.nodes?.[0];
  const isGroup = mt.thread_type === 'GROUP' || Boolean(mt.thread_key.thread_fbid);
  return {
    threadID,
    threadName: mt.name || '',
    name: mt.name || '',
    participantIDs: userInfo.map((u) => u.id),
    userInfo,
    unreadCount: Number(mt.unread_count || 0),
    messageCount: Number(mt.messages_count || 0),
    timestamp: mt.updated_time_precise || mt.last_message?.timestamp_precise || 0,
    isGroup,
    folder: mt.folder || '',
    snippet: lastNode?.snippet || '',
    snippetSender: lastNode?.message_sender?.messaging_actor?.id || null,
    lastMessageTimestamp: mt.last_message?.timestamp_precise || null,
    threadType: isGroup ? 2 : 1,
  };
}

function parseGraphqlBatchPayload(rawText) {
  const cleaned = String(rawText || '').replace(/^for\s*\(\s*;\s*;\s*\)\s*;\s*/, '').trim();
  if (!cleaned) return [];
  try {
    const parsed = JSON.parse(cleaned);
    return Array.isArray(parsed) ? parsed : [parsed];
  } catch {
    const chunks = [];
    for (const line of cleaned.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      try {
        chunks.push(JSON.parse(trimmed));
      } catch {
        // Ignore unparseable fragment
      }
    }
    return chunks;
  }
}

export async function getThreadListSafe(api, folder = 'INBOX', limit = 15) {
  if (!api || (typeof api.getThreadList !== 'function' && typeof api.httpPost !== 'function')) {
    return { ok: false, error: 'ws3-fca API instance does not support getThreadList.' };
  }
  const tag = ALLOWED_FOLDERS.has(String(folder || '').toUpperCase())
    ? String(folder).toUpperCase()
    : 'INBOX';
  const safeLimit = Math.max(1, Math.min(50, Math.floor(Number(limit) || 15)));

  let primaryError = null;
  if (typeof api.getThreadList === 'function') {
    try {
      const res = await api.getThreadList(safeLimit, null, [tag]);
      const list = Array.isArray(res) ? res.filter(Boolean) : [];
      for (const t of list) {
        if (t?.threadID && typeof t.isGroup === 'boolean') {
          rememberThreadType(t.threadID, t.isGroup);
        }
      }
      return { ok: true, folder: tag, threads: list };
    } catch (err) {
      primaryError = err;
    }
  }

  // Null-safe GraphQL fallback in case ws3-fca's formatThreadGraphQLResponse crashed on null fields
  if (typeof api.httpPost === 'function') {
    try {
      const form = {
        queries: JSON.stringify({
          o0: {
            doc_id: '3426149104143726',
            query_params: {
              limit: safeLimit,
              before: null,
              tags: [tag],
              includeDeliveryReceipts: true,
              includeSeqID: false,
            },
          },
        }),
        batch_name: 'MessengerGraphQLThreadlistFetcher',
      };
      const raw = await api.httpPost('https://www.facebook.com/api/graphqlbatch/', form);
      const chunks = parseGraphqlBatchPayload(raw);
      const first = chunks.find((c) => c?.o0);
      const nodes = first?.o0?.data?.viewer?.message_threads?.nodes;
      if (Array.isArray(nodes)) {
        const list = nodes.map(formatThreadNodeSafe).filter(Boolean);
        for (const t of list) {
          rememberThreadType(t.threadID, t.isGroup);
        }
        return { ok: true, folder: tag, threads: list };
      }
    } catch (fallbackErr) {
      logger.warn(
        'messenger',
        `getThreadList(${tag}) fallback failed: ${fallbackErr?.message || fallbackErr}`
      );
    }
  }

  logger.warn('messenger', `getThreadList(${tag}) failed: ${primaryError?.message || primaryError}`);
  return {
    ok: false,
    folder: tag,
    error: primaryError?.message || `Failed to load ${tag} threads.`,
  };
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
