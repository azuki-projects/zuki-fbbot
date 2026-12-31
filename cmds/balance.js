import { getOrCreateUser, listUsers } from '../utils/db.js';
import { formatMoney, xpForNextLevel, renderProgressBar } from '../utils/economy.js';

export default {
  meta: {
    name: 'balance',
    aliases: ['bal', 'wallet', 'money', 'coins'],
    usage: 'balance [@mention | uid]',
    role: 0,
    category: 'Economy',
    cooldown: 3,
    description: 'Check your wallet balance, bank savings, net worth, global rank, and XP progress.',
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

    const lines = [
      `BALANCE · ${target.name}`,
      `────────────────────`,
      `Wallet: ${formatMoney(wallet)}`,
      `Bank: ${formatMoney(bank)}`,
      `Net Worth: ${formatMoney(netWorth)}`,
      `Global Rank: ${rankText}`,
      `Level ${target.level || 1}: [${bar}] ${target.xp || 0}/${neededXp} XP`,
    ];

    return reply(lines.join('\n'));
  },
};
