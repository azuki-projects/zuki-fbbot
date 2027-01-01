import crypto from 'node:crypto';
import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: {
    name: 'hashsha',
    aliases: ['sha256'],
    usage: 'hashsha <text>',
    role: 0,
    category: 'Utility',
    cooldown: 2,
    description: 'Compute the SHA-256 hash of any text.',
  },
  async execute({ args, displayPrefix, reply }) {
    const text = args.join(' ');
    if (!text) return reply(`Usage: ${displayPrefix}hashsha <text>`);
    const hash = crypto.createHash('sha256').update(text).digest('hex');
    return reply(buildCard({ title: `${SYMBOLS.lock} ${toSansBold('SHA-256')}`, body: [hash] }));
  },
};
