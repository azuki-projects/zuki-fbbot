import { formatNum } from '../utils/cmdHelpers.js';
import { buildCard } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'pythag', aliases: ['hypotenuse'], usage: 'pythag <a> <b>', role: 0, category: 'Math', cooldown: 2, description: 'Find the hypotenuse c = √(a² + b²).' },
  async execute({ args, displayPrefix, reply }) {
    const a = Number(args[0]);
    const b = Number(args[1]);
    if (!Number.isFinite(a) || !Number.isFinite(b) || a <= 0 || b <= 0) return reply(`Usage: ${displayPrefix}pythag 3 4`);
    return reply(buildCard({ title: `📐 ${toSansBold('PYTHAGORAS')}`, body: [`c = √(${a}² + ${b}²) = ${toSansBold(formatNum(Math.hypot(a, b), 4))}`] }));
  },
};
