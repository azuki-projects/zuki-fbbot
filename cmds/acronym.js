import { ACRONYMS } from '../data/extraContent.js';
import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'acronym', aliases: ['slang'], usage: 'acronym <term>', role: 0, category: 'Lifestyle', cooldown: 2, description: 'Explain common chat and tech acronyms.' },
  async execute({ args, displayPrefix, reply }) {
    const key = (args[0] || '').toLowerCase().trim();
    if (!key) return reply(`Usage: ${displayPrefix}acronym tbh`);
    const val = ACRONYMS[key];
    if (!val) return reply(`${SYMBOLS.info} Unknown acronym "${key}". Try: ${Object.keys(ACRONYMS).slice(0, 10).join(', ')}`);
    return reply(buildCard({ title: `${SYMBOLS.book} ${toSansBold(key.toUpperCase())}`, body: [val] }));
  },
};
