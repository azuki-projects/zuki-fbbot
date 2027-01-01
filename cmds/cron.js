import { buildCard } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'cron', aliases: ['crontab'], usage: 'cron <expr>', role: 0, category: 'Dev', cooldown: 2, description: 'Explain a 5-field cron expression.' },
  async execute({ args, displayPrefix, reply }) {
    const expr = args.join(' ').trim();
    const parts = expr.split(/\s+/);
    if (parts.length !== 5) return reply(`Usage: ${displayPrefix}cron 0 9 * * 1-5`);
    const [min, hr, dom, mon, dow] = parts;
    return reply(buildCard({
      title: `⏰ ${toSansBold('CRON BREAKDOWN')}`,
      body: [`Minute: ${min}`, `Hour: ${hr}`, `Day of month: ${dom}`, `Month: ${mon}`, `Day of week: ${dow}`],
    }));
  },
};
