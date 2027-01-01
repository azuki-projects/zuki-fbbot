import { buildCard } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'lorem', aliases: ['lipsum'], usage: 'lorem [words 5-80]', role: 0, category: 'Dev', cooldown: 2, description: 'Generate placeholder lorem ipsum words.' },
  async execute({ args, reply }) {
    const pool = 'lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua enim ad minim veniam quis nostrud exercitation ullamco laboris'.split(' ');
    const count = Math.min(Math.max(parseInt(args[0], 10) || 24, 5), 80);
    const out = Array.from({ length: count }, (_, i) => pool[i % pool.length]).join(' ');
    return reply(buildCard({ title: `📄 ${toSansBold('LOREM IPSUM')}`, body: [out[0].toUpperCase() + out.slice(1) + '.'] }));
  },
};
