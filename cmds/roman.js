import { toRomanNumeral } from '../utils/cmdHelpers.js';
import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'roman', aliases: ['toroman'], usage: 'roman <1-3999>', role: 0, category: 'Math', cooldown: 2, description: 'Convert a number to Roman numerals.' },
  async execute({ args, displayPrefix, reply }) {
    if (!args[0]) return reply(`Usage: ${displayPrefix}roman 2027`);
    try {
      const out = toRomanNumeral(args[0]);
      return reply(buildCard({ title: `${toSansBold('ROMAN NUMERAL')}`, body: [`${args[0]} → ${toSansBold(out)}`] }));
    } catch (err) {
      return reply(`${SYMBOLS.cross} ${err.message}`);
    }
  },
};
