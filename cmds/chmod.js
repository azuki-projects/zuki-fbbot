import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'chmod', aliases: ['perms'], usage: 'chmod <octal e.g. 755>', role: 0, category: 'Dev', cooldown: 2, description: 'Convert octal chmod permissions to rwx format.' },
  async execute({ args, displayPrefix, reply }) {
    const oct = (args[0] || '').trim();
    if (!/^[0-7]{3}$/.test(oct)) return reply(`Usage: ${displayPrefix}chmod 755`);
    const sym = (d) => (d & 4 ? 'r' : '-') + (d & 2 ? 'w' : '-') + (d & 1 ? 'x' : '-');
    const [o, g, p] = [...oct].map(Number);
    return reply(buildCard({ title: `${SYMBOLS.lock} ${toSansBold('CHMOD ' + oct)}`, body: [`Symbolic: ${sym(o)}${sym(g)}${sym(p)}`, `Owner: ${sym(o)} · Group: ${sym(g)} · Public: ${sym(p)}`] }));
  },
};
