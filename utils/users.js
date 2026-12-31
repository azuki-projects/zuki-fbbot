import { getOrCreateUser, saveUser } from './db.js';
import { getUserName } from './messenger.js';

const UID_REGEX = /^\d{5,25}$/;
const PLACEHOLDER_NAMES = new Set(['', 'messenger user', 'user', 'facebook user', 'unknown', 'unknown user']);

function isRealName(name) {
  if (typeof name !== 'string') return false;
  const trimmed = name.trim();
  if (!trimmed) return false;
  if (PLACEHOLDER_NAMES.has(trimmed.toLowerCase())) return false;
  return true;
}

export function extractExplicitUid(args = []) {
  for (const raw of args) {
    const clean = String(raw || '').trim();
    if (UID_REGEX.test(clean)) return clean;
  }
  return '';
}

export function resolveMentions(event) {
  const mentions = event?.mentions || {};
  return Object.entries(mentions)
    .map(([uid, name]) => ({
      uid: String(uid).trim(),
      name: String(name || '').replace(/^@/, '').trim(),
    }))
    .filter((entry) => entry.uid);
}

/**
 * Resolves a target UID from mention, reply, explicit UID argument, or the executing user ("me").
 */
export function resolveTargetUid({
  event,
  args = [],
  user = null,
  allowSelf = true,
  preferReply = true,
  botUid = '',
} = {}) {
  const mentions = resolveMentions(event);
  if (mentions.length > 0) {
    const first = mentions[0];
    return {
      uid: first.uid,
      mentionName: first.name,
      source: 'mention',
      isSelf: Boolean(user?.uid && first.uid === String(user.uid)),
      isBot: Boolean(botUid && first.uid === String(botUid)),
    };
  }

  if (preferReply && event?.type === 'message_reply' && event?.messageReply?.senderID) {
    const replyUid = String(event.messageReply.senderID).trim();
    if (replyUid) {
      return {
        uid: replyUid,
        mentionName: '',
        source: 'reply',
        isSelf: Boolean(user?.uid && replyUid === String(user.uid)),
        isBot: Boolean(botUid && replyUid === String(botUid)),
      };
    }
  }

  const explicitUid = extractExplicitUid(args);
  if (explicitUid) {
    return {
      uid: explicitUid,
      mentionName: '',
      source: 'uid',
      isSelf: Boolean(user?.uid && explicitUid === String(user.uid)),
      isBot: Boolean(botUid && explicitUid === String(botUid)),
    };
  }

  if (allowSelf && user?.uid) {
    const selfUid = String(user.uid).trim();
    return {
      uid: selfUid,
      mentionName: isRealName(user.name) ? user.name.trim() : '',
      source: 'self',
      isSelf: true,
      isBot: false,
    };
  }

  return { uid: '', mentionName: '', source: 'none', isSelf: false, isBot: false };
}

/**
 * Strictly resolves a real user display name from mention text, threadInfo.userInfo,
 * saved DB user record, or api.getUserInfo(uid, true). Persists newly resolved names.
 */
export async function getStrictUserName(
  api,
  uid,
  { threadInfo = null, mentionName = '', fallbackToId = false } = {}
) {
  const cleanUid = String(uid || '').trim();
  if (!cleanUid) return fallbackToId ? '' : 'Unknown User';

  const cleanMention = String(mentionName || '').replace(/^@/, '').trim();
  if (isRealName(cleanMention)) {
    const stored = await getOrCreateUser(cleanUid);
    if (!isRealName(stored?.name)) {
      await saveUser(cleanUid, { name: cleanMention });
    }
    return cleanMention;
  }

  if (Array.isArray(threadInfo?.userInfo)) {
    const match = threadInfo.userInfo.find((entry) => String(entry?.id) === cleanUid);
    if (isRealName(match?.name)) {
      const realName = match.name.trim();
      const stored = await getOrCreateUser(cleanUid);
      if (!isRealName(stored?.name)) {
        await saveUser(cleanUid, { name: realName });
      }
      return realName;
    }
  }

  const stored = await getOrCreateUser(cleanUid);
  if (isRealName(stored?.name)) {
    return stored.name.trim();
  }

  if (api) {
    const fetched = await getUserName(api, cleanUid);
    if (isRealName(fetched)) {
      const realName = fetched.trim();
      await saveUser(cleanUid, { name: realName });
      return realName;
    }
  }

  return fallbackToId ? cleanUid : 'Unknown User';
}

export async function getUserWithStrictName(api, uid, options = {}) {
  const cleanUid = String(uid || '').trim();
  const user = await getOrCreateUser(cleanUid);
  const name = await getStrictUserName(api, cleanUid, options);
  return { ...user, name };
}

export function isBotUser(uid, botUid) {
  return Boolean(uid && botUid && String(uid).trim() === String(botUid).trim());
}
