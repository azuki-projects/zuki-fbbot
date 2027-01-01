import { HUGOT_LINES } from '../data/extraContent.js';
import { pickRandom } from '../utils/cmdHelpers.js';
import { buildCard } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: {
    name: 'hugot',
    aliases: ["feels"],
    usage: 'hugot',
    role: 0,
    category: 'Fun',
    cooldown: 3,
    description: 'Drop a classic Tagalog/Taglish hugot line.',
  },
  async execute({ reply }) {
    return reply(buildCard({ title: `💔 ${toSansBold('HUGOT LINE')}`, body: [pickRandom(HUGOT_LINES)] }));
  },
};
