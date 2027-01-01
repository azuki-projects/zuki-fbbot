import { formatNum } from '../utils/cmdHelpers.js';
import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: {
    name: 'discount',
    aliases: ['sale'],
    usage: 'discount <price> <percentOff>',
    role: 0,
    category: 'Utility',
    cooldown: 2,
    description: 'Calculate discounted final price and savings.',
  },
  async execute({ args, displayPrefix, reply }) {
    const price = Number(args[0]);
    const pct = Number(args[1]);
    if (!Number.isFinite(price) || !Number.isFinite(pct) || price < 0 || pct < 0 || pct > 100) {
      return reply(`Usage: ${displayPrefix}discount <price> <0-100>`);
    }
    const savings = price * (pct / 100);
    const finalPrice = price - savings;
    return reply(buildCard({
      title: `🏷 ${toSansBold('DISCOUNT')}`,
      body: [
        `Original: ${formatNum(price, 2)}`,
        `Discount: ${pct}% (-${formatNum(savings, 2)})`,
        `Final Price: ${toSansBold(formatNum(finalPrice, 2))}`,
      ],
    }));
  },
};
