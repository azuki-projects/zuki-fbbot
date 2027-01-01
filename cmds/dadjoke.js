import { DAD_JOKES } from '../data/extraContent.js';
import { pickRandom } from '../utils/cmdHelpers.js';
import { buildCard } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: {
    name: 'dadjoke',
    aliases: ["dad"],
    usage: 'dadjoke',
    role: 0,
    category: 'Fun',
    cooldown: 3,
    description: 'Tell a cheesy dad joke.',
  },
  async execute({ reply }) {
    return reply(buildCard({ title: `🧔 ${toSansBold('DAD JOKE')}`, body: [pickRandom(DAD_JOKES)] }));
  },
};
