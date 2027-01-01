import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'memorynum', aliases: ['memcode'], usage: 'memorynum', role: 0, category: 'Games', cooldown: 5, description: 'Type back the random 6-digit code.' },
  async execute({ reply, registerReply }) {
    const code = String(100000 + Math.floor(Math.random() * 900000));
    const sent = await reply(buildCard({ title: `🧠 ${toSansBold('MEMORY CODE')}`, body: [`Code: ${toSansBold(code)}`], footer: 'Reply with the exact code backwards!' }));
    if (sent?.messageID) registerReply(sent.messageID, { commandName: 'memorynum', answer: [...code].reverse().join(''), done: false });
  },
  async onReply({ body, session, reply }) {
    if (session.done) return false;
    session.done = true;
    const ok = body.trim() === session.answer;
    await reply(ok ? `${SYMBOLS.check} Sharp memory! ${session.answer} is exact.` : `${SYMBOLS.cross} Close! Reversed code was ${session.answer}.`);
    return true;
  },
};
