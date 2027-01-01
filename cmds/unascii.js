import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'unascii', aliases: ['fromascii'], usage: 'unascii <codes>', role: 0, category: 'Dev', cooldown: 2, description: 'Convert space-separated code points back to text.' },
  async execute({ args, displayPrefix, reply }) {
    if (!args.length) return reply(`Usage: ${displayPrefix}unascii 72 105`);
    const nums = args.map((a) => parseInt(a, 10)).filter((n) => Number.isFinite(n) && n >= 0 && n <= 0x10ffff);
    if (!nums.length) return reply(`${SYMBOLS.cross} Provide valid numeric code points.`);
    return reply(buildCard({ title: `${toSansBold('DECODED TEXT')}`, body: [String.fromCodePoint(...nums)] }));
  },
};
