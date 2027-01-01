import { formatNum } from '../utils/cmdHelpers.js';
import { buildCard } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'loan', aliases: ['amortize'], usage: 'loan <principal> <annualRate%> <months>', role: 0, category: 'Math', cooldown: 2, description: 'Calculate monthly loan payment and total interest.' },
  async execute({ args, displayPrefix, reply }) {
    const p = Number(args[0]);
    const annual = Number(args[1]);
    const months = Math.floor(Number(args[2]));
    if (!Number.isFinite(p) || !Number.isFinite(annual) || !Number.isFinite(months) || p <= 0 || months <= 0) {
      return reply(`Usage: ${displayPrefix}loan 50000 8 24`);
    }
    const mr = annual / 100 / 12;
    const payment = mr === 0 ? p / months : (p * mr) / (1 - Math.pow(1 + mr, -months));
    const total = payment * months;
    return reply(buildCard({
      title: `🏦 ${toSansBold('LOAN PAYMENT')}`,
      body: [`Monthly: ${toSansBold(formatNum(payment, 2))}`, `Total Paid: ${formatNum(total, 2)}`, `Total Interest: ${formatNum(total - p, 2)}`],
    }));
  },
};
