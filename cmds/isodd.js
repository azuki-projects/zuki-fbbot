import { getDivisors } from '../utils/cmdHelpers.js';
import { buildCard } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'isodd', aliases: ['numinfo'], usage: 'isodd <integer>', role: 0, category: 'Math', cooldown: 2, description: 'Analyze parity, square/cube, and perfect number status.' },
  async execute({ args, displayPrefix, reply }) {
    const n = Math.floor(Number(args[0]));
    if (!Number.isFinite(n)) return reply(`Usage: ${displayPrefix}isodd 28`);
    const parity = Math.abs(n) % 2 === 0 ? 'Even' : 'Odd';
    const isSq = n >= 0 && Number.isInteger(Math.sqrt(n));
    const isCb = Number.isInteger(Math.cbrt(n));
    let perfect = false;
    if (n > 1 && n <= 1e7) {
      const sum = getDivisors(n).slice(0, -1).reduce((a, b) => a + b, 0);
      perfect = sum === n;
    }
    return reply(buildCard({
      title: `🔢 ${toSansBold('NUMBER ' + n)}`,
      body: [`Parity: ${parity}`, `Perfect Square: ${isSq ? 'Yes' : 'No'}`, `Perfect Cube: ${isCb ? 'Yes' : 'No'}`, `Perfect Number: ${perfect ? 'Yes' : 'No'}`],
    }));
  },
};
