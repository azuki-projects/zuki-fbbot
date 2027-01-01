import { SHOWER_THOUGHTS } from '../data/extraContent.js';
import { pickRandom } from '../utils/cmdHelpers.js';
import { buildCard } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: {
    name: 'shower',
    aliases: ["sthought"],
    usage: 'shower',
    role: 0,
    category: 'Fun',
    cooldown: 3,
    description: 'Share a random shower thought.',
  },
  async execute({ reply }) {
    return reply(buildCard({ title: `🚿 ${toSansBold('SHOWER THOUGHT')}`, body: [pickRandom(SHOWER_THOUGHTS)] }));
  },
};
