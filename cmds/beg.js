import { saveUser } from '../utils/db.js';
import { addXp, formatMoney } from '../utils/economy.js';
import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold, toSmallCaps } from '../utils/fonts.js';

const BEG_LINES = [
  'A kind stranger tossed you some spare coins.',
  'You found lucky coins under a bench.',
  'A generous friend tipped your coffee cup.',
  'Someone dropped a coin pouch and told you to keep it.',
  'A street musician shared their earnings with you.',
];

export default {
  meta: {
    name: 'beg',
    aliases: ['plead', 'spare'],
    usage: 'beg',
    role: 0,
    category: 'Economy',
    cooldown: 20,
    description: 'Ask strangers for a small amount of coins with zero risk.',
  },
  async execute({ user, reply }) {
    const reward = Math.floor(Math.random() * 180) + 40;
    const line = BEG_LINES[Math.floor(Math.random() * BEG_LINES.length)];
    const wallet = Math.floor(user.balance || 0);
    const xpUpdate = addXp(user, 6);
    const nextBalance = wallet + reward + xpUpdate.bonus;

    await saveUser(user.uid, {
      balance: nextBalance,
      xp: xpUpdate.xp,
      level: xpUpdate.level,
    });

    return reply(
      buildCard({
        title: `${SYMBOLS.coin} ${toSansBold('LUCKY FIND')}`,
        body: [
          line,
          `${SYMBOLS.check} Received +${toSansBold(formatMoney(reward))}`,
          `${toSmallCaps('wallet')}: ${formatMoney(nextBalance)}`,
        ],
      })
    );
  },
};
