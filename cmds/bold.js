import { TEXT_TRANSFORMS } from '../utils/cmdHelpers.js';
import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: {
    name: 'bold',
    aliases: ["txtbold"],
    usage: 'bold <text>',
    role: 0,
    category: 'Text',
    cooldown: 2,
    description: 'Convert text to Unicode bold font.',
  },
  async execute({ args, displayPrefix, reply }) {
    const input = args.join(' ').trim();
    if (!input) return reply(`Usage: ${displayPrefix}bold <text>`);
    try {
      const output = TEXT_TRANSFORMS['bold'](input);
      return reply(buildCard({ title: `${SYMBOLS.spark} ${toSansBold('BOLD')}`, body: [output.slice(0, 1500)] }));
    } catch (err) {
      return reply(`${SYMBOLS.cross} ${err.message}`);
    }
  },
};
