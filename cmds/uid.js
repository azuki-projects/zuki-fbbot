import { getStrictUserName, resolveTargetUid } from '../utils/users.js';
import { buildCard, ARROWS, SYMBOLS } from '../utils/symbols.js';
import { toSansBold, toSmallCaps } from '../utils/fonts.js';

export default {
  meta: {
    name: 'uid',
    aliases: ['id', 'userid'],
    usage: 'uid [@mention | uid | group] (or reply to a user)',
    role: 0,
    category: 'Utility',
    cooldown: 2,
    description: 'Shows the Facebook UID and strict display name of yourself, a mentioned/replied user, or this group Thread ID.',
  },
  async execute({ api, event, args, user, threadInfo, reply }) {
    const firstArg = (args[0] || '').toLowerCase();
    if (['group', 'gc', 'thread', 'tid'].includes(firstArg)) {
      return reply(
        buildCard({
          title: `${SYMBOLS.group} ${toSansBold('THREAD ID')}`,
          body: [`${toSmallCaps('thread')} ${ARROWS.rightThin} ${event.threadID}`],
        })
      );
    }

    const target = resolveTargetUid({ event, args, user, allowSelf: true });
    const name = await getStrictUserName(api, target.uid, {
      threadInfo,
      mentionName: target.mentionName,
      fallbackToId: false,
    });

    return reply(
      buildCard({
        title: `${SYMBOLS.user} ${toSansBold('USER ID')}`,
        body: [
          `${toSmallCaps('name')} ${ARROWS.rightThin} ${name}`,
          `${toSmallCaps('uid')} ${ARROWS.rightThin} ${target.uid}`,
        ],
      })
    );
  },
};
