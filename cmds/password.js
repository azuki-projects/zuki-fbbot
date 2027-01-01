import { generateSecurePassword } from '../utils/cmdHelpers.js';
import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: {
    name: 'password',
    aliases: ['genpass', 'pw'],
    usage: 'password [length 6-64]',
    role: 0,
    category: 'Utility',
    cooldown: 3,
    description: 'Generate a cryptographically random password.',
  },
  async execute({ args, reply }) {
    const len = Math.min(Math.max(parseInt(args[0], 10) || 16, 6), 64);
    const pw = generateSecurePassword(len);
    return reply(buildCard({ title: `${SYMBOLS.lock} ${toSansBold('RANDOM PASSWORD')}`, body: [`Length: ${len}`, pw] }));
  },
};
