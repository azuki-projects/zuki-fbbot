import { TEXT_TRANSFORMS } from '../utils/cmdHelpers.js';
import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: {
    name: 'base64dec',
    aliases: ["b64dec"],
    usage: 'base64dec <base64>',
    role: 0,
    category: 'Text',
    cooldown: 2,
    description: 'Decode Base64 back into plain text.',
  },
  async execute({ args, displayPrefix, reply }) {
    const input = args.join(' ').trim();
    if (!input) return reply(`Usage: ${displayPrefix}base64dec <base64>`);
    try {
      const output = TEXT_TRANSFORMS['base64dec'](input);
      return reply(buildCard({ title: `${SYMBOLS.spark} ${toSansBold('BASE64DEC')}`, body: [output.slice(0, 1500)] }));
    } catch (err) {
      return reply(`${SYMBOLS.cross} ${err.message}`);
    }
  },
};
