import { getOrCreateUser, saveUser } from '../utils/db.js';
import { formatMoney, parseBetAmount } from '../utils/economy.js';
import { getStrictUserName, resolveTargetUid } from '../utils/users.js';
import { ECONOMY_DEFAULTS } from '../data/config.js';
import { ARROWS, buildCard, SYMBOLS, treeList } from '../utils/symbols.js';
import { toSansBold, toSmallCaps } from '../utils/fonts.js';

export default {
  meta: {
    name: 'pay',
    aliases: ['send', 'transfer', 'give'],
    usage: 'pay <@mention | uid> <amount> (or reply: pay <amount>)',
    role: 0,
    category: 'Economy',
    cooldown: 5,
    description: 'Transfer coins from your wallet to another Messenger user (2% transfer fee).',
  },
  async execute({ api, args, event, user, threadInfo, displayPrefix, reply }) {
    const resolved = resolveTargetUid({ event, args, user, allowSelf: false });
    const targetId = resolved.uid;

    if (!targetId) {
      return reply(`Usage: ${displayPrefix}pay <@mention | uid> <amount> (or reply to a user with ${displayPrefix}pay <amount>)`);
    }
    if (resolved.isSelf) {
      return reply(`${SYMBOLS.cross} You cannot transfer coins to yourself.`);
    }

    const amountArg = args[args.length - 1];
    const wallet = Math.floor(user.balance || 0);
    const amount = parseBetAmount(amountArg, wallet, Number.MAX_SAFE_INTEGER);
    if (!amount || amount < 10) {
      return reply(`${SYMBOLS.cross} Enter a valid amount of at least ${formatMoney(10)}.`);
    }
    if (amount > wallet) {
      return reply(`${SYMBOLS.cross} Insufficient balance. Wallet has ${formatMoney(wallet)}.`);
    }

    const recipient = await getOrCreateUser(targetId);
    const recipientName = await getStrictUserName(api, targetId, {
      threadInfo,
      mentionName: resolved.mentionName,
    });
    const fee = Math.floor(amount * ECONOMY_DEFAULTS.transferFeeRate);
    const netAmount = amount - fee;

    await saveUser(user.uid, { balance: wallet - amount });
    await saveUser(targetId, { balance: Math.floor(recipient.balance || 0) + netAmount });

    return reply(
      buildCard({
        title: `${SYMBOLS.check} ${toSansBold('TRANSFER RECEIPT')}`,
        body: treeList([
          `${toSmallCaps('to')}: ${recipientName} (${targetId})`,
          `${toSmallCaps('sent')}: ${formatMoney(amount)} ${ARROWS.rightThin} ${toSmallCaps('net')} ${toSansBold(formatMoney(netAmount))}`,
          `${toSmallCaps('fee')} (2%): ${formatMoney(fee)}`,
          `${toSmallCaps('wallet')}: ${formatMoney(wallet - amount)}`,
        ]),
      })
    );
  },
};
