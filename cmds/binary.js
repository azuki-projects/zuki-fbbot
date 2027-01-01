import { TEXT_TRANSFORMS } from '../utils/cmdHelpers.js';
import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: {
    name: 'binary',
    aliases: ["tobin"],
    usage: 'binary <text>',
    role: 0,
    category: 'Text',
    cooldown: 2,
    description: 'Convert text into 8-bit binary.',
  },
  async execute({ args, displayPrefix, reply }) {
    const input = args.join(' ').trim();
    if (!input) return reply(`Usage: ${displayPrefix}binary <text>`);
    try {
      const output = TEXT_TRANSFORMS['binary'](input);
      return reply(buildCard({ title: `${SYMBOLS.spark} ${toSansBold('BINARY')}`, body: [output.slice(0, 1500)] }));
    } catch (err) {
      return reply(`${SYMBOLS.cross} ${err.message}`);
    }
  },
};
