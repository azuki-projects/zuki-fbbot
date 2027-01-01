import { safeEvaluateMath, formatNum } from '../utils/cmdHelpers.js';
import { buildCard, ARROWS, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: {
    name: 'calc',
    aliases: ['math', 'evalmath'],
    usage: 'calc <expression>',
    role: 0,
    category: 'Utility',
    cooldown: 2,
    description: 'Safely evaluate arithmetic expressions (+ - * / % ^ parens).',
  },
  async execute({ args, displayPrefix, reply }) {
    const expr = args.join(' ').trim();
    if (!expr) return reply(`Usage: ${displayPrefix}calc (2 + 5) * 3^2`);
    try {
      const result = safeEvaluateMath(expr);
      return reply(buildCard({ title: `🧮 ${toSansBold('CALCULATOR')}`, body: [`${expr} ${ARROWS.rightThin} ${toSansBold(formatNum(result))}`] }));
    } catch (err) {
      return reply(`${SYMBOLS.cross} ${err.message}`);
    }
  },
};
