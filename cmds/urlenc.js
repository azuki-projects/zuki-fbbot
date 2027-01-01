import { TEXT_TRANSFORMS } from '../utils/cmdHelpers.js';
import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: {
    name: 'urlenc',
    aliases: ["urlencode"],
    usage: 'urlenc <text>',
    role: 0,
    category: 'Dev',
    cooldown: 2,
    description: 'URL-encode a string.',
  },
  async execute({ args, displayPrefix, reply }) {
    const input = args.join(' ').trim();
    if (!input) return reply(`Usage: ${displayPrefix}urlenc <text>`);
    try {
      return reply(buildCard({ title: `💻 ${toSansBold('URLENC')}`, body: [TEXT_TRANSFORMS['urlenc'](input)] }));
    } catch (err) {
      return reply(`${SYMBOLS.cross} ${err.message}`);
    }
  },
};
