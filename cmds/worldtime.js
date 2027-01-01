import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'worldtime', aliases: ['tz'], usage: 'worldtime <IANA timezone>', role: 0, category: 'Lifestyle', cooldown: 2, description: 'Check time in any IANA timezone (e.g., Asia/Seoul).' },
  async execute({ args, displayPrefix, reply }) {
    const tz = (args[0] || 'Asia/Manila').trim();
    try {
      const text = new Intl.DateTimeFormat('en-US', { timeZone: tz, dateStyle: 'medium', timeStyle: 'short' }).format(new Date());
      return reply(buildCard({ title: `🌍 ${toSansBold(tz)}`, body: [text] }));
    } catch {
      return reply(`${SYMBOLS.cross} Invalid timezone. Example: ${displayPrefix}worldtime Asia/Tokyo`);
    }
  },
};
