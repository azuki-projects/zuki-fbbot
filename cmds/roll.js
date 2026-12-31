import { buildCard, ARROWS, SYMBOLS } from '../utils/symbols.js';
import { toSansBold, toSmallCaps } from '../utils/fonts.js';

export default {
  meta: {
    name: 'roll',
    aliases: ['rng', 'rand'],
    usage: 'roll [max | min max]',
    role: 0,
    category: 'Fun',
    cooldown: 2,
    description: 'Generates a random number between 1 and max (or between min and max).',
  },
  async execute({ args, reply }) {
    let min = 1;
    let max = 100;

    if (args.length === 1 && /^\d+$/.test(args[0])) {
      max = Math.max(1, Math.min(1_000_000_000, Number(args[0])));
    } else if (args.length >= 2 && /^-?\d+$/.test(args[0]) && /^-?\d+$/.test(args[1])) {
      min = Number(args[0]);
      max = Number(args[1]);
      if (min > max) [min, max] = [max, min];
      if (max - min > 1_000_000_000) max = min + 1_000_000_000;
    }

    const result = Math.floor(Math.random() * (max - min + 1)) + min;
    return reply(
      buildCard({
        title: `${SYMBOLS.dice} ${toSansBold('RANDOM ROLL')}`,
        body: [
          `${toSmallCaps('range')} ${ARROWS.rightThin} ${min} to ${max}`,
          `${toSmallCaps('result')} ${ARROWS.rightThin} ${toSansBold(String(result))}`,
        ],
      })
    );
  },
};
