import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: {
    name: 'palindrome',
    aliases: ['ispal'],
    usage: 'palindrome <text>',
    role: 0,
    category: 'Utility',
    cooldown: 2,
    description: 'Check if a word or phrase reads the same backwards.',
  },
  async execute({ args, displayPrefix, reply }) {
    const raw = args.join(' ').trim();
    if (!raw) return reply(`Usage: ${displayPrefix}palindrome <text>`);
    const clean = raw.toLowerCase().replace(/[^a-z0-9]/g, '');
    const rev = [...clean].reverse().join('');
    const yes = clean.length > 0 && clean === rev;
    return reply(buildCard({
      title: `${yes ? SYMBOLS.check : SYMBOLS.cross} ${toSansBold('PALINDROME CHECK')}`,
      body: [`Input: "${raw}"`, yes ? 'Yes! It is a palindrome.' : 'No, it is not a palindrome.'],
    }));
  },
};
