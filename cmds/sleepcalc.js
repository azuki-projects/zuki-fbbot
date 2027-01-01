import { buildCard } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'sleepcalc', aliases: ['bedtime'], usage: 'sleepcalc', role: 0, category: 'Lifestyle', cooldown: 2, description: 'Suggest wake-up times based on 90-minute sleep cycles if sleeping now.' },
  async execute({ reply }) {
    const now = Date.now() + 14 * 60000;
    const fmt = (ms) => new Intl.DateTimeFormat('en-US', { hour: '2-digit', minute: '2-digit' }).format(new Date(ms));
    const lines = [4, 5, 6].map((c) => `${c} cycles (${c * 1.5}h): wake up around ${toSansBold(fmt(now + c * 90 * 60000))}`);
    return reply(buildCard({ title: `🌙 ${toSansBold('SLEEP CYCLES')}`, body: lines }));
  },
};
