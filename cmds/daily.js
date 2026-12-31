import { saveUser } from '../utils/db.js';
import { addXp, formatDuration, formatMoney, hasActiveBuff } from '../utils/economy.js';
import { ECONOMY_DEFAULTS } from '../data/config.js';
import { buildCard, SYMBOLS, treeList } from '../utils/symbols.js';
import { toSansBold, toSmallCaps } from '../utils/fonts.js';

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
      return reply(`${SYMBOLS.cooldown} You already claimed your daily reward.\nNext claim in ${wait}.`);
    }

    const streak = last && now - last <= ECONOMY_DEFAULTS.streakResetMs ? (user.streak || 0) + 1 : 1;
    const baseReward =
      ECONOMY_DEFAULTS.dailyBaseReward +
      Math.min(streak, ECONOMY_DEFAULTS.dailyMaxStreakDays) * ECONOMY_DEFAULTS.dailyStreakBonus;
    const hasClover = hasActiveBuff(user, 'multiplierUntil');
    const finalReward = Math.floor(baseReward * (hasClover ? 1.5 : 1));
    const xpGain = 75 + Math.min(streak, 10) * 10;
    const xpUpdate = addXp(user, xpGain);
    const totalAdded = finalReward + xpUpdate.bonus;
    const nextWallet = (user.balance || 0) + totalAdded;

    await saveUser(user.uid, {
      balance: nextWallet,
      streak,
      lastDaily: new Date(now),
      xp: xpUpdate.xp,
      level: xpUpdate.level,
    });

    const items = [
      `${toSmallCaps('base payout')}: ${formatMoney(baseReward)}`,
      `${toSmallCaps('streak')}: ${SYMBOLS.fire} Day ${streak}`,
      hasClover
        ? `${SYMBOLS.spark} Lucky Clover 1.5x: ${formatMoney(finalReward)}`
        : `${toSmallCaps('reward')}: ${formatMoney(finalReward)}`,
      `${toSmallCaps('xp gained')}: +${xpGain} XP`,
    ];
    if (xpUpdate.leveledUp) {
      items.push(`${SYMBOLS.star} Level Up! Lv.${xpUpdate.level} (+${formatMoney(xpUpdate.bonus)})`);
    }
    items.push(`${toSmallCaps('wallet')}: ${toSansBold(formatMoney(nextWallet))}`);

    return reply(
      buildCard({
        title: `${SYMBOLS.check} ${toSansBold('DAILY CLAIMED')}`,
        body: treeList(items),
      })
    );
  },
};
