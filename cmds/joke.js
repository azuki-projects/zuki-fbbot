import { JOKES } from '../data/extraContent.js';
import { pickRandom } from '../utils/cmdHelpers.js';
import { buildCard } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: {
    name: 'joke',
    aliases: ["jk"],
    usage: 'joke',
    role: 0,
    category: 'Fun',
    cooldown: 3,
    description: 'Tell a random clean joke.',
  },
  async execute({ reply }) {
    return reply(buildCard({ title: `😂 ${toSansBold('RANDOM JOKE')}`, body: [pickRandom(JOKES)] }));
  },
};
