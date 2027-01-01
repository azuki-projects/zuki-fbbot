import { parseNumberList, formatNum } from '../utils/cmdHelpers.js';
import { buildCard } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'average', aliases: ['avg', 'mean'], usage: 'average <n1 n2 ...>', role: 0, category: 'Math', cooldown: 2, description: 'Calculate mean, median, min, max, and range.' },
  async execute({ args, displayPrefix, reply }) {
    const nums = parseNumberList(args);
    if (nums.length === 0) return reply(`Usage: ${displayPrefix}average 10 20 30 40`);
    const sorted = [...nums].sort((a, b) => a - b);
    const mean = nums.reduce((a, b) => a + b, 0) / nums.length;
    const mid = Math.floor(sorted.length / 2);
    const median = sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
    return reply(buildCard({
      title: `📊 ${toSansBold('STATS SUMMARY')}`,
      body: [
        `Count: ${nums.length} · Sum: ${formatNum(nums.reduce((a, b) => a + b, 0))}`,
        `Mean: ${toSansBold(formatNum(mean, 4))} · Median: ${formatNum(median, 4)}`,
        `Min: ${formatNum(sorted[0])} · Max: ${formatNum(sorted[sorted.length - 1])} · Range: ${formatNum(sorted[sorted.length - 1] - sorted[0])}`,
      ],
    }));
  },
};
