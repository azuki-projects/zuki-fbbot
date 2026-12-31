import { saveUser } from '../utils/db.js';
import { addXp, formatMoney, parseBetAmount } from '../utils/economy.js';
import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold, toSmallCaps } from '../utils/fonts.js';

async function runFlip(user, choice, betArg) {
  const wallet = Math.floor(user.balance || 0);
  const bet = parseBetAmount(betArg, wallet, 250000);
  if (!bet || bet < 10) return { error: `${SYMBOLS.cross} Minimum bet is ${formatMoney(10)}.` };
  if (bet > wallet) return { error: `${SYMBOLS.cross} Insufficient balance. Wallet has ${formatMoney(wallet)}.` };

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

  const text = buildCard({
    title: `${SYMBOLS.coin} ${toSansBold('COINFLIP')} ${SYMBOLS.smallDot} ${result.toUpperCase()}`,
    body: [
      `${toSmallCaps('pick')}: ${choice} ${SYMBOLS.smallDot} ${toSmallCaps('result')}: ${result}`,
      won ? `${SYMBOLS.check} You won +${formatMoney(bet)}!` : `${SYMBOLS.cross} You lost -${formatMoney(bet)}.`,
      `${toSmallCaps('wallet')}: ${formatMoney(nextBalance)}`,
    ],
    footer: `Reply: heads ${SYMBOLS.smallDot} tails ${SYMBOLS.smallDot} again ${SYMBOLS.smallDot} double`,
  });

  return { text, bet, choice };
}

export default {
  meta: {
    name: 'coinflip',
    aliases: ['cf', 'flip'],
    usage: 'coinflip <heads|tails> <bet | all | half>',
    role: 0,
    category: 'Games',
    cooldown: 3,
    description: 'Flip a coin for double your wager and reply to switch side or replay.',
  },
  async execute({ args, user, displayPrefix, reply, registerReply }) {
    const choiceRaw = (args[0] || '').toLowerCase();
    const choice = ['h', 'head', 'heads'].includes(choiceRaw)
      ? 'heads'
      : ['t', 'tail', 'tails'].includes(choiceRaw)
        ? 'tails'
        : null;

    if (!choice || !args[1]) {
      return reply(`Usage: ${displayPrefix}coinflip <heads|tails> <bet | all | half>`);
    }

    const res = await runFlip(user, choice, args[1]);
    if (res.error) return reply(res.error);
    const sent = await reply(res.text);
    if (sent?.messageID) {
      registerReply(sent.messageID, { commandName: 'coinflip', ownerUid: user.uid, bet: res.bet, choice: res.choice });
    }
  },
  async onReply({ body, session, user, reply, registerReply }) {
    if (String(user.uid) !== String(session.ownerUid)) return false;
    const action = body.trim().toLowerCase();
    let choice = session.choice;
    let bet = session.bet;

    if (['heads', 'head', 'h'].includes(action)) choice = 'heads';
    else if (['tails', 'tail', 't'].includes(action)) choice = 'tails';
    else if (['double', '2x'].includes(action)) bet = session.bet * 2;
    else if (!['again', 'flip', 're'].includes(action)) return false;

    const res = await runFlip(user, choice, String(bet));
    if (res.error) {
      await reply(res.error);
      return true;
    }
    const sent = await reply(res.text);
    if (sent?.messageID) {
      registerReply(sent.messageID, { commandName: 'coinflip', ownerUid: user.uid, bet: res.bet, choice: res.choice });
    }
    return true;
  },
};
