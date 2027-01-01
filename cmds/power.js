import { formatNum } from '../utils/cmdHelpers.js';
import { buildCard } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'power', aliases: ['pow'], usage: 'power <base> <exponent>', role: 0, category: 'Math', cooldown: 2, description: 'Raise a base number to an exponent.' },
  async execute({ args, displayPrefix, reply }) {
    const b = Number(args[0]);
    const e = Number(args[1]);
    if (!Number.isFinite(b) || !Number.isFinite(e)) return reply(`Usage: ${displayPrefix}power 2 10`);
    const res = Math.pow(b, e);
    return reply(buildCard({ title: `${toSansBold('POWER')}`, body: [`${b}^${e} = ${toSansBold(formatNum(res))}`] }));
  },
};
