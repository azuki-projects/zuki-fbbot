import { MOTIVATION } from '../data/extraContent.js';
import { pickRandom } from '../utils/cmdHelpers.js';
import { buildCard } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: {
    name: 'motivate',
    aliases: ["pep"],
    usage: 'motivate',
    role: 0,
    category: 'Fun',
    cooldown: 3,
    description: 'Send a quick motivational boost.',
  },
  async execute({ reply }) {
    return reply(buildCard({ title: `🔥 ${toSansBold('MOTIVATION')}`, body: [pickRandom(MOTIVATION)] }));
  },
};
