import { parseNumberList, lcmTwo } from '../utils/cmdHelpers.js';
import { buildCard } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'lcm', aliases: ['leastcm'], usage: 'lcm <a> <b> [...]', role: 0, category: 'Math', cooldown: 2, description: 'Compute the least common multiple of numbers.' },
  async execute({ args, displayPrefix, reply }) {
    const nums = parseNumberList(args).map((n) => Math.abs(Math.floor(n)));
    if (nums.length < 2) return reply(`Usage: ${displayPrefix}lcm 12 18`);
    const res = nums.reduce((acc, n) => lcmTwo(acc, n));
    return reply(buildCard({ title: `${toSansBold('LCM')}`, body: [`LCM(${nums.join(', ')}) = ${toSansBold(String(res))}`] }));
  },
};
