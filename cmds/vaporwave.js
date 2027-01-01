import { TEXT_TRANSFORMS } from '../utils/cmdHelpers.js';
import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: {
    name: 'vaporwave',
    aliases: ["vwave","wide"],
    usage: 'vaporwave <text>',
    role: 0,
    category: 'Text',
    cooldown: 2,
    description: 'Convert text to fullwidth aesthetic style.',
  },
  async execute({ args, displayPrefix, reply }) {
    const input = args.join(' ').trim();
    if (!input) return reply(`Usage: ${displayPrefix}vaporwave <text>`);
    try {
      const output = TEXT_TRANSFORMS['vaporwave'](input);
      return reply(buildCard({ title: `${SYMBOLS.spark} ${toSansBold('VAPORWAVE')}`, body: [output.slice(0, 1500)] }));
    } catch (err) {
      return reply(`${SYMBOLS.cross} ${err.message}`);
    }
  },
};
