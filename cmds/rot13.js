import { TEXT_TRANSFORMS } from '../utils/cmdHelpers.js';
import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: {
    name: 'rot13',
    aliases: ["rot"],
    usage: 'rot13 <text>',
    role: 0,
    category: 'Text',
    cooldown: 2,
    description: 'Encode or decode text using ROT13 cipher.',
  },
  async execute({ args, displayPrefix, reply }) {
    const input = args.join(' ').trim();
    if (!input) return reply(`Usage: ${displayPrefix}rot13 <text>`);
    try {
      const output = TEXT_TRANSFORMS['rot13'](input);
      return reply(buildCard({ title: `${SYMBOLS.spark} ${toSansBold('ROT13')}`, body: [output.slice(0, 1500)] }));
    } catch (err) {
      return reply(`${SYMBOLS.cross} ${err.message}`);
    }
  },
};
