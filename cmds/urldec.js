import { TEXT_TRANSFORMS } from '../utils/cmdHelpers.js';
import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: {
    name: 'urldec',
    aliases: ["urldecode"],
    usage: 'urldec <encoded>',
    role: 0,
    category: 'Dev',
    cooldown: 2,
    description: 'URL-decode a string.',
  },
  async execute({ args, displayPrefix, reply }) {
    const input = args.join(' ').trim();
    if (!input) return reply(`Usage: ${displayPrefix}urldec <encoded>`);
    try {
      return reply(buildCard({ title: `💻 ${toSansBold('URLDEC')}`, body: [TEXT_TRANSFORMS['urldec'](input)] }));
    } catch (err) {
      return reply(`${SYMBOLS.cross} ${err.message}`);
    }
  },
};
