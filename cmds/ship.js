import { getOrCreateUser, saveUser } from '../utils/db.js';
import { getUserName } from '../utils/messenger.js';
import { renderProgressBar } from '../utils/economy.js';
import { pickPairMessage } from '../data/pairMessages.js';
import { ARROWS, BOX, LINES, SYMBOLS } from '../utils/symbols.js';
import { toSansBold, toSmallCaps } from '../utils/fonts.js';

async function resolveName(api, uid, mentionName = '') {
  if (mentionName) return mentionName.replace(/^@/, '').trim();
  const stored = await getOrCreateUser(uid);
  if (stored?.name && stored.name !== 'Messenger User') return stored.name;
  const fetched = await getUserName(api, uid);
  if (fetched && fetched !== 'Messenger User') {
    await saveUser(uid, { name: fetched });
    return fetched;
  }
  return String(uid);
}

export default {
  meta: {
    name: 'ship',
    aliases: ['lovecheck', 'compat'],
    usage: 'ship <@user1> [@user2] (or reply to a user)',
    role: 0,
    category: 'Fun',
    cooldown: 4,
    description: 'Checks the love compatibility percentage between two users with a bordered meter.',
  },
  async execute({ api, event, args, user, displayPrefix, reply }) {
    const mentions = Object.entries(event.mentions || {});
    let nameA = '';
    let nameB = '';

    if (mentions.length >= 2) {
      nameA = await resolveName(api, mentions[0][0], mentions[0][1]);
      nameB = await resolveName(api, mentions[1][0], mentions[1][1]);
    } else if (mentions.length === 1) {
      nameA = user.name || (await resolveName(api, user.uid));
      nameB = await resolveName(api, mentions[0][0], mentions[0][1]);
    } else if (event.type === 'message_reply' && event.messageReply?.senderID) {
      nameA = user.name || (await resolveName(api, user.uid));
      nameB = await resolveName(api, event.messageReply.senderID);
    } else if (args.length >= 2) {
      nameA = args[0];
      nameB = args.slice(1).join(' ');
    } else {
      return reply(`Usage: ${displayPrefix}ship <@user1> [@user2] (or reply to someone)`);
    }

    const percent = Math.floor(Math.random() * 101);
    const { bracket, message } = pickPairMessage(percent);
    const bar = renderProgressBar(percent, 100, 10);
    const heart = percent >= 81 ? '💘' : percent >= 61 ? '💖' : percent >= 41 ? '💗' : percent >= 21 ? '💓' : '💔';

    const card = [
      `${BOX.tl}${LINES.heavy}${BOX.tr}`,
      `${BOX.v} ${heart} ${toSansBold('SHIP COMPATIBILITY')}`,
      `${BOX.sep}${LINES.thin}`,
      `${BOX.v} ${SYMBOLS.user} ${nameA} ${ARROWS.both} ${nameB}`,
      `${BOX.v} ${toSmallCaps('score')} ${ARROWS.rightThin} ${toSansBold(`${percent}%`)} (${bracket})`,
      `${BOX.v} [${bar}]`,
      `${BOX.sep}${LINES.dashed}`,
      `${BOX.v} "${message}"`,
      `${BOX.bl}${LINES.heavy}${BOX.br}`,
    ].join('\n');

    return reply(card);
  },
};
