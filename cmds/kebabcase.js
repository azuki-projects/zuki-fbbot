import { TEXT_TRANSFORMS } from '../utils/cmdHelpers.js';
import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: {
    name: 'kebabcase',
    aliases: ["kebab"],
    usage: 'kebabcase <text>',
    role: 0,
    category: 'Dev',
    cooldown: 2,
    description: 'Convert text to kebab-case.',
  },
  async execute({ args, displayPrefix, reply }) {
    const input = args.join(' ').trim();
    if (!input) return reply(`Usage: ${displayPrefix}kebabcase <text>`);
    try {
      return reply(buildCard({ title: `💻 ${toSansBold('KEBABCASE')}`, body: [TEXT_TRANSFORMS['kebabcase'](input)] }));
    } catch (err) {
      return reply(`${SYMBOLS.cross} ${err.message}`);
    }
  },
};
