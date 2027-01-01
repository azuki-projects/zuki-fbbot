import { buildCard, SYMBOLS } from '../utils/symbols.js';
import { toSansBold } from '../utils/fonts.js';

export default {
  meta: { name: 'age', aliases: ['birthday'], usage: 'age <YYYY-MM-DD>', role: 0, category: 'Lifestyle', cooldown: 2, description: 'Calculate your exact age and days until next birthday.' },
  async execute({ args, displayPrefix, reply }) {
    const raw = (args[0] || '').trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return reply(`Usage: ${displayPrefix}age 2002-05-14`);
    const dob = new Date(raw + 'T00:00:00Z');
    if (Number.isNaN(dob.getTime()) || dob > new Date()) return reply(`${SYMBOLS.cross} Enter a valid past birthdate.`);
    const now = new Date();
    let years = now.getUTCFullYear() - dob.getUTCFullYear();
    const m = now.getUTCMonth() - dob.getUTCMonth();
    if (m < 0 || (m === 0 && now.getUTCDate() < dob.getUTCDate())) years -= 1;
    let next = new Date(Date.UTC(now.getUTCFullYear(), dob.getUTCMonth(), dob.getUTCDate()));
    if (next < now) next = new Date(Date.UTC(now.getUTCFullYear() + 1, dob.getUTCMonth(), dob.getUTCDate()));
    const until = Math.ceil((next.getTime() - now.getTime()) / 86400000);
    return reply(buildCard({ title: `🎂 ${toSansBold('AGE CALCULATOR')}`, body: [`Age: ${toSansBold(years + ' years old')}`, `Next birthday in: ${until} days`] }));
  },
};
