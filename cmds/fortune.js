import { FORTUNES } from '../data/extraContent.js';
import { pickRandom } from '../utils/cmdHelpers.js';
import { buildCard } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'fortune', aliases: ['cookie'], usage: 'fortune', role: 0, category: 'Fun', cooldown: 3, description: 'Crack open a fortune cookie with lucky numbers.' },
  async execute({ reply }) {
    const nums = new Set();
    while (nums.size < 6) nums.add(1 + Math.floor(Math.random() * 58));
    return reply(buildCard({ title: `🥠 ${toSansBold('FORTUNE COOKIE')}`, body: [pickRandom(FORTUNES), `Lucky numbers: ${[...nums].join(' · ')}`] }));
  },
};
