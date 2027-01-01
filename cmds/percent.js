import { formatNum } from '../utils/cmdHelpers.js';
import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: {
    name: 'percent',
    aliases: ['pct'],
    usage: 'percent <part> of <total>',
    role: 0,
    category: 'Utility',
    cooldown: 2,
    description: 'Calculate X percent of Y.',
  },
  async execute({ args, displayPrefix, reply }) {
    const clean = args.filter((a) => a.toLowerCase() !== 'of');
    const p = Number(clean[0]);
    const total = Number(clean[1]);
    if (!Number.isFinite(p) || !Number.isFinite(total)) return reply(`Usage: ${displayPrefix}percent 25 of 200`);
    const value = (p / 100) * total;
    return reply(buildCard({ title: `${SYMBOLS.spark} ${toSansBold('PERCENTAGE')}`, body: [`${p}% of ${formatNum(total)} = ${toSansBold(formatNum(value))}`] }));
  },
};
