import { TEXT_TRANSFORMS } from '../utils/cmdHelpers.js';
import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: {
    name: 'lowercase',
    aliases: ["lower"],
    usage: 'lowercase <text>',
    role: 0,
    category: 'Text',
    cooldown: 2,
    description: 'Convert text to lowercase.',
  },
  async execute({ args, displayPrefix, reply }) {
    const input = args.join(' ').trim();
    if (!input) return reply(`Usage: ${displayPrefix}lowercase <text>`);
    try {
      const output = TEXT_TRANSFORMS['lowercase'](input);
      return reply(buildCard({ title: `${SYMBOLS.spark} ${toSansBold('LOWERCASE')}`, body: [output.slice(0, 1500)] }));
    } catch (err) {
      return reply(`${SYMBOLS.cross} ${err.message}`);
    }
  },
};
