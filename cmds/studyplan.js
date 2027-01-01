import { buildCard } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'studyplan', aliases: ['study'], usage: 'studyplan <subject> [minutes]', role: 0, category: 'Lifestyle', cooldown: 2, description: 'Build a focused study session outline.' },
  async execute({ args, reply }) {
    const maybeMin = Number(args[args.length - 1]);
    const mins = Number.isFinite(maybeMin) && maybeMin >= 15 && maybeMin <= 240 ? Math.floor(maybeMin) : 60;
    const topic = (Number.isFinite(maybeMin) ? args.slice(0, -1) : args).join(' ').trim() || 'your topic';
    return reply(buildCard({
      title: `📚 ${toSansBold('STUDY PLAN')}: ${topic}`,
      body: [
        `0–${Math.round(mins * 0.2)}m: Skim notes & key concepts`,
        `${Math.round(mins * 0.2)}–${Math.round(mins * 0.7)}m: Active practice / problems`,
        `${Math.round(mins * 0.7)}–${Math.round(mins * 0.9)}m: Self-quiz without notes`,
        `${Math.round(mins * 0.9)}–${mins}m: Summarize weak spots`,
      ],
    }));
  },
};
