import { getZodiacSign } from '../utils/cmdHelpers.js';
import { buildCard } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'zodiac', aliases: ['starsign'], usage: 'zodiac <month 1-12> <day 1-31>', role: 0, category: 'Fun', cooldown: 2, description: 'Find your zodiac sign from your birthday.' },
  async execute({ args, displayPrefix, reply }) {
    const m = Math.floor(Number(args[0]));
    const d = Math.floor(Number(args[1]));
    if (!(m >= 1 && m <= 12) || !(d >= 1 && d <= 31)) return reply(`Usage: ${displayPrefix}zodiac 8 15`);
    return reply(buildCard({ title: `♈ ${toSansBold('ZODIAC SIGN')}`, body: [`${m}/${d} → ${toSansBold(getZodiacSign(m, d))}`] }));
  },
};
