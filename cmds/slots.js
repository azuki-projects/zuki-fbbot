import { saveUser } from '../utils/db.js';
import { addXp, formatMoney, parseBetAmount } from '../utils/economy.js';
import { SLOT_PAIR_MULTIPLIER, SLOT_REELS } from '../data/slots.js';

function spinReel() {
  const totalWeight = SLOT_REELS.reduce((sum, r) => sum + r.weight, 0);
  let pick = Math.random() * totalWeight;
  for (const reel of SLOT_REELS) {
    pick -= reel.weight;
    if (pick <= 0) return reel;
  }
  return SLOT_REELS[0];
}

export default {
  meta: {
    name: 'slots',
    aliases: ['slot', 'spin'],
    usage: 'slots <bet | all | half>',
    role: 0,
    category: 'Games',
    cooldown: 4,
    description: 'Spin the 3-reel slot machine with weighted symbols and up to 20x jackpot payout.',
  },
  async execute({ args, user, displayPrefix, reply }) {
    const wallet = Math.floor(user.balance || 0);
    if (!args[0]) {
      return reply(`Usage: ${displayPrefix}slots <bet | all | half>\nWallet: ${formatMoney(wallet)}`);
    }
    const bet = parseBetAmount(args[0], wallet, 250000);
    if (!bet || bet < 10) {
      return reply(`Minimum bet is ${formatMoney(10)}.`);
    }
    if (bet > wallet) {
      return reply(`Insufficient balance. Wallet has ${formatMoney(wallet)}.`);
    }

    const r1 = spinReel();
    const r2 = spinReel();
    const r3 = spinReel();

    let profit = -bet;
    let outcome = 'No match. Better luck next spin!';

    if (r1.symbol === r2.symbol && r2.symbol === r3.symbol) {
      const payout = Math.floor(bet * r1.mult);
      profit = payout - bet;
      outcome = r1.symbol === '7️⃣' ? `JACKPOT! 20x payout (${formatMoney(payout)})` : `Triple match! ${r1.mult}x payout (${formatMoney(payout)})`;
    } else if (r1.symbol === r2.symbol || r2.symbol === r3.symbol || r1.symbol === r3.symbol) {
      const payout = Math.floor(bet * SLOT_PAIR_MULTIPLIER);
      profit = payout - bet;
      outcome = `Pair match! ${SLOT_PAIR_MULTIPLIER}x payout (${formatMoney(payout)})`;
    }

    const won = profit > 0;
    const xpUpdate = addXp(user, won ? 25 : 10);
    const nextBalance = wallet + profit + xpUpdate.bonus;

    await saveUser(user.uid, {
      balance: nextBalance,
      wins: (user.wins || 0) + (won ? 1 : 0),
      losses: (user.losses || 0) + (won ? 0 : 1),
      totalWon: (user.totalWon || 0) + (won ? profit : 0),
      totalLost: (user.totalLost || 0) + (won ? 0 : Math.abs(profit)),
      xp: xpUpdate.xp,
      level: xpUpdate.level,
    });

    return reply(
      [
        `SLOTS · [ ${r1.symbol} | ${r2.symbol} | ${r3.symbol} ]`,
        `────────────────────`,
        outcome,
        `Bet: ${formatMoney(bet)} · Net: ${profit >= 0 ? '+' : '-'}${formatMoney(Math.abs(profit))}`,
        xpUpdate.leveledUp ? `Level Up! Now Level ${xpUpdate.level} (+${formatMoney(xpUpdate.bonus)})` : `Wallet: ${formatMoney(nextBalance)}`,
      ].join('\n')
    );
  },
};
