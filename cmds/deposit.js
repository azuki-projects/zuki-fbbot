import { saveUser } from '../utils/db.js';
import { formatMoney, parseBetAmount } from '../utils/economy.js';

export default {
  meta: {
    name: 'deposit',
    aliases: ['dep'],
    usage: 'deposit <amount | all | half>',
    role: 0,
    category: 'Economy',
    cooldown: 3,
    description: 'Move coins from your wallet into your protected bank vault.',
  },
  async execute({ args, user, displayPrefix, reply }) {
    const wallet = Math.floor(user.balance || 0);
    if (!args[0]) {
      return reply(`Usage: ${displayPrefix}deposit <amount | all | half>\nWallet: ${formatMoney(wallet)}`);
    }

    const amount = parseBetAmount(args[0], wallet, Number.MAX_SAFE_INTEGER);
    if (!amount || amount > wallet) {
      return reply(`Invalid amount. You currently have ${formatMoney(wallet)} in your wallet.`);
    }

    const nextWallet = wallet - amount;
    const nextBank = Math.floor(user.bank || 0) + amount;
    await saveUser(user.uid, { balance: nextWallet, bank: nextBank });

    return reply(
      `Deposited ${formatMoney(amount)} to your bank.\nWallet: ${formatMoney(nextWallet)}\nBank: ${formatMoney(nextBank)}`
    );
  },
};
