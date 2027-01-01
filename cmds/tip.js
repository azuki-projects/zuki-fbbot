import { formatNum } from '../utils/cmdHelpers.js';
import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: {
    name: 'tip',
    aliases: ['splitbill'],
    usage: 'tip <bill> [tip%] [people]',
    role: 0,
    category: 'Utility',
    cooldown: 2,
    description: 'Calculate tip amount and split the total bill.',
  },
  async execute({ args, displayPrefix, reply }) {
    const bill = Number(args[0]);
    const pct = args[1] !== undefined ? Number(args[1]) : 10;
    const people = Math.max(1, Math.floor(Number(args[2]) || 1));
    if (!Number.isFinite(bill) || bill <= 0 || !Number.isFinite(pct) || pct < 0) {
      return reply(`Usage: ${displayPrefix}tip <bill> [tip%] [people]`);
    }
    const tipAmt = bill * (pct / 100);
    const total = bill + tipAmt;
    return reply(buildCard({
      title: `🧾 ${toSansBold('TIP & SPLIT')}`,
      body: [
        `Bill: ${formatNum(bill, 2)} · Tip (${pct}%): ${formatNum(tipAmt, 2)}`,
        `Total: ${toSansBold(formatNum(total, 2))}`,
        `Per person (${people}): ${toSansBold(formatNum(total / people, 2))}`,
      ],
    }));
  },
};
