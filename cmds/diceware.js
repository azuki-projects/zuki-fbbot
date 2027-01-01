import crypto from 'node:crypto';
import { DICEWARE_WORDS } from '../data/extraContent.js';
import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'diceware', aliases: ['passphrase'], usage: 'diceware [words 4-8]', role: 0, category: 'Dev', cooldown: 3, description: 'Generate a memorable random passphrase.' },
  async execute({ args, reply }) {
    const count = Math.min(Math.max(parseInt(args[0], 10) || 5, 4), 8);
    const words = Array.from({ length: count }, () => DICEWARE_WORDS[crypto.randomInt(0, DICEWARE_WORDS.length)]);
    return reply(buildCard({ title: `${SYMBOLS.lock} ${toSansBold('PASSPHRASE')}`, body: [words.join('-')] }));
  },
};
