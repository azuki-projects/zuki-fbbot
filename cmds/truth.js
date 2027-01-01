import { TRUTHS } from '../data/extraContent.js';
import { pickRandom } from '../utils/cmdHelpers.js';
import { buildCard } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: {
    name: 'truth',
    aliases: ["truthq"],
    usage: 'truth',
    role: 0,
    category: 'Fun',
    cooldown: 3,
    description: 'Draw a Truth question for group games.',
  },
  async execute({ reply }) {
    return reply(buildCard({ title: `👀 ${toSansBold('TRUTH')}`, body: [pickRandom(TRUTHS)] }));
  },
};
