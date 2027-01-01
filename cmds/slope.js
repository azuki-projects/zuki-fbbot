import { formatNum } from '../utils/cmdHelpers.js';
import { buildCard } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'slope', aliases: ['coords'], usage: 'slope <x1> <y1> <x2> <y2>', role: 0, category: 'Math', cooldown: 2, description: 'Find slope, distance, and midpoint between two points.' },
  async execute({ args, displayPrefix, reply }) {
    const [x1, y1, x2, y2] = args.map(Number);
    if (![x1, y1, x2, y2].every(Number.isFinite)) return reply(`Usage: ${displayPrefix}slope 1 2 5 10`);
    const slope = x2 === x1 ? 'Undefined (vertical)' : formatNum((y2 - y1) / (x2 - x1), 4);
    const dist = Math.hypot(x2 - x1, y2 - y1);
    return reply(buildCard({
      title: `📈 ${toSansBold('COORDINATE GEOMETRY')}`,
      body: [`Slope: ${slope}`, `Distance: ${formatNum(dist, 4)}`, `Midpoint: (${formatNum((x1 + x2) / 2, 2)}, ${formatNum((y1 + y2) / 2, 2)})`],
    }));
  },
};
