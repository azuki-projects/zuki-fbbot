import { getOrCreateUser, listUsers } from '../utils/db.js';
import { formatMoney, xpForNextLevel, renderProgressBar } from '../utils/economy.js';
import { getStrictUserName, resolveTargetUid } from '../utils/users.js';
import { buildCard, SYMBOLS, treeList } from '../utils/symbols.js';
import { toSansBold, toSmallCaps } from '../utils/fonts.js';

export default {
  meta: {
    name: 'balance',
    aliases: ['bal', 'wallet', 'money', 'coins'],
    usage: 'balance [@mention | uid] (or reply to a user)',
    role: 0,
    category: 'Economy',
    cooldown: 3,
    description: 'Check wallet, bank, net worth, global rank, and XP progress card.',
  },
  async execute({ api, args, event, user, threadInfo, reply }) {
    const resolved = resolveTargetUid({ event, args, user, allowSelf: true });
    const target = resolved.isSelf ? user : await getOrCreateUser(resolved.uid);
    const displayName = await getStrictUserName(api, target.uid, {
      threadInfo,
      mentionName: resolved.mentionName,
    });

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
        title: `${SYMBOLS.money} ${toSansBold('BALANCE')} ${SYMBOLS.smallDot} ${displayName}`,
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
