import { formatNum } from '../utils/cmdHelpers.js';
import { buildCard } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'sqrt', aliases: ['cbrt'], usage: 'sqrt <number>', role: 0, category: 'Math', cooldown: 2, description: 'Calculate square root and cube root.' },
  async execute({ args, displayPrefix, reply }) {
    const n = Number(args[0]);
    if (!Number.isFinite(n)) return reply(`Usage: ${displayPrefix}sqrt 144`);
    return reply(buildCard({ title: `√ ${toSansBold('ROOTS')}`, body: [`Square root: ${n >= 0 ? formatNum(Math.sqrt(n)) : 'Imaginary'}`, `Cube root: ${formatNum(Math.cbrt(n))}`] }));
  },
};
