import { TEXT_TRANSFORMS } from '../utils/cmdHelpers.js';
import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: {
    name: 'base64enc',
    aliases: ["b64enc"],
    usage: 'base64enc <text>',
    role: 0,
    category: 'Text',
    cooldown: 2,
    description: 'Encode text into Base64.',
  },
  async execute({ args, displayPrefix, reply }) {
    const input = args.join(' ').trim();
    if (!input) return reply(`Usage: ${displayPrefix}base64enc <text>`);
    try {
      const output = TEXT_TRANSFORMS['base64enc'](input);
      return reply(buildCard({ title: `${SYMBOLS.spark} ${toSansBold('BASE64ENC')}`, body: [output.slice(0, 1500)] }));
    } catch (err) {
      return reply(`${SYMBOLS.cross} ${err.message}`);
    }
  },
};
