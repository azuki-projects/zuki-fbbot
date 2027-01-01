import { DARES } from '../data/extraContent.js';
import { pickRandom } from '../utils/cmdHelpers.js';
import { buildCard } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: {
    name: 'dare',
    aliases: ["dareq"],
    usage: 'dare',
    role: 0,
    category: 'Fun',
    cooldown: 3,
    description: 'Draw a safe Dare challenge.',
  },
  async execute({ reply }) {
    return reply(buildCard({ title: `⚡ ${toSansBold('DARE')}`, body: [pickRandom(DARES)] }));
  },
};
