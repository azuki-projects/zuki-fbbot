import { TEXT_TRANSFORMS } from '../utils/cmdHelpers.js';
import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: {
    name: 'mock',
    aliases: ["spongebob"],
    usage: 'mock <text>',
    role: 0,
    category: 'Text',
    cooldown: 2,
    description: 'Convert text to alternating MoCkInG case.',
  },
  async execute({ args, displayPrefix, reply }) {
    const input = args.join(' ').trim();
    if (!input) return reply(`Usage: ${displayPrefix}mock <text>`);
    try {
      const output = TEXT_TRANSFORMS['mock'](input);
      return reply(buildCard({ title: `${SYMBOLS.spark} ${toSansBold('MOCK')}`, body: [output.slice(0, 1500)] }));
    } catch (err) {
      return reply(`${SYMBOLS.cross} ${err.message}`);
    }
  },
};
