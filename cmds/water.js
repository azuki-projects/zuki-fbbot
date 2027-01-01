import { buildCard } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'water', aliases: ['hydrate'], usage: 'water <weightKg>', role: 0, category: 'Lifestyle', cooldown: 2, description: 'Estimate daily recommended water intake.' },
  async execute({ args, displayPrefix, reply }) {
    const kg = Number(args[0]);
    if (!Number.isFinite(kg) || kg <= 0 || kg > 400) return reply(`Usage: ${displayPrefix}water 65`);
    const liters = (kg * 0.033).toFixed(2);
    const cups = Math.round((kg * 33) / 250);
    return reply(buildCard({ title: `💧 ${toSansBold('HYDRATION GOAL')}`, body: [`Target: ${toSansBold(liters + ' L/day')} (~${cups} glasses)`] }));
  },
};
