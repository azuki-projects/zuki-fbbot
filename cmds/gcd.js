import { parseNumberList, gcdTwo } from '../utils/cmdHelpers.js';
import { buildCard } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'gcd', aliases: ['gcf'], usage: 'gcd <a> <b> [...]', role: 0, category: 'Math', cooldown: 2, description: 'Compute the greatest common divisor of numbers.' },
  async execute({ args, displayPrefix, reply }) {
    const nums = parseNumberList(args).map((n) => Math.abs(Math.floor(n)));
    if (nums.length < 2) return reply(`Usage: ${displayPrefix}gcd 24 36`);
    const res = nums.reduce((acc, n) => gcdTwo(acc, n));
    return reply(buildCard({ title: `${toSansBold('GCD')}`, body: [`GCD(${nums.join(', ')}) = ${toSansBold(String(res))}`] }));
  },
};
