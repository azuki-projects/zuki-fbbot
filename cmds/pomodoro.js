import { buildCard } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'pomodoro', aliases: ['pomo'], usage: 'pomodoro [cycles 1-4]', role: 0, category: 'Lifestyle', cooldown: 2, description: 'Show a structured 25/5 Pomodoro focus schedule.' },
  async execute({ args, reply }) {
    const cycles = Math.min(Math.max(parseInt(args[0], 10) || 4, 1), 4);
    const lines = [];
    for (let i = 1; i <= cycles; i += 1) {
      lines.push(`Cycle ${i}: 25m deep focus → ${i === cycles ? '15–30m long break' : '5m break'}`);
    }
    return reply(buildCard({ title: `🍅 ${toSansBold('POMODORO PLAN')}`, body: lines }));
  },
};
