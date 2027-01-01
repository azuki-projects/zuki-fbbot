import { GIT_CHEATSHEET } from '../data/extraContent.js';
import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'git', aliases: ['githelp'], usage: 'git <command>', role: 0, category: 'Dev', cooldown: 2, description: 'Quick Git command cheat-sheet lookup.' },
  async execute({ args, reply }) {
    const k = (args[0] || '').toLowerCase().trim();
    if (!k || !GIT_CHEATSHEET[k]) return reply(`${SYMBOLS.info} Available: ${Object.keys(GIT_CHEATSHEET).join(', ')}`);
    return reply(buildCard({ title: `🌿 ${toSansBold('GIT ' + k.toUpperCase())}`, body: [GIT_CHEATSHEET[k]] }));
  },
};
