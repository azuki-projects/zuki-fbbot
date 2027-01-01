import { isPrimeNumber, getDivisors } from '../utils/cmdHelpers.js';
import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'prime', aliases: ['isprime'], usage: 'prime <integer>', role: 0, category: 'Math', cooldown: 2, description: 'Check whether an integer is prime.' },
  async execute({ args, displayPrefix, reply }) {
    const n = Math.floor(Number(args[0]));
    if (!Number.isFinite(n)) return reply(`Usage: ${displayPrefix}prime 97`);
    const yes = isPrimeNumber(n);
    const body = [yes ? `${SYMBOLS.check} ${n} is a PRIME number.` : `${SYMBOLS.cross} ${n} is NOT prime.`];
    if (!yes && n > 1 && n <= 1e7) body.push(`Divisors: ${getDivisors(n).slice(0, 12).join(', ')}`);
    return reply(buildCard({ title: `${toSansBold('PRIME CHECK')}`, body }));
  },
};
