import { PICKUP_LINES } from '../data/extraContent.js';
import { pickRandom } from '../utils/cmdHelpers.js';
import { buildCard } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: {
    name: 'pickup',
    aliases: ["rizz"],
    usage: 'pickup',
    role: 0,
    category: 'Fun',
    cooldown: 3,
    description: 'Send a cheesy or smooth pickup line.',
  },
  async execute({ reply }) {
    return reply(buildCard({ title: `💘 ${toSansBold('PICKUP LINE')}`, body: [pickRandom(PICKUP_LINES)] }));
  },
};
