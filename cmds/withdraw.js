import { saveUser } from '../utils/db.js';
import { formatMoney, parseBetAmount } from '../utils/economy.js';
import { buildCard, SYMBOLS, treeList } from '../utils/symbols.js';
import { toSansBold, toSmallCaps } from '../utils/fonts.js';

export default {
  meta: {
    name: 'withdraw',
    aliases: ['with', 'wd'],
    usage: 'withdraw <amount | all | half>',
    role: 0,
    category: 'Economy',
    cooldown: 3,
    description: 'Withdraw coins from your bank vault back into your spending wallet.',
  },
  async execute({ args, user, displayPrefix, reply }) {
    const bank = Math.floor(user.bank || 0);
    if (!args[0]) {
      return reply(`Usage: ${displayPrefix}withdraw <amount | all | half>\nBank: ${formatMoney(bank)}`);
    }

    const amount = parseBetAmount(args[0], bank, Number.MAX_SAFE_INTEGER);
    if (!amount || amount > bank) {
      return reply(`${SYMBOLS.cross} Invalid amount. Bank has ${formatMoney(bank)}.`);
    }

    const nextBank = bank - amount;
    const nextWallet = Math.floor(user.balance || 0) + amount;
    await saveUser(user.uid, { balance: nextWallet, bank: nextBank });

    return reply(
      buildCard({
        title: `${SYMBOLS.money} ${toSansBold('WITHDREW')} ${formatMoney(amount)}`,
        body: treeList([
          `${toSmallCaps('wallet')}: ${toSansBold(formatMoney(nextWallet))}`,
          `${toSmallCaps('bank')}: ${formatMoney(nextBank)}`,
        ]),
      })
    );
  },
};
