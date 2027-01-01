import { TRUTHS, DARES } from '../data/extraContent.js';
import { pickRandom } from '../utils/cmdHelpers.js';
import { buildCard } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'tod', aliases: ['truthordare'], usage: 'tod', role: 0, category: 'Fun', cooldown: 3, description: 'Randomly deal a Truth or Dare.' },
  async execute({ reply }) {
    const isTruth = Math.random() < 0.5;
    return reply(buildCard({ title: `🎲 ${toSansBold(isTruth ? 'TRUTH' : 'DARE')}`, body: [pickRandom(isTruth ? TRUTHS : DARES)] }));
  },
};
