import { saveUser } from '../utils/db.js';
import { formatMoney } from '../utils/economy.js';
import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'mathrace', aliases: ['mquiz'], usage: 'mathrace', role: 0, category: 'Games', cooldown: 5, description: 'Solve a quick arithmetic sprint for coins.' },
  async execute({ reply, registerReply }) {
    const a = 10 + Math.floor(Math.random() * 80);
    const b = 5 + Math.floor(Math.random() * 40);
    const ops = ['+', '-', '*'];
    const op = ops[Math.floor(Math.random() * ops.length)];
    const ans = op === '+' ? a + b : op === '-' ? a - b : a * Math.min(b, 12);
    const shownB = op === '*' ? Math.min(b, 12) : b;
    const sent = await reply(buildCard({ title: `⚡ ${toSansBold('MATH RACE')}`, body: [`Solve: ${toSansBold(`${a} ${op} ${shownB}`)}`], footer: 'Reply with the answer!' }));
    if (sent?.messageID) registerReply(sent.messageID, { commandName: 'mathrace', ans, done: false });
  },
  async onReply({ body, session, user, reply }) {
    if (session.done) return false;
    const n = parseInt(body.trim(), 10);
    if (!Number.isFinite(n)) return false;
    if (n === session.ans) {
      session.done = true;
      await saveUser(user.uid, { wallet: (user.wallet || 0) + 150, totalEarned: (user.totalEarned || 0) + 150 });
      await reply(`${SYMBOLS.check} Fast! ${session.ans} is right. +${formatMoney(150)}`);
      return true;
    }
    await reply(`${SYMBOLS.cross} Wrong, try again!`);
    return true;
  },
};
