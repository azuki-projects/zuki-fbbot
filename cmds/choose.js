import { buildCard, ARROWS, SYMBOLS } from '../utils/symbols.js';
import { toSansBold, toSmallCaps } from '../utils/fonts.js';

export default {
  meta: {
    name: 'choose',
    aliases: ['pick', 'decide'],
    usage: 'choose <option1 | option2 | option3>',
    role: 0,
    category: 'Fun',
    cooldown: 2,
    description: 'Picks a random choice from a list separated by "|" or "or".',
  },
  async execute({ args, displayPrefix, reply }) {
    const raw = args.join(' ').trim();
    if (!raw) {
      return reply(`Usage: ${displayPrefix}choose option1 | option2 | option3`);
    }

    let options = raw.includes('|')
      ? raw.split('|')
      : raw.includes(',')
        ? raw.split(',')
        : raw.split(/\s+or\s+/i);

    options = options.map((item) => item.trim()).filter(Boolean);
    if (options.length < 2) {
      return reply(`${SYMBOLS.warn} Give at least 2 options separated by "|" (example: ${displayPrefix}choose coffee | tea).`);
    }

    const picked = options[Math.floor(Math.random() * options.length)];
    return reply(
      buildCard({
        title: `${SYMBOLS.spark} ${toSansBold('RANDOM PICK')}`,
        body: [
          `${toSmallCaps('options')}: ${options.join(` ${SYMBOLS.smallDot} `)}`,
          `${toSmallCaps('chosen')} ${ARROWS.rightThin} ${SYMBOLS.check} ${toSansBold(picked)}`,
        ],
      })
    );
  },
};
