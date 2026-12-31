import { saveUser } from '../utils/db.js';
import { addXp, formatMoney, parseBetAmount } from '../utils/economy.js';
import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold, toSmallCaps } from '../utils/fonts.js';

function normalizeGuess(raw) {
  const val = String(raw || '').trim().toLowerCase();
  if (['h', 'hi', 'high', 'higher', 'up'].includes(val)) return 'high';
  if (['l', 'lo', 'low', 'lower', 'down'].includes(val)) return 'low';
  return null;
}

async function runHighLow(user, guess, betArg) {
  const wallet = Math.floor(user.balance || 0);
  const bet = parseBetAmount(betArg, wallet, 250000);
  if (!bet || bet < 10) return { error: `${SYMBOLS.cross} Minimum bet is ${formatMoney(10)}.` };
  if (bet > wallet) return { error: `${SYMBOLS.cross} Insufficient balance. Wallet has ${formatMoney(wallet)}.` };

  const base = Math.floor(Math.random() * 100) + 1;
  const rolled = Math.floor(Math.random() * 100) + 1;
  let outcome = 'draw';
  if (rolled > base) outcome = guess === 'high' ? 'win' : 'lose';
  else if (rolled < base) outcome = guess === 'low' ? 'win' : 'lose';

  const profit = outcome === 'win' ? bet : outcome === 'lose' ? -bet : 0;
  const xpUpdate = addXp(user, outcome === 'win' ? 20 : 8);
  const nextBalance = wallet + profit + xpUpdate.bonus;

  await saveUser(user.uid, {
    balance: nextBalance,
    wins: (user.wins || 0) + (outcome === 'win' ? 1 : 0),
    losses: (user.losses || 0) + (outcome === 'lose' ? 1 : 0),
    totalWon: (user.totalWon || 0) + (outcome === 'win' ? bet : 0),
    totalLost: (user.totalLost || 0) + (outcome === 'lose' ? bet : 0),
    xp: xpUpdate.xp,
    level: xpUpdate.level,
  });

  const statusLine =
    outcome === 'win'
      ? `${SYMBOLS.check} Correct! You won +${formatMoney(bet)}!`
      : outcome === 'lose'
        ? `${SYMBOLS.cross} Wrong call! You lost -${formatMoney(bet)}.`
        : `${SYMBOLS.info} Exact tie! Bet refunded.`;

  const text = buildCard({
    title: `${SYMBOLS.dice} ${toSansBold('HIGH OR LOW')}`,
    body: [
      `${toSmallCaps('start')}: ${toSansBold(String(base))} ${SYMBOLS.smallDot} ${toSmallCaps('next')}: ${toSansBold(String(rolled))}`,
      `${toSmallCaps('guess')}: ${guess.toUpperCase()}`,
      statusLine,
      `${toSmallCaps('wallet')}: ${formatMoney(nextBalance)}`,
    ],
    footer: `Reply: high ${SYMBOLS.smallDot} low ${SYMBOLS.smallDot} again`,
  });

  return { text, bet, guess };
}

export default {
  meta: {
    name: 'highlow',
    aliases: ['hl', 'hilow'],
    usage: 'highlow <high|low> <bet | all | half>',
    role: 0,
    category: 'Games',
    cooldown: 3,
    description: 'Guess whether the next number (1-100) rolls higher or lower to double your bet.',
  },
  async execute({ args, user, displayPrefix, reply, registerReply }) {
    const guess = normalizeGuess(args[0]);
    if (!guess || !args[1]) {
      return reply(`Usage: ${displayPrefix}highlow <high|low> <bet | all | half>`);
    }

    const res = await runHighLow(user, guess, args[1]);
    if (res.error) return reply(res.error);
    const sent = await reply(res.text);
    if (sent?.messageID) {
      registerReply(sent.messageID, { commandName: 'highlow', ownerUid: user.uid, bet: res.bet, guess: res.guess });
    }
  },
  async onReply({ body, session, user, reply, registerReply }) {
    if (String(user.uid) !== String(session.ownerUid)) return false;
    const action = body.trim().toLowerCase();
    const picked = normalizeGuess(action);
    const guess = picked || (action === 'again' || action === 're' ? session.guess : null);
    if (!guess) return false;

    const res = await runHighLow(user, guess, String(session.bet));
    if (res.error) {
      await reply(res.error);
      return true;
    }
    const sent = await reply(res.text);
    if (sent?.messageID) {
      registerReply(sent.messageID, { commandName: 'highlow', ownerUid: user.uid, bet: res.bet, guess: res.guess });
    }
    return true;
  },
};
