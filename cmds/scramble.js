import { SCRAMBLE_WORDS } from '../data/extraContent.js';
import { pickRandom } from '../utils/cmdHelpers.js';
import { saveUser } from '../utils/db.js';
import { formatMoney } from '../utils/economy.js';
import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'scramble', aliases: ['unscramble'], usage: 'scramble', role: 0, category: 'Games', cooldown: 5, description: 'Unscramble the word by replying for a coin bonus.' },
  async execute({ reply, registerReply }) {
    const word = pickRandom(SCRAMBLE_WORDS);
    const chars = [...word];
    for (let i = chars.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [chars[i], chars[j]] = [chars[j], chars[i]];
    }
    const scrambled = chars.join('') === word ? [...word].reverse().join('') : chars.join('');
    const sent = await reply(buildCard({ title: `🔤 ${toSansBold('WORD SCRAMBLE')}`, body: [`Unscramble: ${toSansBold(scrambled.toUpperCase())}`], footer: 'Reply with your guess!' }));
    if (sent?.messageID) registerReply(sent.messageID, { commandName: 'scramble', word, done: false });
  },
  async onReply({ body, session, user, reply }) {
    if (session.done) return false;
    const guess = body.trim().toLowerCase();
    if (!guess) return false;
    if (guess === session.word) {
      session.done = true;
      const reward = 180;
      await saveUser(user.uid, { wallet: (user.wallet || 0) + reward, totalEarned: (user.totalEarned || 0) + reward });
      await reply(`${SYMBOLS.check} Correct! The word was ${toSansBold(session.word)}. +${formatMoney(reward)}!`);
      return true;
    }
    await reply(`${SYMBOLS.cross} Nope, try again!`);
    return true;
  },
};
