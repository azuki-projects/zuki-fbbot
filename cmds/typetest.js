import { TYPING_PHRASES } from '../data/extraContent.js';
import { pickRandom } from '../utils/cmdHelpers.js';
import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'typetest', aliases: ['wpm'], usage: 'typetest', role: 0, category: 'Games', cooldown: 5, description: 'Test your typing speed (WPM) by replying.' },
  async execute({ reply, registerReply }) {
    const phrase = pickRandom(TYPING_PHRASES);
    const sent = await reply(buildCard({ title: `⌨ ${toSansBold('TYPING TEST')}`, body: [`Type this exact line:`, phrase], footer: 'Reply with the sentence!' }));
    if (sent?.messageID) registerReply(sent.messageID, { commandName: 'typetest', phrase, start: Date.now(), done: false });
  },
  async onReply({ body, session, reply }) {
    if (session.done) return false;
    session.done = true;
    const sec = Math.max(0.5, (Date.now() - session.start) / 1000);
    const exact = body.trim() === session.phrase;
    const words = session.phrase.split(/\s+/).length;
    const wpm = Math.round((words / sec) * 60);
    await reply(`${exact ? SYMBOLS.check : SYMBOLS.warn} Time: ${sec.toFixed(1)}s · ~${wpm} WPM · ${exact ? '100% accurate!' : 'Had small typos.'}`);
    return true;
  },
};
