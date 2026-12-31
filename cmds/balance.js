import { getOrCreateUser, listUsers } from '../utils/db.js';
import { formatMoney, xpForNextLevel, renderProgressBar } from '../utils/economy.js';
import { buildCard, SYMBOLS, treeList } from '../utils/symbols.js';
import { toSansBold, toSmallCaps } from '../utils/fonts.js';

export default {
  meta: {
    name: 'balance',
    aliases: ['bal', 'wallet', 'money', 'coins'],
    usage: 'balance [@mention | uid]',
    role: 0,
    category: 'Economy',
    cooldown: 3,
    description: 'Check wallet, bank, net worth, global rank, and XP progress card.',
  },
  async execute({ args, event, user, reply }) {
    const mentionId = Object.keys(event.mentions || {})[0];
    const targetId = mentionId || (/^\d{5,25}$/.test(args[0] || '') ? args[0] : user.uid);
    const target = targetId === user.uid ? user : await getOrCreateUser(targetId);

    const wallet = Math.floor(target.balance || 0);
    const bank = Math.floor(target.bank || 0);
    const netWorth = wallet + bank;

    const allUsers = await listUsers({ limit: 200, sortBy: 'wealth' });
    const rankIndex = allUsers.findIndex((u) => u.uid === target.uid);
    const rankText = rankIndex >= 0 ? `#${rankIndex + 1}` : 'Unranked';

    const neededXp = xpForNextLevel(target.level || 1);
    const bar = renderProgressBar(target.xp || 0, neededXp, 10);

    return reply(
      buildCard({
        title: `${SYMBOLS.money} ${toSansBold('BALANCE')} ${SYMBOLS.smallDot} ${target.name}`,
        body: treeList([
          `${toSmallCaps('wallet')}: ${toSansBold(formatMoney(wallet))}`,
          `${toSmallCaps('bank')}: ${formatMoney(bank)}`,
          `${toSmallCaps('net worth')}: ${formatMoney(netWorth)}`,
          `${toSmallCaps('global rank')}: ${rankText}`,
          `Lv.${target.level || 1} [${bar}] ${target.xp || 0}/${neededXp} XP`,
        ]),
      })
    );
  },
};
