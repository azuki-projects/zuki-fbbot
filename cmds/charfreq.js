import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: {
    name: 'charfreq',
    aliases: ['letterfreq'],
    usage: 'charfreq <text>',
    role: 0,
    category: 'Utility',
    cooldown: 2,
    description: 'Show top character frequencies in text.',
  },
  async execute({ args, displayPrefix, reply }) {
    const text = args.join(' ').toLowerCase().replace(/\s+/g, '');
    if (!text) return reply(`Usage: ${displayPrefix}charfreq <text>`);
    const counts = new Map();
    for (const ch of text) counts.set(ch, (counts.get(ch) || 0) + 1);
    const top = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);
    return reply(buildCard({
      title: `📊 ${toSansBold('CHARACTER FREQUENCY')}`,
      body: top.map(([ch, n]) => `'${ch}' → ${n} (${Math.round((n / text.length) * 100)}%)`),
    }));
  },
};
