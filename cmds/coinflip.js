import { saveUser } from '../utils/db.js';
import { addXp, formatMoney, parseBetAmount } from '../utils/economy.js';

export default {
  meta: {
    name: 'coinflip',
    aliases: ['cf', 'flip'],
    usage: 'coinflip <heads|tails> <bet | all | half>',
    role: 0,
    category: 'Games',
    cooldown: 3,
    description: 'Flip a coin for double your wager by guessing heads or tails.',
  },
  async execute({ args, user, displayPrefix, reply }) {
    const choiceRaw = (args[0] || '').toLowerCase();
    const choice = ['h', 'head', 'heads'].includes(choiceRaw)
      ? 'heads'
      : ['t', 'tail', 'tails'].includes(choiceRaw)
        ? 'tails'
        : null;

    if (!choice || !args[1]) {
      return reply(`Usage: ${displayPrefix}coinflip <heads|tails> <bet | all | half>`);
    }

    const wallet = Math.floor(user.balance || 0);
    const bet = parseBetAmount(args[1], wallet, 250000);
    if (!bet || bet < 10) return reply(`Minimum bet is ${formatMoney(10)}.`);
    if (bet > wallet) return reply(`Insufficient balance. Wallet has ${formatMoney(wallet)}.`);

    const result = Math.random() < 0.5 ? 'heads' : 'tails';
    const won = result === choice;
    const profit = won ? bet : -bet;
    const xpUpdate = addXp(user, won ? 20 : 8);
    const nextBalance = wallet + profit + xpUpdate.bonus;

    await saveUser(user.uid, {
      balance: nextBalance,
      wins: (user.wins || 0) + (won ? 1 : 0),
      losses: (user.losses || 0) + (won ? 0 : 1),
      totalWon: (user.totalWon || 0) + (won ? bet : 0),
      totalLost: (user.totalLost || 0) + (won ? 0 : bet),
      xp: xpUpdate.xp,
      level: xpUpdate.level,
    });

    return reply(
      [
        `COINFLIP · ${result.toUpperCase()}`,
        `Your pick: ${choice} · Result: ${result}`,
        won ? `You won +${formatMoney(bet)}!` : `You lost -${formatMoney(bet)}.`,
        `Wallet: ${formatMoney(nextBalance)}`,
      ].join('\n')
    );
  },
};
