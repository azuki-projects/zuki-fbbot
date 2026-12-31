import { getOrCreateUser } from '../utils/db.js';
import { formatMoney, hasActiveBuff, renderProgressBar, xpForNextLevel } from '../utils/economy.js';
import { getUserRole, roleLabel } from '../utils/messenger.js';
import { getStrictUserName, resolveTargetUid } from '../utils/users.js';
import { buildCard, SYMBOLS, treeList } from '../utils/symbols.js';
import { toSansBold, toSmallCaps } from '../utils/fonts.js';

export default {
  meta: {
    name: 'profile',
    aliases: ['me', 'stats', 'card'],
    usage: 'profile [@mention | uid] (or reply to a user)',
    role: 0,
    category: 'General',
    cooldown: 3,
    description: 'View a stylized player card with economy totals, win rate, job, buffs, and role.',
  },
  async execute({ api, args, event, user, config, threadInfo, reply }) {
    const resolved = resolveTargetUid({ event, args, user, allowSelf: true });
    const target = resolved.isSelf ? user : await getOrCreateUser(resolved.uid);
    const displayName = await getStrictUserName(api, target.uid, {
      threadInfo,
      mentionName: resolved.mentionName,
    });

    const wins = target.wins || 0;
    const losses = target.losses || 0;
    const games = wins + losses;
    const winRate = games > 0 ? `${((wins / games) * 100).toFixed(1)}%` : '0.0%';

    const neededXp = xpForNextLevel(target.level || 1);
    const bar = renderProgressBar(target.xp || 0, neededXp, 10);
    const role = getUserRole(target.uid, config, threadInfo);

    const buffs = [];
    if (hasActiveBuff(target, 'shieldUntil')) buffs.push(`${SYMBOLS.shield} Padlock`);
    if (hasActiveBuff(target, 'multiplierUntil')) buffs.push(`${SYMBOLS.spark} 1.5x Clover`);

    return reply(
      buildCard({
        title: `${SYMBOLS.user} ${toSansBold(displayName)}`,
        subtitle: `UID ${target.uid} ${SYMBOLS.smallDot} ${roleLabel(role)}`,
        body: treeList([
          `${toSmallCaps('status')}: ${target.banned ? `${SYMBOLS.ban} Banned` : `${SYMBOLS.check} Active`}`,
          `${toSmallCaps('job')}: ${target.job || 'Freelancer'}`,
          `Lv.${target.level || 1} [${bar}] ${target.xp || 0}/${neededXp}`,
          `${toSmallCaps('net worth')}: ${toSansBold(formatMoney((target.balance || 0) + (target.bank || 0)))}`,
          `${toSmallCaps('wallet / bank')}: ${formatMoney(target.balance || 0)} / ${formatMoney(target.bank || 0)}`,
          `${toSmallCaps('games')}: ${wins}W ${SYMBOLS.smallDot} ${losses}L (${winRate})`,
          `${toSmallCaps('streak')}: ${SYMBOLS.fire} ${target.streak || 0} days`,
          `${toSmallCaps('commands')}: ${target.commandsUsed || 0}`,
          `${toSmallCaps('buffs')}: ${buffs.length ? buffs.join(', ') : 'None'}`,
        ]),
      })
    );
  },
};
