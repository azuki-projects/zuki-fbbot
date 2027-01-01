import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'weather', aliases: ['forecast'], usage: 'weather <city>', role: 0, category: 'Lifestyle', cooldown: 4, description: 'Check live weather conditions for any city.' },
  async execute({ args, reply }) {
    const city = args.join(' ').trim().slice(0, 50) || 'Manila';
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 7000);
    try {
      const res = await fetch(`https://wttr.in/${encodeURIComponent(city)}?format=j1`, { signal: ctrl.signal });
      if (!res.ok) throw new Error('bad status');
      const data = await res.json();
      const cur = data?.current_condition?.[0];
      if (!cur) throw new Error('empty');
      return reply(buildCard({
        title: `🌦 ${toSansBold(city.toUpperCase())}`,
        body: [
          `Condition: ${cur.weatherDesc?.[0]?.value || 'Unknown'}`,
          `Temp: ${cur.temp_C}°C (Feels like ${cur.FeelsLikeC}°C)`,
          `Humidity: ${cur.humidity}% · Wind: ${cur.windspeedKmph} km/h`,
        ],
      }));
    } catch {
      return reply(`${SYMBOLS.warn} Could not fetch weather for "${city}" right now.`);
    } finally {
      clearTimeout(timer);
    }
  },
};
