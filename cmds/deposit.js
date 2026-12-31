import { saveUser } from '../utils/db.js';
import { formatMoney, parseBetAmount } from '../utils/economy.js';
import { buildCard, SYMBOLS, treeList } from '../utils/symbols.js';
import { toSansBold, toSmallCaps } from '../utils/fonts.js';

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
      return reply(`${SYMBOLS.cross} Invalid amount. Wallet has ${formatMoney(wallet)}.`);
    }

    const nextWallet = wallet - amount;
    const nextBank = Math.floor(user.bank || 0) + amount;
    await saveUser(user.uid, { balance: nextWallet, bank: nextBank });

    return reply(
      buildCard({
        title: `${SYMBOLS.bank} ${toSansBold('DEPOSITED')} ${formatMoney(amount)}`,
        body: treeList([
          `${toSmallCaps('wallet')}: ${formatMoney(nextWallet)}`,
          `${toSmallCaps('bank')}: ${toSansBold(formatMoney(nextBank))}`,
        ]),
      })
    );
  },
};
