import { getOrCreateUser, pickRandomQuiz, saveUser } from '../utils/db.js';
import { addXp, formatMoney } from '../utils/economy.js';
import { QUIZ_DIFFICULTIES } from '../data/quizzes.js';
import { ARROWS, buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold, toSmallCaps } from '../utils/fonts.js';

const LETTERS = ['A', 'B', 'C', 'D'];
const STRICT_CHOICE_REGEX = /^[abcd]$/i;

function parseStrictChoice(input) {
  const clean = String(input || '').trim();
  if (!STRICT_CHOICE_REGEX.test(clean)) return -1;
  return LETTERS.indexOf(clean.toUpperCase());
}

function buildQuizCard(quiz, wallet) {
  const previewBonus = wallet > 0 ? Math.floor(wallet * 0.95) : 100;
  const choiceLines = quiz.choices
    .slice(0, 4)
    .map((choice, idx) => `${toSansBold(LETTERS[idx])}) ${choice}`);

  return buildCard({
    title: `${SYMBOLS.spark} ${toSansBold('QUIZ')} ${SYMBOLS.smallDot} ${(quiz.difficulty || 'easy').toUpperCase()}`,
    subtitle: `${quiz.category || 'General'} ${SYMBOLS.smallDot} Reward: +95% wallet (${formatMoney(previewBonus)}) ${SYMBOLS.smallDot} No lose`,
    body: [quiz.question, '', ...choiceLines],
    footer: 'Reply to this message with A, B, C, or D',
  });
}

export default {
  meta: {
    name: 'quiz',
    aliases: ['qz', 'q'],
    usage: 'quiz [easy|medium|hard|extreme|any]',
    role: 0,
    category: 'Games',
    cooldown: 3,
    description: 'Answer a multiple-choice (A/B/C/D) quiz from the database. Correct answers add 95% of your current wallet with no loss.',
  },
  async execute({ args, user, displayPrefix, reply, registerReply }) {
    if (args.length > 1) {
      return reply(`${SYMBOLS.warn} Usage: ${displayPrefix}quiz [easy|medium|hard|extreme|any]`);
    }

    let difficulty = '';
    if (args.length === 1) {
      const token = String(args[0]).trim().toLowerCase();
      if (QUIZ_DIFFICULTIES.includes(token)) {
        difficulty = token;
      } else if (token === 'any' || token === 'all') {
        difficulty = '';
      } else {
        return reply(`${SYMBOLS.warn} Invalid difficulty. Usage: ${displayPrefix}quiz [easy|medium|hard|extreme|any]`);
      }
    }

    const quiz = await pickRandomQuiz({ difficulty });
    if (!quiz) {
      return reply(
        difficulty
          ? `${SYMBOLS.warn} No "${difficulty}" quizzes saved yet. Add some in the web dashboard Quizzes tab.`
          : `${SYMBOLS.warn} No quizzes saved yet. Add some in the web dashboard Quizzes tab.`
      );
    }

    const wallet = Math.floor(user.balance || 0);
    const sent = await reply(buildQuizCard(quiz, wallet));
    if (sent?.messageID) {
      registerReply(sent.messageID, {
        commandName: 'quiz',
        ownerUid: user.uid,
        phase: 'answer',
        quiz,
        difficulty,
        askedIds: [String(quiz._id)],
      });
    }
  },
  async onReply({ body, session, user, reply, registerReply, removeReply }) {
    if (String(user.uid) !== String(session.ownerUid)) return false;

    const clean = body.trim().toLowerCase();

    // After finishing a quiz, allow replying "next" for another question
    if (session.phase === 'done') {
      if (!['next', 'again'].includes(clean)) return false;
      const nextQuiz = await pickRandomQuiz({
        difficulty: session.difficulty,
        excludeIds: session.askedIds || [],
      });
      if (!nextQuiz) {
        await reply(`${SYMBOLS.warn} No quizzes available right now.`);
        return true;
      }
      removeReply?.();
      const freshUser = await getOrCreateUser(user.uid);
      const wallet = Math.floor(freshUser.balance || 0);
      const sent = await reply(buildQuizCard(nextQuiz, wallet));
      if (sent?.messageID) {
        registerReply(sent.messageID, {
          commandName: 'quiz',
          ownerUid: user.uid,
          phase: 'answer',
          quiz: nextQuiz,
          difficulty: session.difficulty,
          askedIds: [...(session.askedIds || []).slice(-20), String(nextQuiz._id)],
        });
      }
      return true;
    }

    const quiz = session.quiz;
    if (!quiz || !Array.isArray(quiz.choices) || quiz.choices.length !== 4) return false;

    // Strictly accept ONLY single-letter A, B, C, or D; otherwise keep the quiz ongoing!
    const chosenIndex = parseStrictChoice(clean);
    if (chosenIndex < 0) {
      return false;
    }

    removeReply?.();

    const freshUser = await getOrCreateUser(user.uid);
    const wallet = Math.floor(freshUser.balance || 0);
    const correctIndex = Number(quiz.answerIndex);
    const correctLetter = LETTERS[correctIndex];
    const correctText = quiz.choices[correctIndex];
    const isCorrect = chosenIndex === correctIndex;

    let lines = [];

    if (isCorrect) {
      const bonus = wallet > 0 ? Math.floor(wallet * 0.95) : 100;
      const xpUpdate = addXp(freshUser, 35);
      const nextWallet = wallet + bonus + xpUpdate.bonus;

      await saveUser(user.uid, {
        balance: nextWallet,
        wins: (freshUser.wins || 0) + 1,
        totalWon: (freshUser.totalWon || 0) + bonus,
        xp: xpUpdate.xp,
        level: xpUpdate.level,
      });

      lines = [
        `${SYMBOLS.check} ${toSansBold('CORRECT!')} (${correctLetter}: ${correctText})`,
        `${toSmallCaps('reward')} ${ARROWS.rightThin} +${toSansBold(formatMoney(bonus))} (95% of wallet)`,
        `${toSmallCaps('wallet')} ${ARROWS.rightThin} ${formatMoney(nextWallet)}`,
      ];
      if (xpUpdate.leveledUp) {
        lines.push(`${SYMBOLS.trophy} Level up! Now Lv.${xpUpdate.level} (+${formatMoney(xpUpdate.bonus)})`);
      }
    } else {
      lines = [
        `${SYMBOLS.cross} ${toSansBold('WRONG')} — No coins lost!`,
        `${toSmallCaps('answer')} ${ARROWS.rightThin} ${correctLetter}: ${correctText}`,
        `${toSmallCaps('wallet')} ${ARROWS.rightThin} ${formatMoney(wallet)}`,
      ];
    }

    const askedIds = [...(session.askedIds || []).slice(-20), String(quiz._id)];
    const sent = await reply(
      buildCard({
        title: `${SYMBOLS.info} ${toSansBold('QUIZ RESULT')}`,
        body: lines,
        footer: 'Reply: next',
      })
    );
    if (sent?.messageID) {
      registerReply(sent.messageID, {
        commandName: 'quiz',
        ownerUid: user.uid,
        phase: 'done',
        difficulty: session.difficulty,
        askedIds,
      });
    }
    return true;
  },
};
