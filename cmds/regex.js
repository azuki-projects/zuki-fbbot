import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'regex', aliases: ['rx'], usage: 'regex <pattern> | <text>', role: 0, category: 'Dev', cooldown: 2, description: 'Test a simple regex pattern against text (safe limits).' },
  async execute({ args, displayPrefix, reply }) {
    const [pat, txt] = args.join(' ').split('|').map((s) => (s || '').trim());
    if (!pat || !txt) return reply(`Usage: ${displayPrefix}regex \\d+ | order 42 and 99`);
    if (pat.length > 60 || txt.length > 300) return reply(`${SYMBOLS.cross} Keep pattern <= 60 chars and text <= 300 chars.`);
    if (/\([^)]*[+*][^)]*\)[+*]/.test(pat)) return reply(`${SYMBOLS.cross} Nested quantifiers blocked for safety.`);
    try {
      const rx = new RegExp(pat, 'gi');
      const matches = txt.match(rx) || [];
      return reply(buildCard({ title: `${SYMBOLS.check} ${toSansBold('REGEX TEST')}`, body: [`Matches (${matches.length}): ${matches.length ? matches.slice(0, 15).join(', ') : 'none'}`] }));
    } catch (err) {
      return reply(`${SYMBOLS.cross} Invalid regex: ${err.message}`);
    }
  },
};
