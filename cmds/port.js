import { NETWORK_PORTS } from '../data/extraContent.js';
import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'port', aliases: ['netport'], usage: 'port <number>', role: 0, category: 'Dev', cooldown: 2, description: 'Look up a common TCP/UDP service port.' },
  async execute({ args, displayPrefix, reply }) {
    const p = (args[0] || '').trim();
    if (!p) return reply(`Usage: ${displayPrefix}port 443`);
    const desc = NETWORK_PORTS[p];
    if (!desc) return reply(`${SYMBOLS.info} Port ${p} not in quick reference. Known: ${Object.keys(NETWORK_PORTS).join(', ')}`);
    return reply(buildCard({ title: `🔌 ${toSansBold('PORT ' + p)}`, body: [desc] }));
  },
};
