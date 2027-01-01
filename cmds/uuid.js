import crypto from 'node:crypto';
import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: {
    name: 'uuid',
    aliases: ['guid'],
    usage: 'uuid [count 1-5]',
    role: 0,
    category: 'Utility',
    cooldown: 2,
    description: 'Generate one or more random UUID v4 identifiers.',
  },
  async execute({ args, reply }) {
    const count = Math.min(Math.max(parseInt(args[0], 10) || 1, 1), 5);
    const list = Array.from({ length: count }, () => crypto.randomUUID());
    return reply(buildCard({ title: `${SYMBOLS.spark} ${toSansBold('UUID V4')}`, body: list }));
  },
};
