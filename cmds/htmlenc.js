import { TEXT_TRANSFORMS } from '../utils/cmdHelpers.js';
import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: {
    name: 'htmlenc',
    aliases: ["escapehtml"],
    usage: 'htmlenc <html>',
    role: 0,
    category: 'Dev',
    cooldown: 2,
    description: 'Escape HTML special characters safely.',
  },
  async execute({ args, displayPrefix, reply }) {
    const input = args.join(' ').trim();
    if (!input) return reply(`Usage: ${displayPrefix}htmlenc <html>`);
    try {
      return reply(buildCard({ title: `💻 ${toSansBold('HTMLENC')}`, body: [TEXT_TRANSFORMS['htmlenc'](input)] }));
    } catch (err) {
      return reply(`${SYMBOLS.cross} ${err.message}`);
    }
  },
};
