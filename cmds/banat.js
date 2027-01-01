import { BANAT_LINES } from '../data/extraContent.js';
import { pickRandom } from '../utils/cmdHelpers.js';
import { buildCard } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: {
    name: 'banat',
    aliases: ["kilig"],
    usage: 'banat',
    role: 0,
    category: 'Fun',
    cooldown: 3,
    description: 'Drop a playful Tagalog/Taglish banat line.',
  },
  async execute({ reply }) {
    return reply(buildCard({ title: `😉 ${toSansBold('BANAT LINE')}`, body: [pickRandom(BANAT_LINES)] }));
  },
};
