import { TEXT_TRANSFORMS } from '../utils/cmdHelpers.js';
import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: {
    name: 'clap',
    aliases: ["clapback"],
    usage: 'clap <text>',
    role: 0,
    category: 'Text',
    cooldown: 2,
    description: 'Insert clap emojis between every word.',
  },
  async execute({ args, displayPrefix, reply }) {
    const input = args.join(' ').trim();
    if (!input) return reply(`Usage: ${displayPrefix}clap <text>`);
    try {
      const output = TEXT_TRANSFORMS['clap'](input);
      return reply(buildCard({ title: `${SYMBOLS.spark} ${toSansBold('CLAP')}`, body: [output.slice(0, 1500)] }));
    } catch (err) {
      return reply(`${SYMBOLS.cross} ${err.message}`);
    }
  },
};
