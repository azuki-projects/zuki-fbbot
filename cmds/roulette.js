import { buildCard } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'roulette', aliases: ['wheel'], usage: 'roulette [red|black|green]', role: 0, category: 'Games', cooldown: 3, description: 'Spin a free-play roulette wheel.' },
  async execute({ args, reply }) {
    const pick = (args[0] || '').toLowerCase();
    const num = Math.floor(Math.random() * 37);
    const color = num === 0 ? 'green' : num % 2 === 0 ? 'black' : 'red';
    const note = ['red', 'black', 'green'].includes(pick) ? (pick === color ? ' You nailed it!' : ' Missed this spin.') : '';
    return reply(buildCard({ title: `🎡 ${toSansBold('ROULETTE')}`, body: [`Landed on: ${toSansBold(`${num} (${color.toUpperCase()})`)}${note}`] }));
  },
};
