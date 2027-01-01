import { getConfig, getOrCreateThread, saveThread } from '../utils/db.js';
import {
  addUserToGroup,
  getThreadInfoSafe,
  sendReply,
  setBotNickname,
  setUserNickname,
} from '../utils/messenger.js';
import { getStrictUserName } from '../utils/users.js';
import { logger } from '../utils/logger.js';

const NICK_RESTORE_GUARD_MS = 10000;
const pendingNickRestores = new Map();

function applyTemplate(template, vars) {
  let out = String(template || '');
  for (const [key, val] of Object.entries(vars)) {
    out = out.replace(new RegExp(`\\{${key}\\}`, 'gi'), String(val ?? ''));
  }
  return out.trim();
}

function isPendingRestore(threadID, participantID, incomingNick) {
  const key = `${threadID}:${participantID}`;
  const entry = pendingNickRestores.get(key);
  if (!entry) return false;
  if (Date.now() > entry.expiresAt) {
    pendingNickRestores.delete(key);
    return false;
  }
  if (entry.targetNick === incomingNick) {
    pendingNickRestores.delete(key);
    return true;
  }
  return false;
}

function markPendingRestore(threadID, participantID, targetNick) {
  const key = `${threadID}:${participantID}`;
  pendingNickRestores.set(key, {
    targetNick: String(targetNick ?? ''),
    expiresAt: Date.now() + NICK_RESTORE_GUARD_MS,
  });
  if (pendingNickRestores.size > 500) {
    const oldest = pendingNickRestores.keys().next().value;
    pendingNickRestores.delete(oldest);
  }
}

