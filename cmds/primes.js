import { isPrimeNumber } from '../utils/cmdHelpers.js';
import { buildCard } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'primes', aliases: ['primelist'], usage: 'primes <max 2-500>', role: 0, category: 'Math', cooldown: 2, description: 'List prime numbers up to N (max 500).' },
  async execute({ args, displayPrefix, reply }) {
    const max = Math.min(Math.max(Math.floor(Number(args[0]) || 0), 2), 500);
    if (!args[0]) return reply(`Usage: ${displayPrefix}primes 100`);
    const out = [];
    for (let i = 2; i <= max; i += 1) if (isPrimeNumber(i)) out.push(i);
    return reply(buildCard({ title: `${toSansBold('PRIMES UP TO ' + max)} (${out.length})`, body: [out.join(', ')] }));
  },
};
