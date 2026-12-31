import { saveUser } from '../utils/db.js';
import { addXp, formatMoney, parseBetAmount } from '../utils/economy.js';
import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold, toSmallCaps } from '../utils/fonts.js';

async function runDice(user, betArg) {
  const wallet = Math.floor(user.balance || 0);
  const bet = parseBetAmount(betArg, wallet, 250000);
  if (!bet || bet < 10) return { error: `${SYMBOLS.cross} Minimum bet is ${formatMoney(10)}.` };
  if (bet > wallet) return { error: `${SYMBOLS.cross} Insufficient balance. Wallet has ${formatMoney(wallet)}.` };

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
    label = pTotal === 12 ? `${SYMBOLS.crown} Double Sixes! Won 2.5x!` : `${SYMBOLS.check} You won +${formatMoney(delta)}!`;
  } else if (pTotal < bTotal) {
    delta = -bet;
    label = `${SYMBOLS.cross} Bot won. Lost -${formatMoney(bet)}.`;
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

  const text = buildCard({
    title: `${SYMBOLS.dice} ${toSansBold('DICE DUEL')}`,
    body: [
      `${toSmallCaps('you')}: ${p1} + ${p2} = ${toSansBold(pTotal)}`,
      `${toSmallCaps('bot')}: ${b1} + ${b2} = ${toSansBold(bTotal)}`,
      label,
      `${toSmallCaps('wallet')}: ${formatMoney(nextBalance)}`,
    ],
    footer: `Reply: again ${SYMBOLS.smallDot} roll ${SYMBOLS.smallDot} double`,
  });

  return { text, bet };
}

export default {
  meta: {
    name: 'dice',
    aliases: ['roll', 'duel'],
    usage: 'dice <bet | all | half>',
    role: 0,
    category: 'Games',
    cooldown: 3,
    description: 'Roll two dice against the bot and reply to roll again or double.',
  },
  async execute({ args, user, displayPrefix, reply, registerReply }) {
    if (!args[0]) {
      return reply(`Usage: ${displayPrefix}dice <bet | all | half>\nWallet: ${formatMoney(user.balance || 0)}`);
    }
    const res = await runDice(user, args[0]);
    if (res.error) return reply(res.error);
    const sent = await reply(res.text);
    if (sent?.messageID) {
      registerReply(sent.messageID, { commandName: 'dice', ownerUid: user.uid, bet: res.bet });
    }
  },
  async onReply({ body, session, user, reply, registerReply }) {
    if (String(user.uid) !== String(session.ownerUid)) return false;
    const action = body.trim().toLowerCase();
    if (!['again', 'roll', 're', 'double', '2x'].includes(action)) return false;
    const nextBet = action === 'double' || action === '2x' ? session.bet * 2 : session.bet;
    const res = await runDice(user, String(nextBet));
    if (res.error) {
      await reply(res.error);
      return true;
    }
    const sent = await reply(res.text);
    if (sent?.messageID) {
      registerReply(sent.messageID, { commandName: 'dice', ownerUid: user.uid, bet: res.bet });
    }
    return true;
  },
};
