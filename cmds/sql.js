import { SQL_CHEATSHEET } from '../data/extraContent.js';
import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'sql', aliases: ['sqlref'], usage: 'sql <keyword>', role: 0, category: 'Dev', cooldown: 2, description: 'Quick SQL query snippet reference.' },
  async execute({ args, reply }) {
    const k = (args[0] || '').toLowerCase().trim();
    if (!k || !SQL_CHEATSHEET[k]) return reply(`${SYMBOLS.info} Available: ${Object.keys(SQL_CHEATSHEET).join(', ')}`);
    return reply(buildCard({ title: `🗄 ${toSansBold('SQL ' + k.toUpperCase())}`, body: [SQL_CHEATSHEET[k]] }));
  },
};
