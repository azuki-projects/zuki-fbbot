import { buildCard } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'ascii', aliases: ['codepoints'], usage: 'ascii <text>', role: 0, category: 'Dev', cooldown: 2, description: 'Show decimal ASCII/Unicode code points for text.' },
  async execute({ args, displayPrefix, reply }) {
    const text = args.join(' ').slice(0, 80);
    if (!text) return reply(`Usage: ${displayPrefix}ascii Hello`);
    const codes = [...text].map((ch) => ch.codePointAt(0)).join(' ');
    return reply(buildCard({ title: `${toSansBold('CODE POINTS')}`, body: [codes] }));
  },
};
