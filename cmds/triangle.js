import { formatNum } from '../utils/cmdHelpers.js';
import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'triangle', aliases: ['heron'], usage: 'triangle <a> <b> <c>', role: 0, category: 'Math', cooldown: 2, description: 'Compute triangle area, perimeter, and type.' },
  async execute({ args, displayPrefix, reply }) {
    const [a, b, c] = args.map(Number);
    if (![a, b, c].every((x) => Number.isFinite(x) && x > 0)) return reply(`Usage: ${displayPrefix}triangle 3 4 5`);
    if (a + b <= c || a + c <= b || b + c <= a) return reply(`${SYMBOLS.cross} Those sides cannot form a triangle.`);
    const s = (a + b + c) / 2;
    const area = Math.sqrt(s * (s - a) * (s - b) * (s - c));
    const type = a === b && b === c ? 'Equilateral' : a === b || b === c || a === c ? 'Isosceles' : 'Scalene';
    return reply(buildCard({ title: `🔺 ${toSansBold('TRIANGLE')}`, body: [`Type: ${type}`, `Perimeter: ${formatNum(a + b + c, 4)}`, `Area: ${toSansBold(formatNum(area, 4))}`] }));
  },
};
