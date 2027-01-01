import { buildCard } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'calories', aliases: ['bmr'], usage: 'calories <weightKg> <heightCm> <age> <m|f>', role: 0, category: 'Lifestyle', cooldown: 2, description: 'Estimate daily BMR and light-activity calories.' },
  async execute({ args, displayPrefix, reply }) {
    const kg = Number(args[0]);
    const cm = Number(args[1]);
    const age = Number(args[2]);
    const sex = (args[3] || 'm').toLowerCase();
    if (![kg, cm, age].every((n) => Number.isFinite(n) && n > 0)) return reply(`Usage: ${displayPrefix}calories 65 170 22 m`);
    const bmr = Math.round(10 * kg + 6.25 * cm - 5 * age + (sex === 'f' ? -161 : 5));
    return reply(buildCard({ title: `🔥 ${toSansBold('CALORIE ESTIMATE')}`, body: [`BMR (rest): ${bmr} kcal/day`, `Light activity: ${toSansBold(Math.round(bmr * 1.375) + ' kcal/day')}`] }));
  },
};
