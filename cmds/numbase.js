import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'numbase', aliases: ['baseconv'], usage: 'numbase <value> <fromBase> <toBase>', role: 0, category: 'Math', cooldown: 2, description: 'Convert numbers between bases 2 through 36.' },
  async execute({ args, displayPrefix, reply }) {
    const val = args[0];
    const from = parseInt(args[1], 10);
    const to = parseInt(args[2], 10);
    if (!val || !(from >= 2 && from <= 36) || !(to >= 2 && to <= 36)) return reply(`Usage: ${displayPrefix}numbase FF 16 2`);
    const parsed = parseInt(val, from);
    if (!Number.isFinite(parsed)) return reply(`${SYMBOLS.cross} Invalid base-${from} value.`);
    return reply(buildCard({ title: `${toSansBold('BASE CONVERTER')}`, body: [`${val} (base ${from}) → ${toSansBold(parsed.toString(to).toUpperCase())} (base ${to})`] }));
  },
};
