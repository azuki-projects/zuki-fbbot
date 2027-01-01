import { AFFIRMATIONS } from '../data/extraContent.js';
import { pickRandom } from '../utils/cmdHelpers.js';
import { buildCard } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'affirm', aliases: ['affirmation'], usage: 'affirm', role: 0, category: 'Lifestyle', cooldown: 2, description: 'Get a positive daily affirmation.' },
  async execute({ reply }) {
    return reply(buildCard({ title: `💛 ${toSansBold('AFFIRMATION')}`, body: [pickRandom(AFFIRMATIONS)] }));
  },
};
