import { saveThread } from '../utils/db.js';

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
          ? `Group prefix override set to "${next}".`
          : `Group prefix override cleared. Now using global prefix "${config.prefix || 'none'}".`
      );
    }

    return reply(
      [
        `GROUP THREAD INFO`,
        `────────────────────`,
        `Name: ${thread.name || 'Group Chat'}`,
        `Thread ID: ${thread.threadID}`,
        `Messages Seen: ${thread.messageCount || 0}`,
        `Custom Prefix: ${thread.prefixOverride || 'Default'}`,
        `Welcome Sent: ${thread.welcomeSent ? 'Yes' : 'No'}`,
        `Auto Nickname: ${thread.autoNicknameSet ? 'Set' : 'Pending'}`,
        `Status: ${thread.banned ? `Banned (${thread.banReason || 'No reason'})` : 'Active'}`,
      ].join('\n')
    );
  },
};
