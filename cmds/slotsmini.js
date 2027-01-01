import { buildCard } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'slotsmini', aliases: ['minispin'], usage: 'slotsmini', role: 0, category: 'Games', cooldown: 3, description: 'Free-play 3-reel emoji slot spin.' },
  async execute({ reply }) {
    const icons = ['🍒', '🍋', '🍇', '🔔', '💎', '7️⃣'];
    const r = [0, 1, 2].map(() => icons[Math.floor(Math.random() * icons.length)]);
    const win = r[0] === r[1] && r[1] === r[2] ? 'JACKPOT!' : r[0] === r[1] || r[1] === r[2] || r[0] === r[2] ? 'Nice pair!' : 'No match, spin again!';
    return reply(buildCard({ title: `🎰 ${toSansBold('MINI SLOTS')}`, body: [`[ ${r.join(' | ')} ]`, win] }));
  },
};
