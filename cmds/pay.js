import { getOrCreateUser, saveUser } from '../utils/db.js';
import { formatMoney, parseBetAmount } from '../utils/economy.js';
import { ECONOMY_DEFAULTS } from '../data/config.js';

export default {
  meta: {
    name: 'pay',
    aliases: ['send', 'transfer', 'give'],
    usage: 'pay <@mention | uid> <amount>',
    role: 0,
    category: 'Economy',
    cooldown: 5,
    description: 'Transfer coins from your wallet to another Messenger user (2% transfer fee).',
  },
  async execute({ args, event, user, displayPrefix, reply }) {
    const mentionId = Object.keys(event.mentions || {})[0];
    const uidArg = args.find((a) => /^\d{5,25}$/.test(a));
    const targetId = mentionId || uidArg;

    if (!targetId) {
      return reply(`Usage: ${displayPrefix}pay <@mention | uid> <amount>`);
    }
    if (targetId === user.uid) {
      return reply('You cannot transfer coins to yourself.');
    }

    const amountArg = args[args.length - 1];
    const wallet = Math.floor(user.balance || 0);
    const amount = parseBetAmount(amountArg, wallet, Number.MAX_SAFE_INTEGER);
    if (!amount || amount < 10) {
      return reply(`Enter a valid amount of at least ${formatMoney(10)}.`);
    }
    if (amount > wallet) {
      return reply(`Insufficient balance. Your wallet has ${formatMoney(wallet)}.`);
    }

    const recipient = await getOrCreateUser(targetId);
    const fee = Math.floor(amount * ECONOMY_DEFAULTS.transferFeeRate);
    const netAmount = amount - fee;

    await saveUser(user.uid, { balance: wallet - amount });
    await saveUser(targetId, { balance: Math.floor(recipient.balance || 0) + netAmount });

    return reply(
      [
        `TRANSFER RECEIPT`,
        `────────────────────`,
        `To: ${recipient.name} (${targetId})`,
        `Sent: ${formatMoney(amount)}`,
        `Fee (2%): ${formatMoney(fee)}`,
        `Received: ${formatMoney(netAmount)}`,
        `Your Wallet: ${formatMoney(wallet - amount)}`,
      ].join('\n')
    );
  },
};
