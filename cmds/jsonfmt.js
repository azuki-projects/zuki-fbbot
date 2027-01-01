import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: {
    name: 'jsonfmt',
    aliases: ['prettyjson'],
    usage: 'jsonfmt <json>',
    role: 0,
    category: 'Utility',
    cooldown: 2,
    description: 'Validate and pretty-print JSON.',
  },
  async execute({ args, displayPrefix, reply }) {
    const raw = args.join(' ').trim();
    if (!raw) return reply(`Usage: ${displayPrefix}jsonfmt {"a":1,"b":2}`);
    try {
      const parsed = JSON.parse(raw);
      return reply(buildCard({ title: `${SYMBOLS.check} ${toSansBold('VALID JSON')}`, body: [JSON.stringify(parsed, null, 2).slice(0, 1500)] }));
    } catch (err) {
      return reply(`${SYMBOLS.cross} Invalid JSON: ${err.message}`);
    }
  },
};
