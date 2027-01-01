import { buildCard } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'crash', aliases: ['multiplier'], usage: 'crash', role: 0, category: 'Games', cooldown: 3, description: 'Free-play random crash multiplier round.' },
  async execute({ reply }) {
    const raw = Math.random();
    const mult = Math.max(1.0, Number((1 / Math.max(0.02, 1 - raw)).toFixed(2)));
    return reply(buildCard({ title: `🚀 ${toSansBold('CRASH ROUND')}`, body: [`Rocket crashed at ${toSansBold(mult + 'x')}!`] }));
  },
};
