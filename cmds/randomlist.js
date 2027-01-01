import { buildCard } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'randomlist', aliases: ['randset'], usage: 'randomlist <count> <min> <max>', role: 0, category: 'Math', cooldown: 2, description: 'Pick N unique random integers within a range.' },
  async execute({ args, displayPrefix, reply }) {
    const count = Math.min(Math.max(Math.floor(Number(args[0]) || 0), 1), 25);
    const min = Math.floor(Number(args[1] ?? 1));
    const max = Math.floor(Number(args[2] ?? 100));
    if (!args[0] || max < min || max - min + 1 < count) return reply(`Usage: ${displayPrefix}randomlist 6 1 49`);
    const set = new Set();
    while (set.size < count) set.add(min + Math.floor(Math.random() * (max - min + 1)));
    return reply(buildCard({ title: `🎲 ${toSansBold('RANDOM PICKS')}`, body: [[...set].join(', ')] }));
  },
};
