import { TEXT_TRANSFORMS } from '../utils/cmdHelpers.js';
import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: {
    name: 'camelcase',
    aliases: ["camel"],
    usage: 'camelcase <text>',
    role: 0,
    category: 'Dev',
    cooldown: 2,
    description: 'Convert text to camelCase.',
  },
  async execute({ args, displayPrefix, reply }) {
    const input = args.join(' ').trim();
    if (!input) return reply(`Usage: ${displayPrefix}camelcase <text>`);
    try {
      return reply(buildCard({ title: `💻 ${toSansBold('CAMELCASE')}`, body: [TEXT_TRANSFORMS['camelcase'](input)] }));
    } catch (err) {
      return reply(`${SYMBOLS.cross} ${err.message}`);
    }
  },
};
