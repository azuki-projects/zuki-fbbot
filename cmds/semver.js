import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'semver', aliases: ['cmpver'], usage: 'semver <v1> <v2>', role: 0, category: 'Dev', cooldown: 2, description: 'Compare two semantic version numbers.' },
  async execute({ args, displayPrefix, reply }) {
    const parse = (s) => String(s || '').replace(/^v/i, '').split('.').map(Number);
    const a = parse(args[0]);
    const b = parse(args[1]);
    if (a.length < 2 || b.length < 2 || [...a, ...b].some((n) => !Number.isFinite(n))) return reply(`Usage: ${displayPrefix}semver 1.2.0 1.10.0`);
    let cmp = 0;
    for (let i = 0; i < Math.max(a.length, b.length); i += 1) {
      const diff = (a[i] || 0) - (b[i] || 0);
      if (diff !== 0) { cmp = diff > 0 ? 1 : -1; break; }
    }
    const text = cmp === 0 ? 'Equal versions.' : cmp > 0 ? `${args[0]} is newer than ${args[1]}.` : `${args[1]} is newer than ${args[0]}.`;
    return reply(buildCard({ title: `${SYMBOLS.info} ${toSansBold('SEMVER COMPARE')}`, body: [text] }));
  },
};
