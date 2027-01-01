import { saveUser } from '../utils/db.js';
import { formatMoney } from '../utils/economy.js';
import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'guess', aliases: ['numguess'], usage: 'guess', role: 0, category: 'Games', cooldown: 5, description: 'Guess the secret number 1–100 with reply hints.' },
  async execute({ reply, registerReply }) {
    const target = 1 + Math.floor(Math.random() * 100);
    const sent = await reply(buildCard({ title: `🔢 ${toSansBold('NUMBER GUESS')}`, body: ['I picked a number between 1 and 100. You have 7 tries!'], footer: 'Reply with a number 1–100.' }));
    if (sent?.messageID) registerReply(sent.messageID, { commandName: 'guess', target, tries: 0, done: false });
  },
  async onReply({ body, session, user, reply }) {
    if (session.done) return false;
    const n = parseInt(body.trim(), 10);
    if (!Number.isFinite(n) || n < 1 || n > 100) return false;
    session.tries += 1;
    if (n === session.target) {
      session.done = true;
      const reward = 250;
      await saveUser(user.uid, { wallet: (user.wallet || 0) + reward, totalEarned: (user.totalEarned || 0) + reward });
      await reply(`${SYMBOLS.trophy} Nailed it in ${session.tries} tries! It was ${session.target}. +${formatMoney(reward)}!`);
      return true;
    }
    if (session.tries >= 7) {
      session.done = true;
      await reply(`${SYMBOLS.cross} Out of tries! The number was ${toSansBold(String(session.target))}.`);
      return true;
    }
    await reply(n < session.target ? `⬆ Higher! (${7 - session.tries} tries left)` : `⬇ Lower! (${7 - session.tries} tries left)`);
    return true;
  },
};
