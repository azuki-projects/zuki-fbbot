import { buildCard } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'fib', aliases: ['fibonacci'], usage: 'fib <count 1-40>', role: 0, category: 'Math', cooldown: 2, description: 'Generate the Fibonacci sequence.' },
  async execute({ args, reply }) {
    const count = Math.min(Math.max(parseInt(args[0], 10) || 10, 1), 40);
    const seq = [0, 1];
    while (seq.length < count) seq.push(seq[seq.length - 1] + seq[seq.length - 2]);
    return reply(buildCard({ title: `${toSansBold('FIBONACCI')} (${count})`, body: [seq.slice(0, count).join(', ')] }));
  },
};
