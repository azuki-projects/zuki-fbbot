import { gcdTwo } from '../utils/cmdHelpers.js';
import { buildCard } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'ratio', aliases: ['simplifyratio'], usage: 'ratio <a>:<b>', role: 0, category: 'Math', cooldown: 2, description: 'Simplify a ratio to lowest terms.' },
  async execute({ args, displayPrefix, reply }) {
    const parts = args.join(' ').split(/[:\s]+/).map((s) => Math.floor(Number(s))).filter((n) => Number.isFinite(n) && n > 0);
    if (parts.length < 2) return reply(`Usage: ${displayPrefix}ratio 1920:1080`);
    const g = parts.reduce((acc, n) => gcdTwo(acc, n));
    return reply(buildCard({ title: `${toSansBold('SIMPLIFIED RATIO')}`, body: [`${parts.join(':')} → ${toSansBold(parts.map((n) => n / g).join(':'))}`] }));
  },
};
