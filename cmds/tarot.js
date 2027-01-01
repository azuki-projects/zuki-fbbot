import { TAROT_CARDS } from '../data/extraContent.js';
import { buildCard } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'tarot', aliases: ['cards3'], usage: 'tarot', role: 0, category: 'Games', cooldown: 4, description: 'Draw a 3-card Past / Present / Future tarot reading.' },
  async execute({ reply }) {
    const pool = [...TAROT_CARDS].sort(() => Math.random() - 0.5).slice(0, 3);
    const labels = ['Past', 'Present', 'Future'];
    return reply(buildCard({ title: `🃏 ${toSansBold('TAROT READING')}`, body: pool.map((c, i) => `${labels[i]}: ${toSansBold(c.name)} — ${c.meaning}`) }));
  },
};
