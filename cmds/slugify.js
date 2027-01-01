import { TEXT_TRANSFORMS } from '../utils/cmdHelpers.js';
import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: {
    name: 'slugify',
    aliases: ['slug'],
    usage: 'slugify <title>',
    role: 0,
    category: 'Utility',
    cooldown: 2,
    description: 'Turn any title into a clean URL slug.',
  },
  async execute({ args, displayPrefix, reply }) {
    const input = args.join(' ').trim();
    if (!input) return reply(`Usage: ${displayPrefix}slugify My Awesome Title!`);
    return reply(buildCard({ title: `${SYMBOLS.spark} ${toSansBold('SLUG')}`, body: [TEXT_TRANSFORMS.slugify(input)] }));
  },
};
