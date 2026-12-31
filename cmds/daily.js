import { saveUser } from '../utils/db.js';
import { addXp, formatDuration, formatMoney, hasActiveBuff } from '../utils/economy.js';
import { ECONOMY_DEFAULTS } from '../data/config.js';

export default {
  meta: {
    name: 'daily',
    aliases: ['claim', 'checkin'],
    usage: 'daily',
    role: 0,
    category: 'Economy',
    cooldown: 5,
    description: 'Claim your daily coin reward with consecutive login streak bonuses and multiplier support.',
  },
  async execute({ user, reply }) {
    const now = Date.now();
    const last = user.lastDaily ? new Date(user.lastDaily).getTime() : 0;

    if (last && now - last < ECONOMY_DEFAULTS.dailyCooldownMs) {
      const wait = formatDuration(ECONOMY_DEFAULTS.dailyCooldownMs - (now - last));
      return reply(`You already claimed your daily reward.\nNext claim available in ${wait}.`);
    }

    const streak = last && now - last <= ECONOMY_DEFAULTS.streakResetMs ? (user.streak || 0) + 1 : 1;
    const baseReward =
      ECONOMY_DEFAULTS.dailyBaseReward +
      Math.min(streak, ECONOMY_DEFAULTS.dailyMaxStreakDays) * ECONOMY_DEFAULTS.dailyStreakBonus;
    const hasClover = hasActiveBuff(user, 'multiplierUntil');
    const finalReward = Math.floor(baseReward * (hasClover ? 1.5 : 1));

    const xpUpdate = addXp(user, 75 + Math.min(streak, 10) * 10);
    const totalAdded = finalReward + xpUpdate.bonus;

    await saveUser(user.uid, {
      balance: (user.balance || 0) + totalAdded,
      streak,
      lastDaily: new Date(now),
      xp: xpUpdate.xp,
      level: xpUpdate.level,
    });

    const lines = [
      `DAILY REWARD CLAIMED`,
      `────────────────────`,
      `Base Payout: ${formatMoney(baseReward)}`,
      `Streak: Day ${streak}`,
      hasClover ? `Lucky Clover: 1.5x active -> ${formatMoney(finalReward)}` : `Total Reward: ${formatMoney(finalReward)}`,
      `XP Gained: +${75 + Math.min(streak, 10) * 10} XP`,
    ];

    if (xpUpdate.leveledUp) {
      lines.push(`Level Up! Now Level ${xpUpdate.level} (+${formatMoney(xpUpdate.bonus)} bonus)`);
    }

    lines.push(`New Wallet: ${formatMoney((user.balance || 0) + totalAdded)}`);
    return reply(lines.join('\n'));
  },
};
