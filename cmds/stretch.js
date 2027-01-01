import { STRETCHES } from '../data/extraContent.js';
import { pickRandom } from '../utils/cmdHelpers.js';
import { buildCard } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'stretch', aliases: ['break'], usage: 'stretch', role: 0, category: 'Lifestyle', cooldown: 2, description: 'Get a quick desk stretch break prompt.' },
  async execute({ reply }) {
    return reply(buildCard({ title: `🧘 ${toSansBold('STRETCH BREAK')}`, body: [pickRandom(STRETCHES)] }));
  },
};
