import { formatNum } from '../utils/cmdHelpers.js';
import { buildCard } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'quadratic', aliases: ['quad'], usage: 'quadratic <a> <b> <c>', role: 0, category: 'Math', cooldown: 2, description: 'Solve ax² + bx + c = 0.' },
  async execute({ args, displayPrefix, reply }) {
    const [a, b, c] = args.map(Number);
    if (!Number.isFinite(a) || !Number.isFinite(b) || !Number.isFinite(c) || a === 0) return reply(`Usage: ${displayPrefix}quadratic 1 -5 6`);
    const disc = b * b - 4 * a * c;
    const body = [`Discriminant: ${formatNum(disc, 4)}`];
    if (disc > 0) {
      body.push(`x₁ = ${formatNum((-b + Math.sqrt(disc)) / (2 * a), 4)}`);
      body.push(`x₂ = ${formatNum((-b - Math.sqrt(disc)) / (2 * a), 4)}`);
    } else if (disc === 0) {
      body.push(`x = ${formatNum(-b / (2 * a), 4)} (double root)`);
    } else {
      body.push(`Complex: ${formatNum(-b / (2 * a), 4)} ± ${formatNum(Math.sqrt(-disc) / (2 * a), 4)}i`);
    }
    return reply(buildCard({ title: `${toSansBold('QUADRATIC SOLVER')}`, body }));
  },
};
