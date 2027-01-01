import { TEXT_TRANSFORMS } from '../utils/cmdHelpers.js';
import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: {
    name: 'reverse',
    aliases: ["rev"],
    usage: 'reverse <text>',
    role: 0,
    category: 'Text',
    cooldown: 2,
    description: 'Reverse the characters in text.',
  },
  async execute({ args, displayPrefix, reply }) {
    const input = args.join(' ').trim();
    if (!input) return reply(`Usage: ${displayPrefix}reverse <text>`);
    try {
      const output = TEXT_TRANSFORMS['reverse'](input);
      return reply(buildCard({ title: `${SYMBOLS.spark} ${toSansBold('REVERSE')}`, body: [output.slice(0, 1500)] }));
    } catch (err) {
      return reply(`${SYMBOLS.cross} ${err.message}`);
    }
  },
};
