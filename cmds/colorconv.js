import { rgbToHsl, hslToRgb } from '../utils/cmdHelpers.js';
import { buildCard } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'colorconv', aliases: ['rgb2hex'], usage: 'colorconv <r> <g> <b> | hsl <h> <s> <l>', role: 0, category: 'Dev', cooldown: 2, description: 'Convert RGB or HSL color values into hex.' },
  async execute({ args, displayPrefix, reply }) {
    let r, g, b;
    if ((args[0] || '').toLowerCase() === 'hsl') {
      const rgb = hslToRgb(Number(args[1]), Number(args[2]), Number(args[3]));
      ({ r, g, b } = rgb);
    } else {
      r = Math.min(Math.max(Math.round(Number(args[0])), 0), 255);
      g = Math.min(Math.max(Math.round(Number(args[1])), 0), 255);
      b = Math.min(Math.max(Math.round(Number(args[2])), 0), 255);
    }
    if (![r, g, b].every(Number.isFinite)) return reply(`Usage: ${displayPrefix}colorconv 59 130 246`);
    const hex = '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase();
    const hsl = rgbToHsl(r, g, b);
    return reply(buildCard({ title: `🎨 ${toSansBold(hex)}`, body: [`RGB: rgb(${r}, ${g}, ${b})`, `HSL: hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)`] }));
  },
};
