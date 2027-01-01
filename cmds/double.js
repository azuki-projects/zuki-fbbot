import { TEXT_TRANSFORMS } from '../utils/cmdHelpers.js';
import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: {
    name: 'double',
    aliases: ["dble"],
    usage: 'double <text>',
    role: 0,
    category: 'Text',
    cooldown: 2,
    description: 'Convert text to double-struck font.',
  },
  async execute({ args, displayPrefix, reply }) {
    const input = args.join(' ').trim();
    if (!input) return reply(`Usage: ${displayPrefix}double <text>`);
    try {
      const output = TEXT_TRANSFORMS['double'](input);
      return reply(buildCard({ title: `${SYMBOLS.spark} ${toSansBold('DOUBLE')}`, body: [output.slice(0, 1500)] }));
    } catch (err) {
      return reply(`${SYMBOLS.cross} ${err.message}`);
    }
  },
};
