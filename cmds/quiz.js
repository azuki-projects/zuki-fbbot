import { getOrCreateUser, pickRandomQuiz, saveUser } from '../utils/db.js';
import { addXp, formatMoney } from '../utils/economy.js';
import { QUIZ_DIFFICULTIES } from '../data/quizzes.js';
import { removeReply as removeReplyById } from '../handlers/commandHandler.js';
import { ARROWS, buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold, toSmallCaps } from '../utils/fonts.js';

const LETTERS = ['A', 'B', 'C', 'D'];
const STRICT_CHOICE_REGEX = /^[abcd]$/i;
const QUIZ_TIMEOUT_MS = 2 * 60 * 1000; // 2 minutes

// Active ongoing quiz sessions keyed by bot messageID
const activeQuizzes = new Map();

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
    subtitle: `${quiz.category || 'General'} ${SYMBOLS.smallDot} +95% wallet (${formatMoney(previewBonus)}) ${SYMBOLS.smallDot} 2m timer ${SYMBOLS.smallDot} No lose`,
    body: [quiz.question, '', ...choiceLines],
    footer: 'Anyone can reply: A, B, C, or D (2 min limit)',
  });
}

function startQuizTimer({ messageID, quiz, difficulty, askedIds, replyNew }) {
  const state = {
    resolved: false,
    expiresAt: Date.now() + QUIZ_TIMEOUT_MS,
    timer: null,
  };

  state.timer = setTimeout(async () => {
    if (state.resolved) return;
    state.resolved = true;
    activeQuizzes.delete(messageID);
    removeReplyById(messageID);

    const correctIndex = Number(quiz.answerIndex);
    const correctLetter = LETTERS[correctIndex];
    const correctText = quiz.choices[correctIndex];

    try {
      await replyNew(
        buildCard({
          title: `${SYMBOLS.cooldown} ${toSansBold("TIME'S UP!")}`,
          subtitle: `2 minutes elapsed ${SYMBOLS.smallDot} No one answered`,
          body: [
            quiz.question,
            `${toSmallCaps('answer')} ${ARROWS.rightThin} ${toSansBold(`${correctLetter}: ${correctText}`)}`,
          ],
          footer: `Start a new quiz anytime with quiz${difficulty ? ` ${difficulty}` : ''}`,
        })
      );
    } catch {
      // Non-fatal if thread is unavailable
    }
  }, QUIZ_TIMEOUT_MS);

  state.timer.unref?.();
  activeQuizzes.set(messageID, state);
  return { state, askedIds };
}

function stopQuizTimer(messageID) {
  const state = activeQuizzes.get(messageID);
  if (state) {
    state.resolved = true;
    if (state.timer) clearTimeout(state.timer);
    activeQuizzes.delete(messageID);
  }
}

export default {
  meta: {
    name: 'quiz',
    aliases: ['qz', 'q'],
    usage: 'quiz [easy|medium|hard|extreme|any]',
    role: 0,
    category: 'Games',
    cooldown: 3,
    description: 'Multiple-choice (A/B/C/D) quiz from the database with a 2-minute timer. Anyone can answer; correct answers add 95% of their wallet with no loss.',
  },
  async execute({ api, event, args, user, displayPrefix, reply, registerReply }) {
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
          ? `${SYMBOLS.warn} No "${difficulty}" quizzes saved yet. Add some in the web dashboard Quizzes tab or via MCP.`
          : `${SYMBOLS.warn} No quizzes saved yet. Add some in the web dashboard Quizzes tab or via MCP.`
      );
    }

    const wallet = Math.floor(user.balance || 0);
    const sent = await reply(buildQuizCard(quiz, wallet));
    if (sent?.messageID) {
      const askedIds = [String(quiz._id)];
      const { state } = startQuizTimer({
        messageID: sent.messageID,
        quiz,
        difficulty,
        askedIds,
        replyNew: (msg) =>
          api.sendMessage
            ? api.sendMessage({ body: msg }, String(event.threadID), undefined, event.isGroup === false)
            : reply(msg),
      });

      registerReply(sent.messageID, {
        commandName: 'quiz',
        phase: 'answer',
        quiz,
        difficulty,
        askedIds,
        quizMessageID: sent.messageID,
        expiresAt: state.expiresAt,
      });
    }
  },
  async onReply({ api, event, body, session, user, reply, registerReply, removeReply }) {
    const clean = body.trim().toLowerCase();

    // After a quiz finishes, allow anyone to reply "next" or "again"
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
        const askedIds = [...(session.askedIds || []).slice(-20), String(nextQuiz._id)];
        const { state } = startQuizTimer({
          messageID: sent.messageID,
          quiz: nextQuiz,
          difficulty: session.difficulty,
          askedIds,
          replyNew: (msg) =>
            api.sendMessage
              ? api.sendMessage({ body: msg }, String(event.threadID), undefined, event.isGroup === false)
              : reply(msg),
        });

        registerReply(sent.messageID, {
          commandName: 'quiz',
          phase: 'answer',
          quiz: nextQuiz,
          difficulty: session.difficulty,
          askedIds,
          quizMessageID: sent.messageID,
          expiresAt: state.expiresAt,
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

    // Reject atomically if expired or already answered by someone else
    const msgId = session.quizMessageID;
    const state = msgId ? activeQuizzes.get(msgId) : null;
    if (session.expiresAt && Date.now() > session.expiresAt) {
      if (msgId) stopQuizTimer(msgId);
      session.resolved = true;
      removeReply?.();
      return false;
    }
    if (session.resolved || (msgId && (!state || state.resolved))) {
      removeReply?.();
      return false;
    }

    // Lock quiz synchronously BEFORE any async DB awaits so two people replying at once can't both claim it
    session.resolved = true;
    if (msgId) stopQuizTimer(msgId);
    removeReply?.();

    const freshUser = await getOrCreateUser(user.uid);
    const wallet = Math.floor(freshUser.balance || 0);
    const correctIndex = Number(quiz.answerIndex);
    const correctLetter = LETTERS[correctIndex];
    const correctText = quiz.choices[correctIndex];
    const isCorrect = chosenIndex === correctIndex;
    const playerName = freshUser.name && freshUser.name !== 'Messenger User' ? freshUser.name : user.uid;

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
        `${SYMBOLS.user} ${playerName}`,
        `${SYMBOLS.check} ${toSansBold('CORRECT!')} (${correctLetter}: ${correctText})`,
        `${toSmallCaps('reward')} ${ARROWS.rightThin} +${toSansBold(formatMoney(bonus))} (95% of wallet)`,
        `${toSmallCaps('wallet')} ${ARROWS.rightThin} ${formatMoney(nextWallet)}`,
      ];
      if (xpUpdate.leveledUp) {
        lines.push(`${SYMBOLS.trophy} Level up! Now Lv.${xpUpdate.level} (+${formatMoney(xpUpdate.bonus)})`);
      }
    } else {
      lines = [
        `${SYMBOLS.user} ${playerName}`,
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
        phase: 'done',
        difficulty: session.difficulty,
        askedIds,
      });
    }
    return true;
  },
};
