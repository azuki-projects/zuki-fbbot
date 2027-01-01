import { TEXT_TRANSFORMS } from '../utils/cmdHelpers.js';
import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: {
    name: 'unbinary',
    aliases: ["frombin"],
    usage: 'unbinary <binary>',
    role: 0,
    category: 'Text',
    cooldown: 2,
    description: 'Convert 8-bit binary back to text.',
  },
  async execute({ args, displayPrefix, reply }) {
    const input = args.join(' ').trim();
    if (!input) return reply(`Usage: ${displayPrefix}unbinary <binary>`);
    try {
      const output = TEXT_TRANSFORMS['unbinary'](input);
      return reply(buildCard({ title: `${SYMBOLS.spark} ${toSansBold('UNBINARY')}`, body: [output.slice(0, 1500)] }));
    } catch (err) {
      return reply(`${SYMBOLS.cross} ${err.message}`);
    }
  },
};
