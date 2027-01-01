import { TEXT_TRANSFORMS } from '../utils/cmdHelpers.js';
import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: {
    name: 'unmorse',
    aliases: ["frommorse"],
    usage: 'unmorse <morse code>',
    role: 0,
    category: 'Text',
    cooldown: 2,
    description: 'Decode Morse code back into text.',
  },
  async execute({ args, displayPrefix, reply }) {
    const input = args.join(' ').trim();
    if (!input) return reply(`Usage: ${displayPrefix}unmorse <morse code>`);
    try {
      const output = TEXT_TRANSFORMS['unmorse'](input);
      return reply(buildCard({ title: `${SYMBOLS.spark} ${toSansBold('UNMORSE')}`, body: [output.slice(0, 1500)] }));
    } catch (err) {
      return reply(`${SYMBOLS.cross} ${err.message}`);
    }
  },
};
