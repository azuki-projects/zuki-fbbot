import { saveUser } from '../utils/db.js';
import { addXp, formatDuration, formatMoney, hasActiveBuff, JOBS } from '../utils/economy.js';
import { ECONOMY_DEFAULTS } from '../data/config.js';

export default {
  meta: {
    name: 'work',
    aliases: ['shift', 'earn'],
    usage: 'work',
    role: 0,
    category: 'Economy',
    cooldown: 5,
    description: 'Complete a random job shift to earn coins and XP every 10 minutes.',
  },
  async execute({ user, reply }) {
    const now = Date.now();
    const last = user.lastWork ? new Date(user.lastWork).getTime() : 0;

    if (last && now - last < ECONOMY_DEFAULTS.workCooldownMs) {
      const wait = formatDuration(ECONOMY_DEFAULTS.workCooldownMs - (now - last));
      return reply(`You are resting after your last shift. Work again in ${wait}.`);
    }

    const job = JOBS[Math.floor(Math.random() * JOBS.length)];
    const baseEarned = Math.floor(Math.random() * (job.max - job.min + 1)) + job.min;
    const levelBonus = Math.floor(((user.level || 1) - 1) * 35);
    const hasClover = hasActiveBuff(user, 'multiplierUntil');
    const earned = Math.floor((baseEarned + levelBonus) * (hasClover ? 1.5 : 1));
    const xpGain = Math.floor(Math.random() * 25) + 30;
    const xpUpdate = addXp(user, xpGain);

    await saveUser(user.uid, {
      job: job.title,
      balance: (user.balance || 0) + earned + xpUpdate.bonus,
      lastWork: new Date(now),
      xp: xpUpdate.xp,
      level: xpUpdate.level,
    });

    const lines = [
      `SHIFT COMPLETE · ${job.title}`,
      `────────────────────`,
      `Earned: ${formatMoney(earned)}${hasClover ? ' (1.5x Clover)' : ''}`,
      `XP Gained: +${xpGain} XP`,
    ];
    if (xpUpdate.leveledUp) {
      lines.push(`Level Up! Now Level ${xpUpdate.level} (+${formatMoney(xpUpdate.bonus)} bonus)`);
    }
    lines.push(`Wallet: ${formatMoney((user.balance || 0) + earned + xpUpdate.bonus)}`);

    return reply(lines.join('\n'));
  },
};
