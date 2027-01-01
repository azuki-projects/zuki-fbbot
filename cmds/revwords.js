import { TEXT_TRANSFORMS } from '../utils/cmdHelpers.js';
import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: {
    name: 'revwords',
    aliases: ["rwords"],
    usage: 'revwords <text>',
    role: 0,
    category: 'Text',
    cooldown: 2,
    description: 'Reverse the order of words in text.',
  },
  async execute({ args, displayPrefix, reply }) {
    const input = args.join(' ').trim();
    if (!input) return reply(`Usage: ${displayPrefix}revwords <text>`);
    try {
      const output = TEXT_TRANSFORMS['revwords'](input);
      return reply(buildCard({ title: `${SYMBOLS.spark} ${toSansBold('REVWORDS')}`, body: [output.slice(0, 1500)] }));
    } catch (err) {
      return reply(`${SYMBOLS.cross} ${err.message}`);
    }
  },
};
