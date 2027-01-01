import { getChineseZodiac } from '../utils/cmdHelpers.js';
import { buildCard } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'chinesezodiac', aliases: ['czodiac'], usage: 'chinesezodiac <year>', role: 0, category: 'Fun', cooldown: 2, description: 'Find your Chinese zodiac animal from birth year.' },
  async execute({ args, displayPrefix, reply }) {
    const year = Math.floor(Number(args[0]));
    if (!Number.isFinite(year) || year < 1900 || year > 2100) return reply(`Usage: ${displayPrefix}chinesezodiac 2004`);
    return reply(buildCard({ title: `🐉 ${toSansBold('CHINESE ZODIAC')}`, body: [`${year} → Year of the ${toSansBold(getChineseZodiac(year))}`] }));
  },
};
