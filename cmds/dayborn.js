import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'dayborn', aliases: ['weekday'], usage: 'dayborn <YYYY-MM-DD>', role: 0, category: 'Lifestyle', cooldown: 2, description: 'Find the day of the week for any date.' },
  async execute({ args, displayPrefix, reply }) {
    const raw = (args[0] || '').trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return reply(`Usage: ${displayPrefix}dayborn 2000-01-01`);
    const dt = new Date(raw + 'T00:00:00Z');
    if (Number.isNaN(dt.getTime())) return reply(`${SYMBOLS.cross} Invalid date.`);
    const day = new Intl.DateTimeFormat('en-US', { weekday: 'long', timeZone: 'UTC' }).format(dt);
    return reply(buildCard({ title: `📆 ${toSansBold('DAY OF WEEK')}`, body: [`${raw} was a ${toSansBold(day)}.`] }));
  },
};
