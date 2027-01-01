import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'timestamp', aliases: ['unix'], usage: 'timestamp [unixSeconds]', role: 0, category: 'Dev', cooldown: 2, description: 'Show current Unix timestamp or convert one to ISO UTC.' },
  async execute({ args, reply }) {
    if (!args[0]) {
      const now = Date.now();
      return reply(buildCard({ title: `${SYMBOLS.info} ${toSansBold('UNIX TIMESTAMP')}`, body: [`Seconds: ${Math.floor(now / 1000)}`, `ISO: ${new Date(now).toISOString()}`] }));
    }
    const n = Number(args[0]);
    if (!Number.isFinite(n)) return reply('Provide a numeric Unix timestamp.');
    const ms = n > 1e12 ? n : n * 1000;
    return reply(buildCard({ title: `${SYMBOLS.info} ${toSansBold('CONVERTED TIME')}`, body: [`ISO: ${new Date(ms).toISOString()}`, `UTC: ${new Date(ms).toUTCString()}`] }));
  },
};
