import { parseNumberList, formatNum } from '../utils/cmdHelpers.js';
import { buildCard } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'stddev', aliases: ['variance'], usage: 'stddev <n1 n2 ...>', role: 0, category: 'Math', cooldown: 2, description: 'Calculate population variance and standard deviation.' },
  async execute({ args, displayPrefix, reply }) {
    const nums = parseNumberList(args);
    if (nums.length < 2) return reply(`Usage: ${displayPrefix}stddev 2 4 4 4 5 5 7 9`);
    const mean = nums.reduce((a, b) => a + b, 0) / nums.length;
    const variance = nums.reduce((acc, x) => acc + (x - mean) ** 2, 0) / nums.length;
    return reply(buildCard({
      title: `📈 ${toSansBold('STD DEVIATION')}`,
      body: [`Mean: ${formatNum(mean, 4)}`, `Variance: ${formatNum(variance, 4)}`, `Std Dev: ${toSansBold(formatNum(Math.sqrt(variance), 4))}`],
    }));
  },
};
