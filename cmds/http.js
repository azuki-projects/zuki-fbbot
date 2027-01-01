import { HTTP_CODES } from '../data/extraContent.js';
import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'http', aliases: ['httpcode'], usage: 'http <code>', role: 0, category: 'Dev', cooldown: 2, description: 'Look up an HTTP status code meaning.' },
  async execute({ args, displayPrefix, reply }) {
    const code = (args[0] || '').trim();
    if (!code) return reply(`Usage: ${displayPrefix}http 404`);
    const desc = HTTP_CODES[code];
    if (!desc) return reply(`${SYMBOLS.info} Unknown code. Common: ${Object.keys(HTTP_CODES).join(', ')}`);
    return reply(buildCard({ title: `🌐 ${toSansBold('HTTP ' + code)}`, body: [desc] }));
  },
};
