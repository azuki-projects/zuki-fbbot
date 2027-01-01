import { formatNum } from '../utils/cmdHelpers.js';
import { buildCard } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'compound', aliases: ['interest'], usage: 'compound <principal> <rate%> <years> [timesPerYr]', role: 0, category: 'Math', cooldown: 2, description: 'Calculate compound interest growth.' },
  async execute({ args, displayPrefix, reply }) {
    const p = Number(args[0]);
    const r = Number(args[1]) / 100;
    const t = Number(args[2]);
    const n = Math.max(1, Number(args[3]) || 12);
    if (!Number.isFinite(p) || !Number.isFinite(r) || !Number.isFinite(t) || p <= 0 || t < 0) {
      return reply(`Usage: ${displayPrefix}compound 10000 5 3`);
    }
    const amt = p * Math.pow(1 + r / n, n * t);
    return reply(buildCard({
      title: `💰 ${toSansBold('COMPOUND INTEREST')}`,
      body: [`Principal: ${formatNum(p, 2)}`, `Future Value: ${toSansBold(formatNum(amt, 2))}`, `Interest Earned: ${formatNum(amt - p, 2)}`],
    }));
  },
};
