import { saveThread } from '../utils/db.js';
import { buildCard, SYMBOLS, treeList } from '../utils/symbols.js';
import { toSansBold, toSmallCaps } from '../utils/fonts.js';

export default {
  meta: {
    name: 'thread',
    aliases: ['gc', 'group'],
    usage: 'thread [info | prefix <symbol | reset>]',
    role: 1,
    category: 'Group',
    cooldown: 3,
    description: 'Inspect current group chat details or set a custom prefix override for this group.',
  },
  async execute({ args, thread, config, reply }) {
    const sub = (args[0] || 'info').toLowerCase();

    if (sub === 'prefix') {
      const value = (args[1] || '').trim();
      if (!value) {
        return reply(`Current group prefix override: ${thread.prefixOverride || 'None (using global)'}`);
      }
      const next = value.toLowerCase() === 'reset' ? '' : value.slice(0, 6);
      await saveThread(thread.threadID, { prefixOverride: next });
      return reply(
        next
          ? `${SYMBOLS.check} Group prefix override set to "${next}".`
          : `${SYMBOLS.check} Group prefix override cleared. Now using global "${config.prefix || 'none'}".`
      );
    }

    return reply(
      buildCard({
        title: `${SYMBOLS.group} ${toSansBold(thread.name || 'Group Chat')}`,
        subtitle: `ID ${thread.threadID}`,
        body: treeList([
          `${toSmallCaps('messages')}: ${thread.messageCount || 0}`,
          `${toSmallCaps('custom prefix')}: ${thread.prefixOverride || 'Default'}`,
          `${toSmallCaps('welcome')}: ${thread.welcomeSent ? `${SYMBOLS.check} Sent` : 'No'}`,
          `${toSmallCaps('auto-nick')}: ${thread.autoNicknameSet ? `${SYMBOLS.check} Set` : 'Pending'}`,
          `${toSmallCaps('status')}: ${thread.banned ? `${SYMBOLS.ban} Banned` : `${SYMBOLS.check} Active`}`,
        ]),
      })
    );
  },
};
