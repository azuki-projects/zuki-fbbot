import { getDivisors } from '../utils/cmdHelpers.js';
import { buildCard } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'factors', aliases: ['divisors'], usage: 'factors <integer>', role: 0, category: 'Math', cooldown: 2, description: 'List all divisors of an integer.' },
  async execute({ args, displayPrefix, reply }) {
    const n = Math.floor(Number(args[0]));
    if (!Number.isFinite(n) || n <= 0 || n > 1e8) return reply(`Usage: ${displayPrefix}factors <1-100000000>`);
    const list = getDivisors(n);
    return reply(buildCard({ title: `${toSansBold('FACTORS OF ' + n)} (${list.length})`, body: [list.slice(0, 60).join(', ')] }));
  },
};
