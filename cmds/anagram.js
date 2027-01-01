import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: {
    name: 'anagram',
    aliases: ['isanagram'],
    usage: 'anagram <phrase1> | <phrase2>',
    role: 0,
    category: 'Utility',
    cooldown: 2,
    description: 'Check if two phrases are anagrams of each other.',
  },
  async execute({ args, displayPrefix, reply }) {
    const [a, b] = args.join(' ').split('|').map((s) => (s || '').trim());
    if (!a || !b) return reply(`Usage: ${displayPrefix}anagram listen | silent`);
    const norm = (s) => [...s.toLowerCase().replace(/[^a-z0-9]/g, '')].sort().join('');
    const yes = norm(a) === norm(b) && norm(a).length > 0;
    return reply(buildCard({
      title: `${yes ? SYMBOLS.check : SYMBOLS.cross} ${toSansBold('ANAGRAM CHECK')}`,
      body: [`"${a}" vs "${b}"`, yes ? 'Yes! Exact anagram.' : 'No, different letters.'],
    }));
  },
};
