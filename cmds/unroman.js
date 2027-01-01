import { fromRomanNumeral } from '../utils/cmdHelpers.js';
import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'unroman', aliases: ['fromroman'], usage: 'unroman <roman>', role: 0, category: 'Math', cooldown: 2, description: 'Convert Roman numerals back to a number.' },
  async execute({ args, displayPrefix, reply }) {
    if (!args[0]) return reply(`Usage: ${displayPrefix}unroman MMXXVII`);
    try {
      const out = fromRomanNumeral(args[0]);
      return reply(buildCard({ title: `${toSansBold('FROM ROMAN')}`, body: [`${args[0].toUpperCase()} → ${toSansBold(String(out))}`] }));
    } catch (err) {
      return reply(`${SYMBOLS.cross} ${err.message}`);
    }
  },
};
