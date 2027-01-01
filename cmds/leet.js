import { TEXT_TRANSFORMS } from '../utils/cmdHelpers.js';
import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: {
    name: 'leet',
    aliases: ["1337"],
    usage: 'leet <text>',
    role: 0,
    category: 'Text',
    cooldown: 2,
    description: 'Convert text into 1337 speak.',
  },
  async execute({ args, displayPrefix, reply }) {
    const input = args.join(' ').trim();
    if (!input) return reply(`Usage: ${displayPrefix}leet <text>`);
    try {
      const output = TEXT_TRANSFORMS['leet'](input);
      return reply(buildCard({ title: `${SYMBOLS.spark} ${toSansBold('LEET')}`, body: [output.slice(0, 1500)] }));
    } catch (err) {
      return reply(`${SYMBOLS.cross} ${err.message}`);
    }
  },
};
