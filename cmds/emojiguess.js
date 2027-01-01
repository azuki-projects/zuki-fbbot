import { EMOJI_PUZZLES } from '../data/extraContent.js';
import { pickRandom } from '../utils/cmdHelpers.js';
import { saveUser } from '../utils/db.js';
import { formatMoney } from '../utils/economy.js';
import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'emojiguess', aliases: ['eg'], usage: 'emojiguess', role: 0, category: 'Games', cooldown: 5, description: 'Guess the movie from emojis!' },
  async execute({ reply, registerReply }) {
    const p = pickRandom(EMOJI_PUZZLES);
    const sent = await reply(buildCard({ title: `🎬 ${toSansBold('EMOJI GUESS')}`, body: [p.emojis], footer: 'Reply with the movie title!' }));
    if (sent?.messageID) registerReply(sent.messageID, { commandName: 'emojiguess', answer: p.answer, done: false });
  },
  async onReply({ body, session, user, reply }) {
    if (session.done) return false;
    const g = body.trim().toLowerCase().replace(/[^a-z0-9\s]/g, '');
    if (!g) return false;
    if (g === session.answer) {
      session.done = true;
      await saveUser(user.uid, { wallet: (user.wallet || 0) + 200, totalEarned: (user.totalEarned || 0) + 200 });
      await reply(`${SYMBOLS.check} Correct! It was ${toSansBold(session.answer.toUpperCase())}. +${formatMoney(200)}`);
      return true;
    }
    await reply(`${SYMBOLS.cross} Not quite! Try again.`);
    return true;
  },
};
