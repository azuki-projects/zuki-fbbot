import { TEXT_TRANSFORMS } from '../utils/cmdHelpers.js';
import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: {
    name: 'sansbold',
    aliases: ["sbold"],
    usage: 'sansbold <text>',
    role: 0,
    category: 'Text',
    cooldown: 2,
    description: 'Convert text to sans-serif bold font.',
  },
  async execute({ args, displayPrefix, reply }) {
    const input = args.join(' ').trim();
    if (!input) return reply(`Usage: ${displayPrefix}sansbold <text>`);
    try {
      const output = TEXT_TRANSFORMS['sansbold'](input);
      return reply(buildCard({ title: `${SYMBOLS.spark} ${toSansBold('SANSBOLD')}`, body: [output.slice(0, 1500)] }));
    } catch (err) {
      return reply(`${SYMBOLS.cross} ${err.message}`);
    }
  },
};
