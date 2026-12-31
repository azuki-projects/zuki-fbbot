import { saveUser } from '../utils/db.js';
import { addXp, formatMoney } from '../utils/economy.js';
import { TRIVIA_QUESTIONS } from '../data/trivia.js';
import { ARROWS, buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold, toSmallCaps } from '../utils/fonts.js';

export default {
  meta: {
    name: 'trivia',
    aliases: ['quiz', 'q'],
    usage: 'trivia',
    role: 0,
    category: 'Games',
    cooldown: 10,
    description: 'Answer a randomized styled trivia question by replying A, B, C, or D.',
  },
  async execute({ user, reply, registerReply }) {
    const item = TRIVIA_QUESTIONS[Math.floor(Math.random() * TRIVIA_QUESTIONS.length)];
    const sent = await reply(
      buildCard({
        title: `${SYMBOLS.spark} ${toSansBold('TRIVIA')}`,
        subtitle: `${toSmallCaps('reward')} ${formatMoney(item.reward)} ${SYMBOLS.smallDot} +50 XP`,
        body: [item.q, '', ...item.options.map((opt) => `${ARROWS.rightThin} ${opt}`)],
        footer: `Reply: A ${SYMBOLS.smallDot} B ${SYMBOLS.smallDot} C ${SYMBOLS.smallDot} D`,
      })
    );

    if (sent?.messageID) {
      registerReply(sent.messageID, {
        commandName: 'trivia',
        ownerUid: user.uid,
        answer: item.answer,
        reward: item.reward,
      });
    }
  },
  async onReply({ body, session, user, reply, removeReply }) {
    const pick = body.trim().toLowerCase();
    if (!['a', 'b', 'c', 'd'].includes(pick)) return false;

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
      await reply(
        buildCard({
          title: `${SYMBOLS.check} ${toSansBold('CORRECT!')}`,
          body: [
            `${user.name} won ${toSansBold('+' + formatMoney(session.reward))} and +50 XP.`,
            `${toSmallCaps('wallet')}: ${formatMoney(nextBalance)}`,
          ],
        })
      );
      return true;
    }

    await reply(`${SYMBOLS.cross} Incorrect. The correct answer was ${toSansBold(session.answer.toUpperCase())}.`);
    return true;
  },
};
