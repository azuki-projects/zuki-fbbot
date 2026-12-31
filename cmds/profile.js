import { getOrCreateUser } from '../utils/db.js';
import { formatMoney, hasActiveBuff, renderProgressBar, xpForNextLevel } from '../utils/economy.js';
import { getUserRole, roleLabel } from '../utils/messenger.js';

export default {
  meta: {
    name: 'profile',
    aliases: ['me', 'stats', 'card'],
    usage: 'profile [@mention | uid]',
    role: 0,
    category: 'General',
    cooldown: 3,
    description: 'View a detailed player card with economy totals, win rate, job, buffs, and role.',
  },
  async execute({ args, event, user, config, threadInfo, reply }) {
    const mentionId = Object.keys(event.mentions || {})[0];
    const targetId = mentionId || (/^\d{5,25}$/.test(args[0] || '') ? args[0] : user.uid);
    const target = targetId === user.uid ? user : await getOrCreateUser(targetId);

    const wins = target.wins || 0;
    const losses = target.losses || 0;
    const games = wins + losses;
    const winRate = games > 0 ? `${((wins / games) * 100).toFixed(1)}%` : '0.0%';

    const neededXp = xpForNextLevel(target.level || 1);
    const bar = renderProgressBar(target.xp || 0, neededXp, 10);
    const role = getUserRole(target.uid, config, threadInfo);

    const buffs = [];
    if (hasActiveBuff(target, 'shieldUntil')) buffs.push('Padlock');
    if (hasActiveBuff(target, 'multiplierUntil')) buffs.push('1.5x Clover');

    const lines = [
      `PLAYER PROFILE · ${target.name}`,
      `────────────────────`,
      `UID: ${target.uid}`,
      `Role: ${roleLabel(role)}`,
      `Status: ${target.banned ? `Banned (${target.banReason || 'No reason'})` : 'Active'}`,
      `Job: ${target.job || 'Freelancer'}`,
      `Level ${target.level || 1}: [${bar}] ${target.xp || 0}/${neededXp}`,
      `Net Worth: ${formatMoney((target.balance || 0) + (target.bank || 0))}`,
      `Wallet / Bank: ${formatMoney(target.balance || 0)} / ${formatMoney(target.bank || 0)}`,
      `Game Record: ${wins}W · ${losses}L (${winRate})`,
      `Daily Streak: ${target.streak || 0} days`,
      `Commands Used: ${target.commandsUsed || 0}`,
      `Active Buffs: ${buffs.length ? buffs.join(', ') : 'None'}`,
    ];

    return reply(lines.join('\n'));
  },
};
