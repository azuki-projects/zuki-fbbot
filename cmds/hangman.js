import { SCRAMBLE_WORDS } from '../data/extraContent.js';
import { pickRandom } from '../utils/cmdHelpers.js';
import { saveUser } from '../utils/db.js';
import { formatMoney } from '../utils/economy.js';
import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

function mask(word, guessed) {
  return [...word].map((c) => (guessed.includes(c) ? c.toUpperCase() : '_')).join(' ');
}

export default {
  meta: { name: 'hangman', aliases: ['hm'], usage: 'hangman', role: 0, category: 'Games', cooldown: 5, description: 'Play text Hangman by replying with letters.' },
  async execute({ reply, registerReply }) {
    const word = pickRandom(SCRAMBLE_WORDS);
    const sent = await reply(buildCard({ title: `🪢 ${toSansBold('HANGMAN')}`, body: [mask(word, []), 'Lives: 6'], footer: 'Reply with a single letter or full word.' }));
    if (sent?.messageID) registerReply(sent.messageID, { commandName: 'hangman', word, guessed: [], lives: 6, done: false });
  },
  async onReply({ body, session, user, reply }) {
    if (session.done) return false;
    const g = body.trim().toLowerCase();
    if (!/^[a-z]+$/.test(g)) return false;
    if (g.length > 1) {
      if (g === session.word) {
        session.done = true;
        await saveUser(user.uid, { wallet: (user.wallet || 0) + 300, totalEarned: (user.totalEarned || 0) + 300 });
        await reply(`${SYMBOLS.trophy} You solved it: ${toSansBold(session.word.toUpperCase())}! +${formatMoney(300)}`);
        return true;
      }
      session.lives -= 1;
    } else if (!session.guessed.includes(g)) {
      session.guessed.push(g);
      if (!session.word.includes(g)) session.lives -= 1;
    }
    const won = [...session.word].every((c) => session.guessed.includes(c));
    if (won) {
      session.done = true;
      await saveUser(user.uid, { wallet: (user.wallet || 0) + 300, totalEarned: (user.totalEarned || 0) + 300 });
      await reply(`${SYMBOLS.trophy} You won: ${toSansBold(session.word.toUpperCase())}! +${formatMoney(300)}`);
      return true;
    }
    if (session.lives <= 0) {
      session.done = true;
      await reply(`${SYMBOLS.cross} Game over! Word was ${toSansBold(session.word.toUpperCase())}.`);
      return true;
    }
    await reply(`${mask(session.word, session.guessed)} · Lives: ${session.lives} · Guessed: ${session.guessed.join(', ') || '-'}`);
    return true;
  },
};
