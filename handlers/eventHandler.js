import { getConfig, getOrCreateThread, saveThread } from '../utils/db.js';
import { sendReply, setBotNickname, getThreadInfoSafe, getUserName } from '../utils/messenger.js';
import { logger } from '../utils/logger.js';

export async function handleEvent({ api, event, botUid }) {
  if (!event || !event.threadID) return;
  const threadID = String(event.threadID);
  const config = await getConfig();

  const thread = await getOrCreateThread(threadID, { isGroup: true });
  if (thread.banned) return;

  if (event.logMessageType === 'log:thread-name') {
    const newName = event.logMessageData?.name || '';
    if (newName) {
      await saveThread(threadID, { name: newName, lastActive: new Date() });
      logger.info('event', `Thread ${threadID} renamed to "${newName}".`);
    }
    return;
  }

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

      const prefixLabel = config.noPrefix ? '' : config.prefix || '!';
      const targetNick = (config.botNickname || `[ ${prefixLabel || 'NO-PREFIX'} ] ${config.botName || 'Mint Bot'}`)
        .replace(/\{prefix\}/gi, prefixLabel || 'no-prefix')
        .replace(/\{botName\}/gi, config.botName || 'Mint Bot')
        .trim();

      const nickUpdated = await setBotNickname(api, targetNick, threadID, botUid);

      const template =
        config.welcomeMessage ||
        'Thank you for adding me to this group chat! Type {prefix}help to browse commands and economy games.';
      const greeting = template
        .replace(/\{prefix\}/gi, prefixLabel)
        .replace(/\{group\}/gi, threadName)
        .replace(/\{botName\}/gi, config.botName || 'Mint Bot')
        .replace(/\{nickname\}/gi, targetNick);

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

    // Welcome regular new members added to the group
    if (addedParticipants.length > 0) {
      const names = [];
      for (const person of addedParticipants.slice(0, 5)) {
        const name = person.fullName || (await getUserName(api, person.userFbId || person.id));
        if (name) names.push(name);
      }
      if (names.length > 0) {
        const threadInfo = await getThreadInfoSafe(api, threadID);
        const groupName = threadInfo?.name || thread.name || 'the group';
        if (threadInfo?.name) {
          await saveThread(threadID, { name: threadInfo.name, lastActive: new Date() });
        }
        const prefixLabel = config.noPrefix ? '' : config.prefix || '!';
        await sendReply(
          api,
          `Welcome to ${groupName}, ${names.join(', ')}! Use ${prefixLabel}help to see commands and games.`,
          threadID
        );
      }
    }
    return;
  }

  if (event.logMessageType === 'log:unsubscribe') {
    const leftId = String(event.logMessageData?.leftParticipantFbId || '');
    if (leftId && leftId === String(botUid)) {
      logger.warn('event', `Bot was removed from group chat ${threadID}.`);
    }
  }
}