export async function handleEvent({ api, event, botUid }) {
  if (!event || !event.threadID) return;
  const threadID = String(event.threadID);
  const config = await getConfig();

  const thread = await getOrCreateThread(threadID, { isGroup: true });
  if (thread.banned) return;

  const prefixLabel = config.noPrefix ? '' : config.prefix || '!';
  const botName = config.botName || 'Mint Bot';

  if (event.logMessageType === 'log:thread-name') {
    const newName = event.logMessageData?.name || '';
    if (newName) {
      await saveThread(threadID, { name: newName, lastActive: new Date() });
      logger.info('event', `Thread ${threadID} renamed to "${newName}".`);
    }
    return;
  }

  // Anti-change-nickname (strictly per-GC)
  if (event.logMessageType === 'log:user-nickname') {
    if (!thread.antiNickEnabled) return;

    const participantId = String(
      event.logMessageData?.participant_id || event.logMessageData?.participantId || ''
    );
    if (!participantId) return;

    const newNick = String(event.logMessageData?.nickname ?? '');
    const authorId = String(event.author || '');

    // Prevent restore loops
    if (botUid && authorId && authorId === String(botUid)) return;
    if (isPendingRestore(threadID, participantId, newNick)) return;

    const lockedMap =
      thread.lockedNicknames && typeof thread.lockedNicknames === 'object'
        ? thread.lockedNicknames
        : {};
    if (!Object.prototype.hasOwnProperty.call(lockedMap, participantId)) return;

    const lockedNick = String(lockedMap[participantId] ?? '');
    if (newNick === lockedNick) return;

    markPendingRestore(threadID, participantId, lockedNick);
    const restored = await setUserNickname(api, lockedNick, threadID, participantId);
    if (restored) {
      const memberName = await getStrictUserName(api, participantId);
      const label = lockedNick ? `"${lockedNick}"` : 'default (cleared)';
      await sendReply(api, `🔒 Nickname lock is active — restored ${memberName}'s nickname to ${label}.`, threadID);
      logger.info('antinick', `Restored nickname for ${participantId} in ${threadID} to ${label}.`);
    } else {
      pendingNickRestores.delete(`${threadID}:${participantId}`);
      logger.warn('antinick', `Failed to restore nickname for ${participantId} in ${threadID}.`);
    }
    return;
  }

  // Members added (bot or regular users)
  if (event.logMessageType === 'log:subscribe') {
    const addedParticipants = Array.isArray(event.logMessageData?.addedParticipants)
      ? event.logMessageData.addedParticipants
      : [];

    const botWasAdded = addedParticipants.some(
      (person) => String(person.userFbId || person.id || '') === String(botUid)
    );

    if (botWasAdded) {
      logger.success('event', `Bot was added to group chat ${threadID}.`);

      const threadInfo = await getThreadInfoSafe(api, threadID);
      const threadName = threadInfo?.name || thread.name || 'this group chat';

      const targetNick = (config.botNickname || `[ ${prefixLabel || 'NO-PREFIX'} ] ${botName}`)
        .replace(/\{prefix\}/gi, prefixLabel || 'no-prefix')
        .replace(/\{botName\}/gi, botName)
        .trim();

      const nickUpdated = await setBotNickname(api, targetNick, threadID, botUid);

      const template =
        config.welcomeMessage ||
        'Thank you for adding me to this group chat! Type {prefix}help to browse commands and economy games.';
      const greeting = applyTemplate(template, {
        prefix: prefixLabel,
        group: threadName,
        botName,
        nickname: targetNick,
      });

      await sendReply(api, greeting, threadID);

      await saveThread(threadID, {
        name: threadName,
        autoNicknameSet: nickUpdated,
        welcomeSent: true,
        lastActive: new Date(),
      });

      if (nickUpdated) {
        logger.success('nickname', `Auto-set nickname to "${targetNick}" in ${threadName} (${threadID}).`);
      } else {
        logger.warn('nickname', `Welcome sent to ${threadID}, nickname update was skipped or rejected.`);
      }
      return;
    }

    // Auto welcome new members
    if (addedParticipants.length > 0 && config.memberWelcomeEnabled !== false) {
      const names = [];
      for (const person of addedParticipants.slice(0, 10)) {
        const uid = person.userFbId || person.id;
        const name = person.fullName || (await getStrictUserName(api, uid));
        if (name) names.push(name);
      }
      if (names.length > 0) {
        const threadInfo = await getThreadInfoSafe(api, threadID);
        const groupName = threadInfo?.name || thread.name || 'the group';
        if (threadInfo?.name) {
          await saveThread(threadID, { name: threadInfo.name, lastActive: new Date() });
        }
        const memberCount = Array.isArray(threadInfo?.participantIDs)
          ? threadInfo.participantIDs.length
          : '';
        const template =
          config.memberWelcomeMessage ||
          'Welcome to {group}, {names}! Use {prefix}help to see commands and games.';
        const text = applyTemplate(template, {
          names: names.join(', '),
          name: names[0],
          group: groupName,
          prefix: prefixLabel,
          botName,
          count: memberCount || '',
        });
        if (text) {
          await sendReply(api, text, threadID);
        }
      }
    }
    return;
  }

  // Member left or was removed from group
  if (event.logMessageType === 'log:unsubscribe') {
    const leftId = String(event.logMessageData?.leftParticipantFbId || '');
    if (!leftId) return;

    if (botUid && leftId === String(botUid)) {
      logger.warn('event', `Bot was removed from group chat ${threadID}.`);
      return;
    }

    const authorId = String(event.author || event.logMessageData?.removedBy || '');
    const isSelfLeave = !authorId || authorId === leftId;

    const threadInfo = await getThreadInfoSafe(api, threadID);
    const groupName = threadInfo?.name || thread.name || 'the group';
    if (threadInfo?.name) {
      await saveThread(threadID, { name: threadInfo.name, lastActive: new Date() });
    }

    const memberName = await getStrictUserName(api, leftId);

    // Anti-leave (strictly per-GC): only re-add members who left on their own and are not ignored
    const ignoredList = Array.isArray(thread.antiLeaveIgnored) ? thread.antiLeaveIgnored.map(String) : [];
    if (isSelfLeave && thread.antiLeaveEnabled && !ignoredList.includes(leftId)) {
      const added = await addUserToGroup(api, leftId, threadID);
      if (added.ok) {
        await sendReply(api, `↩️ ${memberName} tried to leave and was added back to ${groupName}.`, threadID);
        logger.info('antileave', `Re-added ${memberName} (${leftId}) to ${threadID}.`);
        return;
      }
      logger.warn('antileave', `Could not re-add ${leftId} to ${threadID}: ${added.error}`);
      await sendReply(
        api,
        `⚠ Could not re-add ${memberName} to ${groupName}: ${added.error || 'privacy restriction'}.`,
        threadID
      );
      return;
    }

    // Auto goodbye / removal message
    if (config.memberLeaveEnabled !== false) {
      if (isSelfLeave) {
        const template = config.memberLeaveMessage || '{name} left {group}.';
        const text = applyTemplate(template, {
          name: memberName,
          group: groupName,
          actor: memberName,
          prefix: prefixLabel,
          botName,
        });
        if (text) await sendReply(api, text, threadID);
      } else {
        const actorName = await getStrictUserName(api, authorId);
        const template = config.memberKickMessage || '{name} was removed from {group} by {actor}.';
        const text = applyTemplate(template, {
          name: memberName,
          group: groupName,
          actor: actorName,
          prefix: prefixLabel,
          botName,
        });
        if (text) await sendReply(api, text, threadID);
      }
    }
  }
}
