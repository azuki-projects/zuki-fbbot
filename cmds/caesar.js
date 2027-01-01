import { caesarShift } from '../utils/cmdHelpers.js';
import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: {
    name: 'caesar',
    aliases: ['shiftcipher'],
    usage: 'caesar <shift> <text>',
    role: 0,
    category: 'Text',
    cooldown: 2,
    description: 'Shift letters using a Caesar cipher.',
  },
  async execute({ args, displayPrefix, reply }) {
    const shift = Number(args[0]);
    const text = args.slice(1).join(' ').trim();
    if (!Number.isFinite(shift) || !text) return reply(`Usage: ${displayPrefix}caesar <shift> <text>`);
    return reply(buildCard({ title: `${SYMBOLS.lock} ${toSansBold('CAESAR CIPHER')}`, body: [`Shift: ${shift}`, caesarShift(text, shift)] }));
  },
};
