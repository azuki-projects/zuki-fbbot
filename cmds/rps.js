import { saveUser } from '../utils/db.js';
import { addXp, formatMoney, parseBetAmount } from '../utils/economy.js';
import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold, toSmallCaps } from '../utils/fonts.js';

const CHOICES = ['rock', 'paper', 'scissors'];
const EMOJI = { rock: '🪨', paper: '📄', scissors: '✂️' };
const BEATS = { rock: 'scissors', paper: 'rock', scissors: 'paper' };

function normalizeChoice(raw) {
  const val = String(raw || '').trim().toLowerCase();
  if (val === 'r' || val === 'rock') return 'rock';
  if (val === 'p' || val === 'paper') return 'paper';
  if (val === 's' || val === 'scissor' || val === 'scissors') return 'scissors';
  return null;
}

async function runRps(user, choice, betArg) {
  const wallet = Math.floor(user.balance || 0);
  const bet = parseBetAmount(betArg, wallet, 250000);
  if (!bet || bet < 10) return { error: `${SYMBOLS.cross} Minimum bet is ${formatMoney(10)}.` };
  if (bet > wallet) return { error: `${SYMBOLS.cross} Insufficient balance. Wallet has ${formatMoney(wallet)}.` };

  const botChoice = CHOICES[Math.floor(Math.random() * CHOICES.length)];
  const outcome = choice === botChoice ? 'draw' : BEATS[choice] === botChoice ? 'win' : 'lose';
  const profit = outcome === 'win' ? bet : outcome === 'lose' ? -bet : 0;
  const xpUpdate = addXp(user, outcome === 'win' ? 22 : outcome === 'draw' ? 10 : 8);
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
      ? `${SYMBOLS.check} You won +${formatMoney(bet)}!`
      : outcome === 'lose'
        ? `${SYMBOLS.cross} You lost -${formatMoney(bet)}.`
        : `${SYMBOLS.info} It's a draw! Bet refunded.`;

  const text = buildCard({
    title: `${EMOJI.rock} ${toSansBold('ROCK PAPER SCISSORS')}`,
    body: [
      `${toSmallCaps('you')}: ${EMOJI[choice]} ${choice} ${SYMBOLS.smallDot} ${toSmallCaps('bot')}: ${EMOJI[botChoice]} ${botChoice}`,
      statusLine,
      `${toSmallCaps('wallet')}: ${formatMoney(nextBalance)}`,
    ],
    footer: `Reply: rock ${SYMBOLS.smallDot} paper ${SYMBOLS.smallDot} scissors ${SYMBOLS.smallDot} again`,
  });

  return { text, bet, choice };
}

export default {
  meta: {
    name: 'rps',
    aliases: ['rockpaperscissors', 'bato'],
    usage: 'rps <rock|paper|scissors> <bet | all | half>',
    role: 0,
    category: 'Games',
    cooldown: 3,
    description: 'Play Rock Paper Scissors against the bot for coins with quick reply rematches.',
  },
  async execute({ args, user, displayPrefix, reply, registerReply }) {
    const choice = normalizeChoice(args[0]);
    if (!choice || !args[1]) {
      return reply(`Usage: ${displayPrefix}rps <rock|paper|scissors> <bet | all | half>`);
    }

    const res = await runRps(user, choice, args[1]);
    if (res.error) return reply(res.error);
    const sent = await reply(res.text);
    if (sent?.messageID) {
      registerReply(sent.messageID, { commandName: 'rps', ownerUid: user.uid, bet: res.bet, choice: res.choice });
    }
  },
  async onReply({ body, session, user, reply, registerReply }) {
    if (String(user.uid) !== String(session.ownerUid)) return false;
    const action = body.trim().toLowerCase();
    const picked = normalizeChoice(action);
    const choice = picked || (action === 'again' || action === 're' ? session.choice : null);
    if (!choice) return false;

    const res = await runRps(user, choice, String(session.bet));
    if (res.error) {
      await reply(res.error);
      return true;
    }
    const sent = await reply(res.text);
    if (sent?.messageID) {
      registerReply(sent.messageID, { commandName: 'rps', ownerUid: user.uid, bet: res.bet, choice: res.choice });
    }
    return true;
  },
};
