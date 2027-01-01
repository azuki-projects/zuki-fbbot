import { buildCard } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'diffchars', aliases: ['strdiff'], usage: 'diffchars <text1> | <text2>', role: 0, category: 'Dev', cooldown: 2, description: 'Compare two strings and highlight position differences.' },
  async execute({ args, displayPrefix, reply }) {
    const [a, b] = args.join(' ').split('|').map((s) => (s || '').trim());
    if (!a || !b) return reply(`Usage: ${displayPrefix}diffchars hello | hallo`);
    const maxLen = Math.max(a.length, b.length);
    let diffs = 0;
    let firstDiff = -1;
    for (let i = 0; i < maxLen; i += 1) {
      if (a[i] !== b[i]) {
        diffs += 1;
        if (firstDiff === -1) firstDiff = i;
      }
    }
    return reply(buildCard({ title: `🔍 ${toSansBold('STRING DIFF')}`, body: [`Length: ${a.length} vs ${b.length}`, diffs === 0 ? 'Strings are identical.' : `${diffs} differing positions (first at index ${firstDiff}).`] }));
  },
};
