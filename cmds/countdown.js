import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'countdown', aliases: ['daysuntil'], usage: 'countdown <YYYY-MM-DD>', role: 0, category: 'Lifestyle', cooldown: 2, description: 'Count days remaining until a target date.' },
  async execute({ args, displayPrefix, reply }) {
    const raw = (args[0] || '').trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return reply(`Usage: ${displayPrefix}countdown 2027-12-25`);
    const target = new Date(raw + 'T00:00:00Z');
    const diffDays = Math.ceil((target.getTime() - Date.now()) / 86400000);
    if (!Number.isFinite(diffDays)) return reply(`${SYMBOLS.cross} Invalid date.`);
    return reply(buildCard({ title: `📅 ${toSansBold('COUNTDOWN')}`, body: [diffDays >= 0 ? `${toSansBold(diffDays + ' days')} left until ${raw}.` : `${raw} was ${Math.abs(diffDays)} days ago.`] }));
  },
};
