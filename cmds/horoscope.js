import { HOROSCOPES } from '../data/extraContent.js';
import { buildCard } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'horoscope', aliases: ['scope'], usage: 'horoscope <sign>', role: 0, category: 'Fun', cooldown: 3, description: 'Daily reading for any zodiac sign.' },
  async execute({ args, displayPrefix, reply }) {
    const sign = (args[0] || '').toLowerCase().trim();
    const reading = HOROSCOPES[sign];
    if (!reading) return reply(`Usage: ${displayPrefix}horoscope <${Object.keys(HOROSCOPES).join('|')}>`);
    return reply(buildCard({ title: `🔮 ${toSansBold(sign.toUpperCase())}`, body: [reading] }));
  },
};
