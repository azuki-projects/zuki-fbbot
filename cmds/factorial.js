import { buildCard } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'factorial', aliases: ['factn'], usage: 'factorial <0-170>', role: 0, category: 'Math', cooldown: 2, description: 'Calculate factorial n! up to 170.' },
  async execute({ args, displayPrefix, reply }) {
    const n = Math.floor(Number(args[0]));
    if (!Number.isFinite(n) || n < 0 || n > 170) return reply(`Usage: ${displayPrefix}factorial <0-170>`);
    let res = 1;
    for (let i = 2; i <= n; i += 1) res *= i;
    return reply(buildCard({ title: `${toSansBold('FACTORIAL')}`, body: [`${n}! = ${toSansBold(res > 1e15 ? res.toExponential(6) : res.toLocaleString('en-US'))}`] }));
  },
};
