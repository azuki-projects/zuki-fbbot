import { buildCard } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'calendar', aliases: ['cal'], usage: 'calendar [month 1-12] [year]', role: 0, category: 'Lifestyle', cooldown: 2, description: 'Display a neat text calendar for any month.' },
  async execute({ args, reply }) {
    const now = new Date();
    const m = args[0] ? Math.min(Math.max(parseInt(args[0], 10), 1), 12) : now.getUTCMonth() + 1;
    const y = args[1] ? parseInt(args[1], 10) : now.getUTCFullYear();
    const first = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
    const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const lines = ['Su Mo Tu We Th Fr Sa'];
    let row = '   '.repeat(first);
    for (let d = 1; d <= days; d += 1) {
      row += String(d).padStart(2, ' ') + ' ';
      if ((first + d) % 7 === 0 || d === days) {
        lines.push(row.trimEnd());
        row = '';
      }
    }
    const label = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, 1)));
    return reply(buildCard({ title: `📅 ${toSansBold(label.toUpperCase())}`, body: lines }));
  },
};
