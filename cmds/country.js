import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'country', aliases: ['nation'], usage: 'country <name>', role: 0, category: 'Lifestyle', cooldown: 3, description: 'Look up capital, region, and population for a country.' },
  async execute({ args, displayPrefix, reply }) {
    const name = args.join(' ').trim().slice(0, 50);
    if (!name) return reply(`Usage: ${displayPrefix}country Philippines`);
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 7000);
    try {
      const res = await fetch(`https://restcountries.com/v3.1/name/${encodeURIComponent(name)}`, { signal: ctrl.signal });
      if (!res.ok) return reply(`${SYMBOLS.cross} Country not found.`);
      const [c] = await res.json();
      return reply(buildCard({
        title: `${c.flag || '🌍'} ${toSansBold(c.name?.common || name)}`,
        body: [
          `Capital: ${c.capital?.[0] || 'N/A'}`,
          `Region: ${c.region || 'N/A'}`,
          `Population: ${Number(c.population || 0).toLocaleString('en-US')}`,
        ],
      }));
    } catch {
      return reply(`${SYMBOLS.warn} Country lookup unavailable right now.`);
    } finally {
      clearTimeout(timer);
    }
  },
};
