import { getStrictUserName, resolveTargetUid } from '../utils/users.js';
import { renderProgressBar } from '../utils/economy.js';
import { ARROWS, buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold, toSmallCaps } from '../utils/fonts.js';

export default {
  meta: {
    name: 'rate',
    aliases: ['how', 'meter'],
    usage: 'rate <trait> [@mention] (or reply to a user)',
    role: 0,
    category: 'Fun',
    cooldown: 3,
    description: 'Rates yourself or a mentioned/replied user from 0% to 100% on any trait.',
  },
  async execute({ api, event, args, user, threadInfo, displayPrefix, reply }) {
    const trait = args
      .filter((a) => !a.startsWith('@') && !/^\d{5,25}$/.test(a))
      .join(' ')
      .trim();

    if (!trait) {
      return reply(`Usage: ${displayPrefix}rate <trait> [@mention] (example: ${displayPrefix}rate smart)`);
    }

    const target = resolveTargetUid({ event, args, user, allowSelf: true });
    const name = await getStrictUserName(api, target.uid, {
      threadInfo,
      mentionName: target.mentionName,
      fallbackToId: false,
    });

    const percent = Math.floor(Math.random() * 101);
    const bar = renderProgressBar(percent, 100, 10);

    return reply(
      buildCard({
        title: `${SYMBOLS.star} ${toSansBold('RATING METER')}`,
        body: [
          `${SYMBOLS.user} ${name}`,
          `${toSmallCaps('trait')} ${ARROWS.rightThin} ${trait}`,
          `${toSmallCaps('score')} ${ARROWS.rightThin} ${toSansBold(`${percent}%`)}`,
          `[${bar}]`,
        ],
      })
    );
  },
};
