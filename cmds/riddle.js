import { RIDDLES } from '../data/extraContent.js';
import { pickRandom } from '../utils/cmdHelpers.js';
import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'riddle', aliases: ['puzzle'], usage: 'riddle', role: 0, category: 'Fun', cooldown: 3, description: 'Get a riddle and reply with your guess or "answer".' },
  async execute({ reply, registerReply }) {
    const item = pickRandom(RIDDLES);
    const sent = await reply(buildCard({ title: `❓ ${toSansBold('RIDDLE')}`, body: [item.q], footer: 'Reply with your guess (or "answer" to reveal).' }));
    if (sent?.messageID) registerReply(sent.messageID, { commandName: 'riddle', answer: item.a });
  },
  async onReply({ body, session, reply }) {
    const guess = body.trim().toLowerCase();
    if (!guess) return false;
    if (guess === 'answer' || guess === 'reveal' || guess === 'give up') {
      await reply(`${SYMBOLS.info} Answer: ${toSansBold(session.answer)}`);
      return true;
    }
    if (guess.includes(session.answer.replace(/^an?\s+/, ''))) {
      await reply(`${SYMBOLS.check} Spot on! The answer is ${toSansBold(session.answer)}.`);
      return true;
    }
    await reply(`${SYMBOLS.cross} Not quite — try again or reply "answer".`);
    return true;
  },
};
