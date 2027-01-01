import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'dicepool', aliases: ['rpgroll'], usage: 'dicepool <NdS[+M]>', role: 0, category: 'Math', cooldown: 2, description: 'Roll RPG dice notation such as 2d6+3 or 4d20.' },
  async execute({ args, displayPrefix, reply }) {
    const raw = (args[0] || '1d20').toLowerCase().trim();
    const m = raw.match(/^(\d{1,2})d(\d{1,4})([+-]\d{1,5})?$/);
    if (!m) return reply(`Usage: ${displayPrefix}dicepool 2d6+3`);
    const count = Math.min(Math.max(parseInt(m[1], 10), 1), 30);
    const sides = Math.min(Math.max(parseInt(m[2], 10), 2), 1000);
    const mod = parseInt(m[3] || '0', 10);
    const rolls = Array.from({ length: count }, () => 1 + Math.floor(Math.random() * sides));
    const sum = rolls.reduce((a, b) => a + b, 0) + mod;
    return reply(buildCard({ title: `${SYMBOLS.dice} ${toSansBold(raw.toUpperCase())}`, body: [`Rolls: [${rolls.join(', ')}]${mod ? ` ${mod > 0 ? '+' : ''}${mod}` : ''}`, `Total: ${toSansBold(String(sum))}`] }));
  },
};
