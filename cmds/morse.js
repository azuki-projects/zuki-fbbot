import { TEXT_TRANSFORMS } from '../utils/cmdHelpers.js';
import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: {
    name: 'morse',
    aliases: ["tomorse"],
    usage: 'morse <text>',
    role: 0,
    category: 'Text',
    cooldown: 2,
    description: 'Encode text into Morse code.',
  },
  async execute({ args, displayPrefix, reply }) {
    const input = args.join(' ').trim();
    if (!input) return reply(`Usage: ${displayPrefix}morse <text>`);
    try {
      const output = TEXT_TRANSFORMS['morse'](input);
      return reply(buildCard({ title: `${SYMBOLS.spark} ${toSansBold('MORSE')}`, body: [output.slice(0, 1500)] }));
    } catch (err) {
      return reply(`${SYMBOLS.cross} ${err.message}`);
    }
  },
};
