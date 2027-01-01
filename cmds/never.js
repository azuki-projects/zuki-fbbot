import { NEVER_HAVE_I } from '../data/extraContent.js';
import { pickRandom } from '../utils/cmdHelpers.js';
import { buildCard } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: {
    name: 'never',
    aliases: ["nhie"],
    usage: 'never',
    role: 0,
    category: 'Fun',
    cooldown: 3,
    description: 'Draw a Never Have I Ever prompt.',
  },
  async execute({ reply }) {
    return reply(buildCard({ title: `🙈 ${toSansBold('NEVER HAVE I EVER')}`, body: [pickRandom(NEVER_HAVE_I)] }));
  },
};
