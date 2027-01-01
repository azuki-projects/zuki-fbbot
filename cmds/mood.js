import { MOODS } from '../data/extraContent.js';
import { pickRandom } from '../utils/cmdHelpers.js';
import { buildCard } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: {
    name: 'mood',
    aliases: ["vibe"],
    usage: 'mood',
    role: 0,
    category: 'Fun',
    cooldown: 3,
    description: 'Check your current vibe/mood.',
  },
  async execute({ reply }) {
    return reply(buildCard({ title: `🎭 ${toSansBold('MOOD CHECK')}`, body: [pickRandom(MOODS)] }));
  },
};
