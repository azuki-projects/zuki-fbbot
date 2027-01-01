import { buildCard } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'breathe', aliases: ['calm'], usage: 'breathe [box|478]', role: 0, category: 'Lifestyle', cooldown: 2, description: 'Quick guided breathing card for stress relief.' },
  async execute({ args, reply }) {
    const mode = (args[0] || '478').toLowerCase();
    const lines = mode === 'box'
      ? ['Inhale gently — 4 seconds', 'Hold — 4 seconds', 'Exhale slowly — 4 seconds', 'Hold — 4 seconds', 'Repeat 4 times.']
      : ['Inhale through your nose — 4 seconds', 'Hold softly — 7 seconds', 'Exhale slowly through your mouth — 8 seconds', 'Repeat 4 rounds.'];
    return reply(buildCard({ title: `🌬 ${toSansBold(mode === 'box' ? 'BOX BREATHING' : '4-7-8 BREATHING')}`, body: lines }));
  },
};
