import { TEXT_TRANSFORMS } from '../utils/cmdHelpers.js';
import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: {
    name: 'snakecase',
    aliases: ["snake"],
    usage: 'snakecase <text>',
    role: 0,
    category: 'Dev',
    cooldown: 2,
    description: 'Convert text to snake_case.',
  },
  async execute({ args, displayPrefix, reply }) {
    const input = args.join(' ').trim();
    if (!input) return reply(`Usage: ${displayPrefix}snakecase <text>`);
    try {
      return reply(buildCard({ title: `💻 ${toSansBold('SNAKECASE')}`, body: [TEXT_TRANSFORMS['snakecase'](input)] }));
    } catch (err) {
      return reply(`${SYMBOLS.cross} ${err.message}`);
    }
  },
};
