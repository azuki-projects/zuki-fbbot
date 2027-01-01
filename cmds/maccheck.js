import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'maccheck', aliases: ['macaddr'], usage: 'maccheck <mac>', role: 0, category: 'Dev', cooldown: 2, description: 'Validate and normalize a MAC address.' },
  async execute({ args, displayPrefix, reply }) {
    const raw = (args[0] || '').trim();
    if (!raw) return reply(`Usage: ${displayPrefix}maccheck AA:BB:CC:DD:EE:FF`);
    const clean = raw.replace(/[:-]/g, '').toUpperCase();
    if (!/^[0-9A-F]{12}$/.test(clean)) return reply(`${SYMBOLS.cross} Invalid MAC address.`);
    const norm = clean.match(/.{2}/g).join(':');
    return reply(buildCard({ title: `${SYMBOLS.check} ${toSansBold('VALID MAC')}`, body: [`Normalized: ${norm}`] }));
  },
};
