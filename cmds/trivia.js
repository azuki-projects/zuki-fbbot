import { saveUser } from '../utils/db.js';
import { addXp, formatMoney } from '../utils/economy.js';
import { TRIVIA_QUESTIONS } from '../data/trivia.js';

export default {
  meta: {
    name: 'trivia',
    aliases: ['quiz', 'q'],
    usage: 'trivia',
    role: 0,
    category: 'Games',
    cooldown: 10,
    description: 'Answer a randomized trivia question by replying A, B, C, or D to win coins and XP.',
  },
  async execute({ user, reply, registerReply }) {
    const item = TRIVIA_QUESTIONS[Math.floor(Math.random() * TRIVIA_QUESTIONS.length)];
    const sent = await reply(
      [
        `TRIVIA · REWARD ${formatMoney(item.reward)}`,
        `────────────────────`,
        item.q,
        ...item.options,
        `Reply to this message with A, B, C, or D.`,
      ].join('\n')
    );

    const msgId = sent?.messageID || sent?.body?.messageID;
    if (msgId) {
      registerReply(msgId, {
        commandName: 'trivia',
        ownerUid: user.uid,
        answer: item.answer,
        reward: item.reward,
      });
    }
  },
  async onReply({ body, session, user, reply, removeReply }) {
    const pick = body.trim().toLowerCase().charAt(0);
    if (!['a', 'b', 'c', 'd'].includes(pick)) {
      return reply('Please reply with A, B, C, or D.');
    }

    removeReply();
    if (pick === session.answer) {
      const xpUpdate = addXp(user, 50);
      const nextBalance = Math.floor(user.balance || 0) + session.reward + xpUpdate.bonus;
      await saveUser(user.uid, {
        balance: nextBalance,
        wins: (user.wins || 0) + 1,
        totalWon: (user.totalWon || 0) + session.reward,
        xp: xpUpdate.xp,
        level: xpUpdate.level,
      });
      return reply(
        `Correct, ${user.name}! You won ${formatMoney(session.reward)} and +50 XP.\nWallet: ${formatMoney(nextBalance)}`
      );
    }

    return reply(`Incorrect. The correct answer was ${session.answer.toUpperCase()}.`);
  },
};
