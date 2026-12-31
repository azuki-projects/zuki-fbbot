import { saveUser } from '../utils/db.js';
import { addXp, formatMoney, parseBetAmount } from '../utils/economy.js';
import { SLOT_PAIR_MULTIPLIER, SLOT_REELS } from '../data/slots.js';
import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold, toSmallCaps } from '../utils/fonts.js';

function spinReel() {
  const totalWeight = SLOT_REELS.reduce((sum, r) => sum + r.weight, 0);
  let pick = Math.random() * totalWeight;
  for (const reel of SLOT_REELS) {
    pick -= reel.weight;
    if (pick <= 0) return reel;
  }
  return SLOT_REELS[0];
}

async function runSpin(user, betArg) {
  const wallet = Math.floor(user.balance || 0);
  const bet = parseBetAmount(betArg, wallet, 250000);
  if (!bet || bet < 10) return { error: `${SYMBOLS.cross} Minimum bet is ${formatMoney(10)}.` };
  if (bet > wallet) return { error: `${SYMBOLS.cross} Insufficient balance. Wallet has ${formatMoney(wallet)}.` };

  const r1 = spinReel();
  const r2 = spinReel();
  const r3 = spinReel();

  let profit = -bet;
  let outcome = 'No match. Better luck next spin!';

  if (r1.symbol === r2.symbol && r2.symbol === r3.symbol) {
    const payout = Math.floor(bet * r1.mult);
    profit = payout - bet;
    outcome =
      r1.symbol === '7️⃣'
        ? `${SYMBOLS.crown} JACKPOT! 20x (${formatMoney(payout)})`
        : `${SYMBOLS.spark} Triple match! ${r1.mult}x (${formatMoney(payout)})`;
  } else if (r1.symbol === r2.symbol || r2.symbol === r3.symbol || r1.symbol === r3.symbol) {
    const payout = Math.floor(bet * SLOT_PAIR_MULTIPLIER);
    profit = payout - bet;
    outcome = `${SYMBOLS.star} Pair match! ${SLOT_PAIR_MULTIPLIER}x (${formatMoney(payout)})`;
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

  const text = buildCard({
    title: `${SYMBOLS.slot} ${toSansBold('SLOTS')} ${SYMBOLS.smallDot} [ ${r1.symbol} | ${r2.symbol} | ${r3.symbol} ]`,
    body: [
      outcome,
      `${toSmallCaps('bet')}: ${formatMoney(bet)} ${SYMBOLS.smallDot} ${toSmallCaps('net')}: ${profit >= 0 ? '+' : '-'}${formatMoney(Math.abs(profit))}`,
      xpUpdate.leveledUp
        ? `${SYMBOLS.fire} Level Up! Lv.${xpUpdate.level} (+${formatMoney(xpUpdate.bonus)})`
        : `${toSmallCaps('wallet')}: ${formatMoney(nextBalance)}`,
    ],
    footer: `Reply: again ${SYMBOLS.smallDot} spin ${SYMBOLS.smallDot} double`,
  });

  return { text, bet };
}

export default {
  meta: {
    name: 'slots',
    aliases: ['slot', 'spin'],
    usage: 'slots <bet | all | half>',
    role: 0,
    category: 'Games',
    cooldown: 4,
    description: 'Spin the 3-reel slot machine and reply to spin again or double.',
  },
  async execute({ args, user, displayPrefix, reply, registerReply }) {
    if (!args[0]) {
      return reply(`Usage: ${displayPrefix}slots <bet | all | half>\nWallet: ${formatMoney(user.balance || 0)}`);
    }
    const res = await runSpin(user, args[0]);
    if (res.error) return reply(res.error);
    const sent = await reply(res.text);
    if (sent?.messageID) {
      registerReply(sent.messageID, { commandName: 'slots', ownerUid: user.uid, bet: res.bet });
    }
  },
  async onReply({ body, session, user, reply, registerReply }) {
    if (String(user.uid) !== String(session.ownerUid)) return false;
    const action = body.trim().toLowerCase();
    if (!['again', 'spin', 're', 'double', '2x'].includes(action)) return false;
    const nextBet = action === 'double' || action === '2x' ? session.bet * 2 : session.bet;
    const res = await runSpin(user, String(nextBet));
    if (res.error) {
      await reply(res.error);
      return true;
    }
    const sent = await reply(res.text);
    if (sent?.messageID) {
      registerReply(sent.messageID, { commandName: 'slots', ownerUid: user.uid, bet: res.bet });
    }
    return true;
  },
};
