import { saveUser } from '../utils/db.js';
import { addXp, formatMoney, parseBetAmount } from '../utils/economy.js';

export default {
  meta: {
    name: 'dice',
    aliases: ['roll', 'duel'],
    usage: 'dice <bet | all | half>',
    role: 0,
    category: 'Games',
    cooldown: 3,
    description: 'Roll two dice against the bot. Higher total wins double; exact double-6 pays 2.5x.',
  },
  async execute({ args, user, displayPrefix, reply }) {
    const wallet = Math.floor(user.balance || 0);
    if (!args[0]) {
      return reply(`Usage: ${displayPrefix}dice <bet | all | half>\nWallet: ${formatMoney(wallet)}`);
    }

    const bet = parseBetAmount(args[0], wallet, 250000);
    if (!bet || bet < 10) return reply(`Minimum bet is ${formatMoney(10)}.`);
    if (bet > wallet) return reply(`Insufficient balance. Wallet has ${formatMoney(wallet)}.`);

    const roll = () => Math.floor(Math.random() * 6) + 1;
    const p1 = roll();
    const p2 = roll();
    const b1 = roll();
    const b2 = roll();
    const pTotal = p1 + p2;
    const bTotal = b1 + b2;

    let delta = 0;
    let label = 'Tie — bet returned.';
    if (pTotal > bTotal) {
      delta = pTotal === 12 ? Math.floor(bet * 1.5) : bet;
      label = pTotal === 12 ? 'Double Sixes! You won 2.5x!' : `You won +${formatMoney(delta)}!`;
    } else if (pTotal < bTotal) {
      delta = -bet;
      label = `Bot won. You lost -${formatMoney(bet)}.`;
    }

    const xpUpdate = addXp(user, delta > 0 ? 22 : 10);
    const nextBalance = Math.max(0, wallet + delta + xpUpdate.bonus);

    await saveUser(user.uid, {
      balance: nextBalance,
      wins: (user.wins || 0) + (delta > 0 ? 1 : 0),
      losses: (user.losses || 0) + (delta < 0 ? 1 : 0),
      totalWon: (user.totalWon || 0) + (delta > 0 ? delta : 0),
      totalLost: (user.totalLost || 0) + (delta < 0 ? bet : 0),
      xp: xpUpdate.xp,
      level: xpUpdate.level,
    });

    return reply(
      [
        `DICE DUEL`,
        `You rolled: ${p1} + ${p2} = ${pTotal}`,
        `Bot rolled: ${b1} + ${b2} = ${bTotal}`,
        label,
        `Wallet: ${formatMoney(nextBalance)}`,
      ].join('\n')
    );
  },
};
