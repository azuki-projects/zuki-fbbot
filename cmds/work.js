import { saveUser } from '../utils/db.js';
import { addXp, formatDuration, formatMoney, hasActiveBuff, JOBS } from '../utils/economy.js';
import { ECONOMY_DEFAULTS } from '../data/config.js';
import { buildCard, SYMBOLS, treeList } from '../utils/symbols.js';
import { toSansBold, toSmallCaps } from '../utils/fonts.js';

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
      return reply(`${SYMBOLS.cooldown} Resting after your last shift. Work again in ${wait}.`);
    }

    const job = JOBS[Math.floor(Math.random() * JOBS.length)];
    const baseEarned = Math.floor(Math.random() * (job.max - job.min + 1)) + job.min;
    const levelBonus = Math.floor(((user.level || 1) - 1) * 35);
    const hasClover = hasActiveBuff(user, 'multiplierUntil');
    const earned = Math.floor((baseEarned + levelBonus) * (hasClover ? 1.5 : 1));
    const xpGain = Math.floor(Math.random() * 25) + 30;
    const xpUpdate = addXp(user, xpGain);
    const nextWallet = (user.balance || 0) + earned + xpUpdate.bonus;

    await saveUser(user.uid, {
      job: job.title,
      balance: nextWallet,
      lastWork: new Date(now),
      xp: xpUpdate.xp,
      level: xpUpdate.level,
    });

    const items = [
      `${toSmallCaps('earned')}: ${toSansBold(formatMoney(earned))}${hasClover ? ' (1.5x Clover)' : ''}`,
      `${toSmallCaps('xp gained')}: +${xpGain} XP`,
    ];
    if (xpUpdate.leveledUp) {
      items.push(`${SYMBOLS.star} Level Up! Lv.${xpUpdate.level} (+${formatMoney(xpUpdate.bonus)})`);
    }
    items.push(`${toSmallCaps('wallet')}: ${formatMoney(nextWallet)}`);

    return reply(
      buildCard({
        title: `${SYMBOLS.bolt} ${toSansBold('SHIFT COMPLETE')} ${SYMBOLS.smallDot} ${job.title}`,
        body: treeList(items),
      })
    );
  },
};
