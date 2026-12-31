import { setBotNickname } from '../utils/messenger.js';
import { SYMBOLS } from '../utils/symbols.js';

export default {
  meta: {
    name: 'setnick',
    aliases: ['botnick', 'nick'],
    usage: 'setnick <new nickname>',
    role: 1,
    category: 'Group',
    cooldown: 5,
    description: 'Change the bot nickname inside the current group chat.',
  },
  async execute({ api, args, event, botUid, displayPrefix, reply }) {
    const nick = args.join(' ').trim();
    if (!nick) return reply(`Usage: ${displayPrefix}setnick <new nickname>`);
    const ok = await setBotNickname(api, nick, event.threadID, botUid);
    if (ok) return reply(`${SYMBOLS.check} Bot nickname updated to "${nick}".`);
    return reply(`${SYMBOLS.cross} Facebook did not allow updating the nickname in this thread.`);
  },
};
