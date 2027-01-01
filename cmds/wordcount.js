import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: {
    name: 'wordcount',
    aliases: ['wc'],
    usage: 'wordcount <text>',
    role: 0,
    category: 'Utility',
    cooldown: 2,
    description: 'Count words, characters, sentences, and reading time.',
  },
  async execute({ args, event, displayPrefix, reply }) {
    const text = args.join(' ').trim() || event?.messageReply?.body?.trim() || '';
    if (!text) return reply(`Usage: ${displayPrefix}wordcount <text> (or reply to a message)`);
    const words = text.split(/\s+/).filter(Boolean).length;
    const chars = text.length;
    const sentences = (text.match(/[.!?]+/g) || []).length || 1;
    const readSec = Math.max(1, Math.round((words / 200) * 60));
    return reply(buildCard({
      title: `${SYMBOLS.info} ${toSansBold('WORD COUNT')}`,
      body: [`Words: ${words}`, `Characters: ${chars} (${text.replace(/\s/g, '').length} no spaces)`, `Sentences: ${sentences}`, `Est. read time: ~${readSec}s`],
    }));
  },
};
