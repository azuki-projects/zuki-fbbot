import { react, removeUserFromGroup } from '../utils/messenger.js';
import { logger } from '../utils/logger.js';
import { SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: {
    name: 'out',
    aliases: ['leave', 'exitgc', 'leavegc'],
    usage: 'out',
    role: 1,
    category: 'Group',
    cooldown: 5,
    description: 'Admin-only. Makes the bot leave the current group chat.',
  },
  async execute({ api, event, botUid, reply }) {
    if (!event.isGroup) {
      return reply(`${SYMBOLS.cross} This command can only be used inside a group chat.`);
    }

    const selfUid = String(botUid || (typeof api.getCurrentUserID === 'function' ? api.getCurrentUserID() : '') || '');
    if (!selfUid) {
      return reply(`${SYMBOLS.cross} Could not determine the bot user ID to leave this group chat.`);
    }

    react(api, '👋', event.messageID);
    await reply(`👋 ${toSansBold('Leaving this group chat.')} Goodbye!`);

    const result = await removeUserFromGroup(api, selfUid, event.threadID);
    if (!result.ok) {
      react(api, SYMBOLS.cross, event.messageID);
      logger.warn('out', `Failed to leave thread ${event.threadID}: ${result.error}`);
      return reply(`${SYMBOLS.cross} Could not leave group chat: ${result.error || 'Action rejected.'}`);
    }

    logger.info('out', `Bot left group chat ${event.threadID} on admin request.`);
  },
};
