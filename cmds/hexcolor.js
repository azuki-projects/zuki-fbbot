import crypto from 'node:crypto';
import { rgbToHsl } from '../utils/cmdHelpers.js';
import { buildCard } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: {
    name: 'hexcolor',
    aliases: ['randcolor'],
    usage: 'hexcolor [#RRGGBB]',
    role: 0,
    category: 'Utility',
    cooldown: 2,
    description: 'Generate a random color or inspect a hex code.',
  },
  async execute({ args, reply }) {
    let hex = (args[0] || '').trim().replace(/^#/, '');
    if (!hex) hex = crypto.randomBytes(3).toString('hex');
    if (/^[0-9a-f]{3}$/i.test(hex)) hex = [...hex].map((c) => c + c).join('');
    if (!/^[0-9a-f]{6}$/i.test(hex)) return reply('Provide a valid 6-digit hex color like #3B82F6.');
    const r = parseInt(hex.slice(0, 2), 16);
    const g = parseInt(hex.slice(2, 4), 16);
    const b = parseInt(hex.slice(4, 6), 16);
    const hsl = rgbToHsl(r, g, b);
    return reply(buildCard({
      title: `🎨 ${toSansBold('#' + hex.toUpperCase())}`,
      body: [`RGB: rgb(${r}, ${g}, ${b})`, `HSL: hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)`],
    }));
  },
};
