import { formatNum } from '../utils/cmdHelpers.js';
import { buildCard } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'circle', aliases: ['circ'], usage: 'circle <radius>', role: 0, category: 'Math', cooldown: 2, description: 'Compute diameter, circumference, and area of a circle.' },
  async execute({ args, displayPrefix, reply }) {
    const r = Number(args[0]);
    if (!Number.isFinite(r) || r <= 0) return reply(`Usage: ${displayPrefix}circle 7`);
    return reply(buildCard({
      title: `⭕ ${toSansBold('CIRCLE')}`,
      body: [`Diameter: ${formatNum(2 * r, 4)}`, `Circumference: ${formatNum(2 * Math.PI * r, 4)}`, `Area: ${toSansBold(formatNum(Math.PI * r * r, 4))}`],
    }));
  },
};
