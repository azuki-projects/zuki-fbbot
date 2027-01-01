import { HOLIDAYS } from '../data/extraContent.js';
import { buildCard } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'holiday', aliases: ['holidays'], usage: 'holiday', role: 0, category: 'Lifestyle', cooldown: 2, description: 'Show upcoming major PH and international holidays.' },
  async execute({ reply }) {
    const now = new Date();
    const y = now.getUTCFullYear();
    const upcoming = HOLIDAYS.map((h) => {
      let dt = new Date(Date.UTC(y, h.month - 1, h.day));
      if (dt < now) dt = new Date(Date.UTC(y + 1, h.month - 1, h.day));
      const days = Math.ceil((dt.getTime() - now.getTime()) / 86400000);
      return { name: h.name, date: dt.toISOString().slice(0, 10), days };
    }).sort((a, b) => a.days - b.days).slice(0, 5);
    return reply(buildCard({ title: `🎉 ${toSansBold('UPCOMING HOLIDAYS')}`, body: upcoming.map((h) => `${h.name} (${h.date}) — ${h.days}d`) }));
  },
};
