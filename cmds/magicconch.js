import { MAGIC_CONCH } from '../data/extraContent.js';
import { pickRandom } from '../utils/cmdHelpers.js';
import { buildCard } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: {
    name: 'magicconch',
    aliases: ["conch"],
    usage: 'magicconch',
    role: 0,
    category: 'Fun',
    cooldown: 3,
    description: 'Ask the Magic Conch Shell for wisdom.',
  },
  async execute({ reply }) {
    return reply(buildCard({ title: `🐚 ${toSansBold('MAGIC CONCH')}`, body: [pickRandom(MAGIC_CONCH)] }));
  },
};
