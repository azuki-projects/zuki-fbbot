import { saveUser } from '../utils/db.js';
import { addXp, formatMoney, parseBetAmount } from '../utils/economy.js';
import { RANKS, SUITS } from '../data/cards.js';

function buildDeck() {
  const deck = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) deck.push({ rank, suit });
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function handValue(hand) {
  let total = 0;
  let aces = 0;
  for (const card of hand) {
    if (card.rank === 'A') {
      total += 11;
      aces += 1;
    } else if (['J', 'Q', 'K'].includes(card.rank)) {
      total += 10;
    } else {
      total += Number(card.rank);
    }
  }
  while (total > 21 && aces > 0) {
    total -= 10;
    aces -= 1;
  }
  return total;
}

function renderHand(hand, hideSecond = false) {
  return hand
    .map((card, i) => (hideSecond && i === 1 ? '[??]' : `${card.rank}${card.suit}`))
    .join(' ');
}

async function settleGame({ user, bet, outcome, delta, playerHand, dealerHand, reply }) {
  const xpUpdate = addXp(user, delta > 0 ? 40 : 12);
  const nextBalance = Math.max(0, Math.floor((user.balance || 0) + delta + xpUpdate.bonus));

  await saveUser(user.uid, {
    balance: nextBalance,
    wins: (user.wins || 0) + (delta > 0 ? 1 : 0),
    losses: (user.losses || 0) + (delta < 0 ? 1 : 0),
    totalWon: (user.totalWon || 0) + (delta > 0 ? delta : 0),
    totalLost: (user.totalLost || 0) + (delta < 0 ? Math.abs(delta) : 0),
    xp: xpUpdate.xp,
    level: xpUpdate.level,
  });

  const lines = [
    `BLACKJACK · ${outcome}`,
    `────────────────────`,
    `Dealer (${handValue(dealerHand)}): ${renderHand(dealerHand)}`,
    `You (${handValue(playerHand)}): ${renderHand(playerHand)}`,
    `Bet: ${formatMoney(bet)} · Net: ${delta >= 0 ? '+' : '-'}${formatMoney(Math.abs(delta))}`,
    `Wallet: ${formatMoney(nextBalance)}`,
  ];
  return reply(lines.join('\n'));
}

export default {
  meta: {
    name: 'blackjack',
    aliases: ['bj', '21'],
    usage: 'blackjack <bet | all | half>',
    role: 0,
    category: 'Games',
    cooldown: 5,
    description: 'Play full Blackjack against the dealer by replying hit, stand, or double.',
  },
  async execute({ args, user, displayPrefix, reply, registerReply }) {
    const wallet = Math.floor(user.balance || 0);
    if (!args[0]) {
      return reply(`Usage: ${displayPrefix}blackjack <bet | all | half>\nWallet: ${formatMoney(wallet)}`);
    }

    const bet = parseBetAmount(args[0], wallet, 250000);
    if (!bet || bet < 20) return reply(`Minimum bet is ${formatMoney(20)}.`);
    if (bet > wallet) return reply(`Insufficient balance. Wallet has ${formatMoney(wallet)}.`);

    const deck = buildDeck();
    const playerHand = [deck.pop(), deck.pop()];
    const dealerHand = [deck.pop(), deck.pop()];
    const pTotal = handValue(playerHand);

    if (pTotal === 21) {
      const bonus = Math.floor(bet * 1.5);
      return settleGame({
        user,
        bet,
        outcome: 'BLACKJACK (3:2)!',
        delta: bonus,
        playerHand,
        dealerHand,
        reply,
      });
    }

    const sent = await reply(
      [
        `BLACKJACK · BET ${formatMoney(bet)}`,
        `────────────────────`,
        `Dealer (?): ${renderHand(dealerHand, true)}`,
        `You (${pTotal}): ${renderHand(playerHand)}`,
        `Reply to this message with: hit · stand · double`,
      ].join('\n')
    );

    const msgId = sent?.messageID || sent?.body?.messageID;
    if (msgId) {
      registerReply(msgId, {
        commandName: 'blackjack',
        ownerUid: user.uid,
        deck,
        playerHand,
        dealerHand,
        bet,
      });
    }
  },
  async onReply({ body, session, user, reply, registerReply, removeReply }) {
    if (String(user.uid) !== String(session.ownerUid)) return;
    const action = body.trim().toLowerCase();
    if (!['hit', 'h', 'stand', 's', 'double', 'd'].includes(action)) {
      return reply('Reply with: hit, stand, or double.');
    }

    removeReply();
    const { deck, playerHand, dealerHand } = session;
    let bet = session.bet;

    if (action === 'double' || action === 'd') {
      if (Math.floor(user.balance || 0) < bet * 2) {
        return reply(`Not enough balance to double. Wallet has ${formatMoney(user.balance || 0)}.`);
      }
      bet *= 2;
      playerHand.push(deck.pop());
    } else if (action === 'hit' || action === 'h') {
      playerHand.push(deck.pop());
      const pVal = handValue(playerHand);
      if (pVal < 21) {
        const sent = await reply(
          [
            `BLACKJACK · BET ${formatMoney(bet)}`,
            `Dealer (?): ${renderHand(dealerHand, true)}`,
            `You (${pVal}): ${renderHand(playerHand)}`,
            `Reply: hit · stand`,
          ].join('\n')
        );
        const msgId = sent?.messageID || sent?.body?.messageID;
        if (msgId) {
          registerReply(msgId, {
            ...session,
            bet,
          });
        }
        return;
      }
    }

    const pFinal = handValue(playerHand);
    if (pFinal > 21) {
      return settleGame({
        user,
        bet,
        outcome: 'BUST — YOU LOSE',
        delta: -bet,
        playerHand,
        dealerHand,
        reply,
      });
    }

    while (handValue(dealerHand) < 17) {
      dealerHand.push(deck.pop());
    }
    const dFinal = handValue(dealerHand);

    let outcome = 'PUSH (TIE)';
    let delta = 0;
    if (dFinal > 21 || pFinal > dFinal) {
      outcome = dFinal > 21 ? 'DEALER BUST — YOU WIN' : 'YOU WIN';
      delta = bet;
    } else if (pFinal < dFinal) {
      outcome = 'DEALER WINS';
      delta = -bet;
    }

    return settleGame({ user, bet, outcome, delta, playerHand, dealerHand, reply });
  },
};
