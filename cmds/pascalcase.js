import { TEXT_TRANSFORMS } from '../utils/cmdHelpers.js';
import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: {
    name: 'pascalcase',
    aliases: ["pascal"],
    usage: 'pascalcase <text>',
    role: 0,
    category: 'Dev',
    cooldown: 2,
    description: 'Convert text to PascalCase.',
  },
  async execute({ args, displayPrefix, reply }) {
    const input = args.join(' ').trim();
    if (!input) return reply(`Usage: ${displayPrefix}pascalcase <text>`);
    try {
      return reply(buildCard({ title: `💻 ${toSansBold('PASCALCASE')}`, body: [TEXT_TRANSFORMS['pascalcase'](input)] }));
    } catch (err) {
      return reply(`${SYMBOLS.cross} ${err.message}`);
    }
  },
};
