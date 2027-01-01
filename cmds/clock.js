import { buildCard } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'clock', aliases: ['time'], usage: 'clock', role: 0, category: 'Lifestyle', cooldown: 2, description: 'Show current time in Manila and major world cities.' },
  async execute({ reply }) {
    const now = new Date();
    const fmt = (tz) => new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: '2-digit', minute: '2-digit', weekday: 'short' }).format(now);
    return reply(buildCard({
      title: `🕒 ${toSansBold('WORLD CLOCK')}`,
      body: [
        `Manila (PH): ${fmt('Asia/Manila')}`,
        `Tokyo (JP): ${fmt('Asia/Tokyo')}`,
        `London (UK): ${fmt('Europe/London')}`,
        `New York (US): ${fmt('America/New_York')}`,
        `UTC: ${fmt('UTC')}`,
      ],
    }));
  },
};
