import { saveUser } from '../utils/db.js';
import { addXp, formatMoney, parseBetAmount } from '../utils/economy.js';
import { RANKS, SUITS } from '../data/cards.js';
import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold, toSmallCaps } from '../utils/fonts.js';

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
  return hand.map((card, i) => (hideSecond && i === 1 ? '[??]' : `${card.rank}${card.suit}`)).join(' ');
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

  return reply(
    buildCard({
      title: `${SYMBOLS.cards} ${toSansBold('BLACKJACK')} ${SYMBOLS.smallDot} ${outcome}`,
      body: [
        `${toSmallCaps('dealer')} (${handValue(dealerHand)}): ${renderHand(dealerHand)}`,
        `${toSmallCaps('you')} (${handValue(playerHand)}): ${renderHand(playerHand)}`,
        `${toSmallCaps('bet')}: ${formatMoney(bet)} ${SYMBOLS.smallDot} ${toSmallCaps('net')}: ${delta >= 0 ? '+' : '-'}${formatMoney(Math.abs(delta))}`,
        `${toSmallCaps('wallet')}: ${formatMoney(nextBalance)}`,
      ],
    })
  );
}

export default {
  meta: {
    name: 'blackjack',
    aliases: ['bj', '21'],
    usage: 'blackjack <bet | all | half>',
    role: 0,
    category: 'Games',
    cooldown: 5,
    description: 'Play styled Blackjack against the dealer by replying hit, stand, or double.',
  },
  async execute({ args, user, displayPrefix, reply, registerReply }) {
    const wallet = Math.floor(user.balance || 0);
    if (!args[0]) {
      return reply(`Usage: ${displayPrefix}blackjack <bet | all | half>\nWallet: ${formatMoney(wallet)}`);
    }

    const bet = parseBetAmount(args[0], wallet, 250000);
    if (!bet || bet < 20) return reply(`${SYMBOLS.cross} Minimum bet is ${formatMoney(20)}.`);
    if (bet > wallet) return reply(`${SYMBOLS.cross} Insufficient balance. Wallet has ${formatMoney(wallet)}.`);

    const deck = buildDeck();
    const playerHand = [deck.pop(), deck.pop()];
    const dealerHand = [deck.pop(), deck.pop()];
    const pTotal = handValue(playerHand);

    if (pTotal === 21) {
      return settleGame({
        user,
        bet,
        outcome: `${SYMBOLS.crown} BLACKJACK 3:2!`,
        delta: Math.floor(bet * 1.5),
        playerHand,
        dealerHand,
        reply,
      });
    }

    const sent = await reply(
      buildCard({
        title: `${SYMBOLS.cards} ${toSansBold('BLACKJACK')}`,
        subtitle: `${toSmallCaps('bet')} ${formatMoney(bet)}`,
        body: [
          `${toSmallCaps('dealer')} (?): ${renderHand(dealerHand, true)}`,
          `${toSmallCaps('you')} (${pTotal}): ${renderHand(playerHand)}`,
        ],
        footer: `Reply: hit ${SYMBOLS.smallDot} stand ${SYMBOLS.smallDot} double`,
      })
    );

    if (sent?.messageID) {
      registerReply(sent.messageID, {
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
    if (String(user.uid) !== String(session.ownerUid)) return false;
    const action = body.trim().toLowerCase();
    if (!['hit', 'h', 'stand', 's', 'double', 'd'].includes(action)) return false;

    removeReply();
    const { deck, playerHand, dealerHand } = session;
    let bet = session.bet;

    if (action === 'double' || action === 'd') {
      if (Math.floor(user.balance || 0) < bet * 2) {
        await reply(`${SYMBOLS.cross} Not enough balance to double. Wallet has ${formatMoney(user.balance || 0)}.`);
        return true;
      }
      bet *= 2;
      playerHand.push(deck.pop());
    } else if (action === 'hit' || action === 'h') {
      playerHand.push(deck.pop());
      const pVal = handValue(playerHand);
      if (pVal < 21) {
        const sent = await reply(
          buildCard({
            title: `${SYMBOLS.cards} ${toSansBold('BLACKJACK')}`,
            subtitle: `${toSmallCaps('bet')} ${formatMoney(bet)}`,
            body: [
              `${toSmallCaps('dealer')} (?): ${renderHand(dealerHand, true)}`,
              `${toSmallCaps('you')} (${pVal}): ${renderHand(playerHand)}`,
            ],
            footer: `Reply: hit ${SYMBOLS.smallDot} stand`,
          })
        );
        if (sent?.messageID) {
          registerReply(sent.messageID, { ...session, bet });
        }
        return true;
      }
    }

    const pFinal = handValue(playerHand);
    if (pFinal > 21) {
      await settleGame({
        user,
        bet,
        outcome: `${SYMBOLS.cross} BUST`,
        delta: -bet,
        playerHand,
        dealerHand,
        reply,
      });
      return true;
    }

    while (handValue(dealerHand) < 17) {
      dealerHand.push(deck.pop());
    }
    const dFinal = handValue(dealerHand);

    let outcome = 'PUSH (TIE)';
    let delta = 0;
    if (dFinal > 21 || pFinal > dFinal) {
      outcome = dFinal > 21 ? `${SYMBOLS.check} DEALER BUST` : `${SYMBOLS.check} YOU WIN`;
      delta = bet;
    } else if (pFinal < dFinal) {
      outcome = `${SYMBOLS.cross} DEALER WINS`;
      delta = -bet;
    }

    await settleGame({ user, bet, outcome, delta, playerHand, dealerHand, reply });
    return true;
  },
};
